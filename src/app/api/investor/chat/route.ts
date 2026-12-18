import { NextResponse } from "next/server";
import { foundryClient, foundryConfig, isUpstreamRateLimit } from "@/lib/insights/client";
import { answerQuestion } from "@/lib/insights/agent";
import { ceilingState, recordSpend, turnCostUsd } from "@/lib/insights/ceiling";
import { countersAvailable } from "@/lib/insights/rate-limit-durable";
import { AnswerAssembler, ERROR_COPY } from "@/lib/insights/stream";
import type { InvestorMaterialTexts, InvestorWorkspaceSources } from "@/lib/insights/prompt";
import type { InsightsTurn } from "@/lib/insights/types";
import { flushTelemetry, trackEvent, trackException } from "@/lib/logger";
import { authorize, introductory, isDiligenceOpen, ownDiligence } from "@/lib/engagement/authorize";
import { describeViewContext, labViewList, parseViewContext } from "@/lib/engagement/view-context";
import { deckSlides } from "@/lib/market/investor-files";
import { servedInvestorLab } from "@/lib/scenario/served";
import { participantFeatures } from "@/lib/engagement/features";
import { axisListsFor } from "@/lib/scenario/axis-options";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { CHAT_PER_DAY, chatsToday, investorChatEnabled, saveChat, type ChatPart } from "@/lib/market/investor-chat-log";
import { approvedMaterial } from "@/lib/market/investor-material";
import { ownerOf } from "@/lib/scenario/route-context";
import type { WhatIfCard } from "@/lib/scenario/what-if";
import { participantScenarioRunner } from "@/lib/scenario/what-if-server";

export const dynamic = "force-dynamic";

const MAX_QUESTION = 1000;
const MAX_TURNS = 8;
const MAX_HISTORY_CHARS = 12_000;
const DEADLINE_MS = 90_000;

function parse(body: unknown): { question: string; history: InsightsTurn[] } | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const question = typeof b.question === "string" ? b.question.trim() : "";
  if (!question) return "Type a question first.";
  if (question.length > MAX_QUESTION) return `Please keep the question to ${MAX_QUESTION.toLocaleString("en-US")} characters.`;
  const history: InsightsTurn[] = [];
  let chars = 0;
  if (Array.isArray(b.history)) {
    for (const t of b.history.slice(-MAX_TURNS * 2)) {
      const role = (t as InsightsTurn)?.role;
      const content = (t as InsightsTurn)?.content;
      if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content) return "The conversation could not be read.";
      chars += content.length;
      if (chars > MAX_HISTORY_CHARS) break;
      history.push({ role, content });
    }
  }
  // The history must alternate and start with the reader.
  while (history.length && history[0].role !== "user") history.shift();
  if (history.length % 2 === 1) history.pop();
  return { question, history };
}

/**
 * The investor assistant (investor raise FR-17, FR-18). Session required; 40
 * questions a member a day; the article assistant's daily spend ceiling
 * applies. The answer comes back whole, with the parts the page renders, and
 * is saved on the member's contact. No question text, key or address reaches
 * telemetry.
 */
export async function POST(request: Request) {
  if (!investorChatEnabled()) return investorFail(503, "The assistant is not switched on yet.");
  const ctx = await investorRequest(request, { body: true, bucket: "chat", perMinute: 6, action: "read", resource: (a) => introductory(a.access) });
  if (ctx instanceof NextResponse) return ctx;
  const input = parse(ctx.body);
  if (typeof input === "string") return investorFail(400, input);

  const config = foundryConfig();
  if (!config) return investorFail(503, ERROR_COPY.UPSTREAM_ERROR);
  const { access } = ctx;
  try {
    if (countersAvailable() && (await ceilingState()).reached) return investorFail(503, "The assistant has reached its daily limit. Please ask again tomorrow, or book a call with Ralph.");
    if ((await chatsToday(access.member.contactId, access.campaign.slug)) >= CHAT_PER_DAY) {
      return investorFail(429, `You have asked ${CHAT_PER_DAY} questions today, the most for one day. Please ask more tomorrow, or book a call with Ralph.`);
    }
  } catch (err) {
    console.error("[investor] chat checks failed:", (err as Error).message);
    return investorFail(503, "The assistant is not available right now.");
  }

  const [m, slides, labSet] = await Promise.all([
    approvedMaterial(access.campaign.slug),
    deckSlides(access.campaign.slug).catch(() => null),
    // A lab an admin hid (features.ts) is no lab to the assistant either.
    participantFeatures(ctx.actor).lab ? servedInvestorLab(access.campaign).catch(() => null) : Promise.resolve(null),
  ]);
  const material: InvestorMaterialTexts = {
    overview: m.overview.text,
    bio: m.bio.text,
    memo: m.memo.text,
    qa: m.qa.text,
    deck_text: m.deck_text.text,
  };

  // The view the participant is on (Engagement Method FR-28, task 016), kept
  // only when it is one they may see: the lab once a set is published,
  // diligence only while Spaarke has it open. Only the view's name reaches
  // the model, never a scenario or a figure.
  const deck = slides?.slides.map((s) => ({ n: s.n, alt: s.alt })) ?? [];
  // The scenario bar's options as served to investors (names only), for the lab's selections (BP-03 task 034).
  const served = labSet?.edition === "v5" ? axisListsFor(labSet.set, "investor") : null;
  const names = (list: { id: string; label: string }[]) => list.map((o) => ({ id: o.id, label: o.label }));
  const labOptions = served ? { profile: names(served.profiles), scenario: names(served.scenarios), investment: names(served.investmentCases) } : undefined;
  const where = parseViewContext((ctx.body as { context?: unknown } | null)?.context, {
    lab: Boolean(labSet),
    labOptions,
    diligence: isDiligenceOpen(ctx.actor.engagement) && authorize(ctx.actor, "read", ownDiligence(ctx.actor)),
    slides: deck.length,
  });
  const workspace: InvestorWorkspaceSources = { slides: deck, labViews: labSet ? labViewList(labSet.edition) : [] };
  const context = where ? describeViewContext(where, where.slide ? deck.find((s) => s.n === where.slide)?.alt : undefined, labOptions) : undefined;

  // The scenario tools (FR-40, task 031): on a copy of the participant's own scenario, never their saved one.
  const scenario = labSet
    ? await participantScenarioRunner(ctx.actor, ownerOf(ctx), labSet).catch((err) => {
        console.error("[investor] scenario tools unavailable:", (err as Error).name);
        return null;
      })
    : null;
  /** Cards for the page: the rows the engine produced and the hold id, never the raw patch. */
  const cards: (Omit<WhatIfCard<object>, "patch"> & { open?: string })[] = [];
  const levers: string[] = [];
  /** Topic ids for the staff dashboard (FR-42): never the question. */
  const topics: string[] = [];
  let refused = 0;

  const assembler = new AnswerAssembler();
  const parts: ChatPart[] = [];
  const next: string[] = [];
  let asked: string | null = null;
  const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const take = (events: ReturnType<AnswerAssembler["push"]>) => {
    for (const e of events) {
      if (e.type === "text") {
        const last = parts[parts.length - 1];
        if (last?.type === "text" && last.general === e.general) last.text += e.text;
        else parts.push({ type: "text", text: e.text, general: e.general });
      } else if (e.type === "citation") parts.push({ type: "citation", citation: e.citation });
      else if (e.type === "next") next.push(e.text);
      else if (e.type === "question") asked = e.text;
    }
  };

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), DEADLINE_MS);
  const started = Date.now();
  let failed: string | null = null;
  let rounds = 0;
  try {
    const outcome = await answerQuestion({
      client: foundryClient(config),
      model: config.deployment,
      request: { question: input.question, articleSlug: null, history: input.history },
      investor: { material, workspace, context, scenario: scenario ?? undefined, edition: labSet ? { edition: labSet.edition, cases: labSet.cases } : undefined },
      signal: abort.signal,
      callbacks: {
        onText: (d) => take(assembler.push(d)),
        onReading: () => assembler.assumeIfUnlabeled("mixed"),
        onCard: (card, lever, holdId) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { patch, ...shown } = card;
          cards.push(holdId ? { ...shown, open: holdId } : shown);
          if (lever) levers.push(lever);
          if (card.kind === "what-if") topics.push(...(lever ?? "").split("+").map((l) => `what-if:${l}`));
          else topics.push(`reading:${card.kind}`);
        },
        onRefused: (_tool, lever) => {
          refused += 1;
          if (lever) levers.push(lever);
          topics.push("refused");
        },
        onRoundUsage: (u) => {
          usage.input += u.input;
          usage.output += u.output;
          usage.cacheRead += u.cacheRead;
          usage.cacheWrite += u.cacheWrite;
        },
      },
    });
    rounds = outcome.rounds;
    take(assembler.flush());
  } catch (err) {
    failed = abort.signal.aborted ? "TIMEOUT" : isUpstreamRateLimit(err) ? "UPSTREAM_BUSY" : "UPSTREAM_ERROR";
    if (failed !== "TIMEOUT") trackException(err instanceof Error ? err : new Error(String(err)), { step: "investor.chat" });
  } finally {
    clearTimeout(timer);
  }

  if (countersAvailable() && (usage.output > 0 || usage.cacheWrite > 0 || usage.cacheRead > 0)) {
    try {
      await recordSpend(usage);
    } catch (err) {
      trackException(err instanceof Error ? err : new Error(String(err)), { step: "investor.spend" });
    }
  }

  const answer = assembler.assembled();
  if (!failed && !answer.text) failed = "EMPTY_ANSWER";
  trackEvent(failed ? "investor.chat_error" : "investor.chat", {
    ...(failed ? { code: failed } : { provenance: answer.provenance }),
    rounds: String(rounds),
    // Counts and lever ids only (FR-40); never values or figures.
    ...(cards.length || refused ? { scenarioCards: String(cards.length), scenarioRefused: String(refused), levers: levers.join(",").slice(0, 200) } : {}),
    costUsd: turnCostUsd(usage).toFixed(4),
    cacheMiss: String(usage.cacheWrite > 0),
    totalMs: String(Date.now() - started),
  });
  await flushTelemetry();
  if (failed) {
    const copy = failed === "TIMEOUT" ? ERROR_COPY.TIMEOUT : failed === "UPSTREAM_BUSY" ? ERROR_COPY.UPSTREAM_BUSY : "The assistant could not answer just now. Please try again.";
    return investorFail(502, copy);
  }

  const seen = new Set<string>();
  const sources = parts.flatMap((p) => {
    if (p.type !== "citation" || seen.has(p.citation.href + p.citation.title)) return [];
    seen.add(p.citation.href + p.citation.title);
    return [{ title: p.citation.heading ? `${p.citation.title}: ${p.citation.heading}` : p.citation.title, href: p.citation.href }];
  });
  try {
    if (answer.provenance === "contact") topics.push("ralph");
    else if (!topics.length) topics.push(answer.provenance === "general" ? "general" : "material");
    await saveChat(access, { question: input.question, answer: answer.text, provenance: answer.provenance, sources, topics });
  } catch (err) {
    // The investor still gets the answer; the missing transcript is reported.
    trackException(err instanceof Error ? err : new Error(String(err)), { step: "investor.chat.save" });
  }

  return investorJson({ ok: true, provenance: answer.provenance, parts, cards, next: next.slice(0, 3), ask: asked, raw: answer.text });
}
