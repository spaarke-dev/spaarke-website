import { recordActivitySafe } from "@/lib/market/activity";
import { getMember, saveMemberAnswers, setNotNow } from "@/lib/market/campaigns";
import {
  COMMENTS_MAX,
  FIT_OPTIONS,
  MULTI_QUESTIONS,
  isFitQuestion,
  fitAnswersOf,
  fitDetailJson,
  cleanMulti,
  parseFitDetail,
  thesisFromInterests,
  type FitAnswers,
  type FitDetail,
  type FitQuestion,
} from "@/lib/market/investor-answers";
import { dayKey, type InvestorAccess } from "@/lib/market/investor-access";
import {
  FIT_LABELS,
  HELP_LABELS,
  isFitAnswer,
  isHelpItem,
  isTimingAnswer,
  TIMING_LABELS,
  type FitAnswer,
  type HelpItem,
  type TimingAnswer,
} from "@/lib/market/investor-page";
import { sha256 } from "@/lib/market/keys";
import type { ActivityType } from "@/lib/market/types";

/**
 * What an investor does on their page (investor raise FR-07 to FR-12). Each
 * action logs on the member's contact, tagged with the campaign, through the
 * phase 1 idempotency keys, so a repeated request adds nothing (NFR-03).
 */

export const FIT_NOTE_MAX = 1000;
export const MORE_INFO_MAX = 2000;
export const NOT_NOW_MAX = 1000;
const SUMMARY_MAX = 280;

export class ActionError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "ActionError";
  }
}

/** Page events the browser may report, and the activity each logs. */
export const PAGE_EVENTS = { video: "investor.video", overview: "investor.overview", deck: "investor.deck" } as const satisfies Record<
  string,
  ActivityType
>;
export type PageEvent = keyof typeof PAGE_EVENTS;

export function isPageEvent(value: unknown): value is PageEvent {
  return typeof value === "string" && Object.hasOwn(PAGE_EVENTS, value);
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function cleanText(value: unknown, max: number, what: string): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new ActionError(`${what} must be text`);
  const t = value.replace(/\r\n?/g, "\n").trim();
  if (t.length > max) throw new ActionError(`Please keep ${what} to ${max.toLocaleString("en-US")} characters`);
  return t;
}

function base(access: InvestorAccess) {
  return {
    contactId: access.member.contactId,
    campaignSlug: access.campaign.slug,
    memberId: access.member.contactId,
    visibility: "investor" as const,
    source: "investor",
  };
}

/**
 * A first view of the video, overview or deck. Logged at most once a day per
 * event, so the timeline shows when they came back without a row per click.
 * Returns whether it wrote.
 */
export async function logPageEvent(access: InvestorAccess, event: PageEvent, now = new Date()): Promise<boolean> {
  const r = await recordActivitySafe({
    ...base(access),
    type: PAGE_EVENTS[event],
    sourceId: `${event}:${access.campaign.slug}:${access.member.contactId}:${dayKey(now)}`,
    occurredAt: now,
  });
  return r.status === "recorded";
}

export type FitInput = { answer: FitAnswer; note: string };

export function parseFit(body: unknown): FitInput {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!isFitAnswer(b.answer)) throw new ActionError("Pick one of the three answers");
  return { answer: b.answer, note: cleanText(b.note, FIT_NOTE_MAX, "the note") };
}

/**
 * Save the fit answer (FR-11). The latest counts; each change is logged. The
 * same answer and note again changes nothing. Returns whether it changed.
 */
export async function answerFit(access: InvestorAccess, input: FitInput, now = new Date()): Promise<boolean> {
  const m = (await getMember(access.campaign.slug, access.member.contactId)) ?? access.member;
  if (m.fitAnswer === input.answer && (m.fitNote ?? "") === input.note) return false;
  const at = now.toISOString();
  await saveMemberAnswers(access.campaign.slug, m.contactId, { fitAnswer: input.answer, fitNote: input.note || undefined, fitAt: at }, now);
  await recordActivitySafe({
    ...base(access),
    type: "investor.fit",
    // The previous answer's time makes a change back to an earlier answer a new entry.
    sourceId: `fit:${access.campaign.slug}:${m.contactId}:${sha256(`${input.answer}|${input.note}|${m.fitAt ?? ""}`).slice(0, 24)}`,
    occurredAt: now,
    subject: input.answer,
    summary: clip(input.note ? `${FIT_LABELS[input.answer]}: ${input.note}` : FIT_LABELS[input.answer], SUMMARY_MAX),
  });
  return true;
}

export function parseTiming(body: unknown): TimingAnswer {
  const v = (body as Record<string, unknown> | null)?.timing;
  if (!isTimingAnswer(v)) throw new ActionError("Pick one of the answers");
  return v;
}

/**
 * When they expect to decide (step 2 of the fit card). The latest counts; the
 * same answer again changes nothing. Returns whether it changed.
 */
export async function answerTiming(access: InvestorAccess, timing: TimingAnswer, now = new Date()): Promise<boolean> {
  const m = (await getMember(access.campaign.slug, access.member.contactId)) ?? access.member;
  if (m.timing === timing) return false;
  await saveMemberAnswers(access.campaign.slug, m.contactId, { timing, timingAt: now.toISOString() }, now);
  await recordActivitySafe({
    ...base(access),
    type: "investor.timing",
    sourceId: `timing:${access.campaign.slug}:${m.contactId}:${sha256(`${timing}|${m.timingAt ?? ""}`).slice(0, 24)}`,
    occurredAt: now,
    subject: timing,
    summary: TIMING_LABELS[timing],
  });
  return true;
}

export type FitSave = { question: FitQuestion; value: string | string[] } | { comments: string };

/** One answer of the questionnaire, or the comments. Values outside a question's options are refused. */
export function parseFitSave(body: unknown): FitSave {
  const b = (body ?? {}) as Record<string, unknown>;
  if ("comments" in b && !("question" in b)) return { comments: cleanText(b.comments, COMMENTS_MAX, "the comments") };
  if (!isFitQuestion(b.question)) throw new ActionError("Unknown question");
  const options = FIT_OPTIONS[b.question];
  if (MULTI_QUESTIONS.includes(b.question)) {
    if (!Array.isArray(b.value) || b.value.some((v) => typeof v !== "string" || !options.includes(v))) throw new ActionError("Pick from the options");
    return { question: b.question, value: cleanMulti(b.question, b.value as string[]) };
  }
  if (typeof b.value !== "string" || !options.includes(b.value)) throw new ActionError("Pick one of the answers");
  return { question: b.question, value: b.value };
}

/**
 * Save one answer as it is given (Engagement Method FR-23), so a partial
 * questionnaire is kept and the person can return on any device. The
 * answers stay on the member row, marked with the question set's version;
 * the thesis also sets the fit answer the pipeline and stages read (any
 * substantive interest yes, still evaluating possibly, outside focus no).
 * Comments go with the fit answer as its note. The detail is never logged.
 * Returns the answers after the save and whether the derived fit answer changed.
 */
export async function saveFitAnswer(
  access: InvestorAccess,
  save: FitSave,
  now = new Date(),
): Promise<{ answers: FitAnswers; thesisChanged: boolean }> {
  const m = (await getMember(access.campaign.slug, access.member.contactId)) ?? access.member;
  const before = fitAnswersOf(m);
  let thesisChanged = false;
  if ("comments" in save) {
    if (before.thesis) await answerFit(access, { answer: before.thesis, note: save.comments }, now);
    else if ((m.fitNote ?? "") !== save.comments) await saveMemberAnswers(access.campaign.slug, m.contactId, { fitNote: save.comments || undefined }, now);
  } else {
    const detail: FitDetail = {
      ...parseFitDetail(m.fitDetail),
      [save.question]: Array.isArray(save.value) && save.value.length === 0 ? undefined : save.value,
    };
    const json = fitDetailJson(detail);
    if (json !== (m.fitDetail ?? "")) {
      await saveMemberAnswers(access.campaign.slug, m.contactId, { fitDetail: json, fitDetailAt: now.toISOString() }, now);
    }
    if (save.question === "interests") {
      const thesis = thesisFromInterests(detail.interests);
      if (thesis && thesis !== before.thesis) thesisChanged = await answerFit(access, { answer: thesis, note: before.comments ?? "" }, now);
    }
  }
  const after = (await getMember(access.campaign.slug, access.member.contactId)) ?? m;
  return { answers: fitAnswersOf(after), thesisChanged };
}

/**
 * Stay connected (fit brief v02): the person asks, from the fit result, to
 * hear as Spaarke develops. A real opt-in, kept on the member row and logged
 * once; it sends nothing by itself. Returns whether it was new.
 */
export async function stayConnected(access: InvestorAccess, now = new Date()): Promise<boolean> {
  const m = (await getMember(access.campaign.slug, access.member.contactId)) ?? access.member;
  if (m.stayConnectedAt) return false;
  await saveMemberAnswers(access.campaign.slug, m.contactId, { stayConnectedAt: now.toISOString() }, now);
  await recordActivitySafe({
    ...base(access),
    type: "investor.stay_connected",
    sourceId: `stay:${access.campaign.slug}:${m.contactId}`,
    occurredAt: now,
    summary: "Asked to stay connected",
  });
  return true;
}

/**
 * A "more information" request: the items chosen on step 3 of the fit card
 * and an optional note, or the note alone. Either is enough; the text Ralph
 * reads names the items first.
 */
export function parseMoreInfo(body: unknown): { text: string; wants: HelpItem[] } {
  const b = (body as Record<string, unknown> | null) ?? {};
  const note = cleanText(b.text, MORE_INFO_MAX, "the request");
  if (b.wants !== undefined && !Array.isArray(b.wants)) throw new ActionError("wants must be a list");
  const wants = [...new Set(((b.wants as unknown[] | undefined) ?? []).filter(isHelpItem))];
  if (!note && wants.length === 0) throw new ActionError("Choose what would help, or say what you would like to know");
  const lead = wants.length ? `Would help: ${wants.map((w) => HELP_LABELS[w]).join(", ")}.` : "";
  return { text: [lead, note].filter(Boolean).join("\n\n"), wants };
}

/** Ask for more information (FR-12). The same text twice adds nothing. Returns whether it wrote. */
export async function requestMoreInfo(access: InvestorAccess, text: string, now = new Date()): Promise<boolean> {
  const r = await recordActivitySafe({
    ...base(access),
    type: "investor.more_info",
    sourceId: `more:${access.campaign.slug}:${access.member.contactId}:${sha256(text).slice(0, 24)}`,
    occurredAt: now,
    summary: clip(text, SUMMARY_MAX),
  });
  if (r.status !== "recorded") return false;
  await saveMemberAnswers(access.campaign.slug, access.member.contactId, { moreInfoText: text, moreInfoAt: now.toISOString() }, now);
  return true;
}

export function parseNotNow(body: unknown): string {
  return cleanText((body as Record<string, unknown> | null)?.reason, NOT_NOW_MAX, "the reason");
}

/** "Not right now" (FR-12): sets the member's state and logs it. Saying it again changes nothing. */
export async function sayNotNow(access: InvestorAccess, reason: string, now = new Date()): Promise<boolean> {
  const m = await getMember(access.campaign.slug, access.member.contactId);
  if (!m || m.notNow) return false;
  const r = await setNotNow(access.campaign.slug, m.contactId, true, reason, now);
  await recordActivitySafe({
    ...base(access),
    type: "investor.not_now",
    sourceId: `notnow:${access.campaign.slug}:${m.contactId}:${r?.after.notNowAt ?? now.toISOString()}`,
    occurredAt: now,
    summary: reason ? clip(reason, SUMMARY_MAX) : undefined,
  });
  return true;
}

/** "Pick up again" (FR-12): clears the state and logs it. Returns false when there was nothing to clear. */
export async function pickUpAgain(access: InvestorAccess, now = new Date()): Promise<boolean> {
  const m = await getMember(access.campaign.slug, access.member.contactId);
  if (!m?.notNow) return false;
  await setNotNow(access.campaign.slug, m.contactId, false, undefined, now);
  await recordActivitySafe({
    ...base(access),
    type: "investor.resumed",
    sourceId: `resume:${access.campaign.slug}:${m.contactId}:${m.notNowAt ?? ""}`,
    occurredAt: now,
  });
  return true;
}
