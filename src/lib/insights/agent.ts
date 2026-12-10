import type AnthropicFoundry from "@anthropic-ai/foundry-sdk";
import { articleBySlug } from "@/lib/corpus";
import {
  articleBlock,
  buildMessageRequest,
  READ_ARTICLE_TOOL,
  type CacheTtl,
  type InsightsApiMessage,
  type InvestorMode,
} from "./prompt";
import { MARKER_PATTERNS, type InsightsRequest } from "./types";
import { SCENARIO_TOOL_NAMES } from "./scenario-tools";
import type { WhatIfCard } from "@/lib/scenario/what-if";

/**
 * The read_article loop: one reader question, answered in one to three model
 * calls. Spec KD-07.
 *
 * The model sees the cached routing index, calls read_article for the articles
 * it needs, and writes the answer once their text is in front of it. The tool
 * runs here, on the server, from the build-time manifest. Nothing is fetched and
 * nothing is searched.
 *
 * **Only the answer streams.** Each round's text is held until it shows itself
 * to be the answer, which is when the provenance marker every answer opens with
 * arrives. Text that turns out to precede a tool call ("Let me look at...") is
 * dropped, because the reader should see a status line while articles are read
 * and then the answer, never the model talking to itself. Once a round has
 * started streaming its answer, a tool call after it is ignored: the answer is
 * already in front of the reader, and a second one would repeat it.
 *
 * **The caps.** Three articles and two tool rounds a question, so no single
 * question can read the library. A read past the cap gets a tool result saying
 * so, and the round after the last allowed one is made with tool_choice none,
 * which obliges the model to answer from what it has.
 */

/** Articles a single question may read, not counting the one the reader is on. */
export const MAX_ARTICLE_READS = 3;
/** Model calls that may end in a tool call. The call after the last one must answer. */
export const MAX_TOOL_ROUNDS = 2;

export type TurnUsage = { input: number; output: number; cacheRead: number; cacheWrite: number };

export type AnswerCallbacks = {
  /** Answer text, in order, as it streams. Markers included: the assembler lifts them. */
  onText: (delta: string) => void;
  /** An article is about to be read, so the client can say so. */
  onReading?: (article: { slug: string; title: string }) => void;
  /** A scenario tool's card (FR-40), to show beside the answer; `lever` is the lever ids, for telemetry. */
  onCard?: (card: WhatIfCard, lever?: string, holdId?: string) => void;
  /** A scenario tool refused, with the lever ids it was asked for, for telemetry. */
  onRefused?: (tool: string, lever?: string) => void;
  /**
   * Each model call's tokens, as soon as that call ends. So a question stopped
   * by a deadline part way through still has its spend recorded.
   */
  onRoundUsage?: (usage: TurnUsage) => void;
};

export type AnswerOutcome = {
  usage: TurnUsage;
  /** Every model call this question took, including the one that answered. */
  rounds: number;
  /** Slugs read through the tool, in order. Excludes the article the reader is on. */
  reads: string[];
  /** Per round, so a cache miss can be told apart from a large tool result. */
  roundUsage: TurnUsage[];
  /** Why the answering call stopped. "max_tokens" means the answer was cut off. */
  stopReason: string | null;
};

/** Sent after the tool results, where the model's attention is. */
const AFTER_READING = `Read another article only if the question needs it. Otherwise write the answer now, starting with the provenance marker on its own first line, exactly as the instructions say. Keep it to about 80 words, 120 at most, however much you read, then the next-question lines.`;

/** After a scenario tool: the card carries the figures, so the text stays short and does not repeat them. */
const AFTER_SCENARIO = `Write the answer now, starting with the provenance marker on its own first line. The investor sees the tool's result as a card, so do not repeat its figures: say in one to three sentences which assumptions changed and which way the main figures moved, giving a cause only when it follows directly from the change, and how you read the question if it mattered. If the tool said "Not run", give its reason and point to the Scenario Lab. Then the next-question lines.`;

type Block = { type?: string; id?: string; name?: string; input?: unknown; text?: string };

function addUsage(total: TurnUsage, part: TurnUsage): void {
  total.input += part.input;
  total.output += part.output;
  total.cacheRead += part.cacheRead;
  total.cacheWrite += part.cacheWrite;
}

/**
 * Holds a round's text until it is known to be the answer.
 *
 * The answer opens with a provenance marker, so seeing one commits the round:
 * what was held is released and the rest streams through. A tool call before
 * that discards what was held. A round that ends with neither is flushed as it
 * is, and the assembler reads an unlabeled reply as general.
 */
class AnswerGate {
  private held = "";
  committed = false;
  emitted = false;

  constructor(private readonly onText: (delta: string) => void) {}

  push(delta: string): void {
    if (this.committed) {
      this.emit(delta);
      return;
    }
    this.held += delta;
    if (MARKER_PATTERNS.provenance.test(this.held)) {
      this.committed = true;
      const out = this.held;
      this.held = "";
      this.emit(out);
    }
  }

  /** A tool call has started. Anything held was the model narrating, not answering. */
  discard(): void {
    if (!this.committed) this.held = "";
  }

  /** The round is over and it was the last: whatever is held is the answer. */
  release(): void {
    if (this.held.length > 0) {
      this.committed = true;
      const out = this.held;
      this.held = "";
      this.emit(out);
    }
  }

  private emit(text: string): void {
    if (text.length === 0) return;
    this.emitted = true;
    this.onText(text);
  }
}

/** What read_article returns for one call, and whether it counted against the cap. */
function readArticle(
  input: unknown,
  state: { reads: string[]; onPage: string | null },
): { content: string; isError: boolean; read: { slug: string; title: string } | null } {
  const slug = typeof (input as { slug?: unknown })?.slug === "string" ? (input as { slug: string }).slug : "";
  const article = slug ? articleBySlug(slug) : null;
  if (!article) {
    return {
      content: `No published article has the slug "${slug}". Use a slug exactly as the library index shows it.`,
      isError: true,
      read: null,
    };
  }
  if (article.slug === state.onPage) {
    return {
      content: "This is the article the reader is on. Its full text is already in the reader's turn.",
      isError: false,
      read: null,
    };
  }
  if (state.reads.includes(article.slug)) {
    return { content: "Already read for this question. Its text is above.", isError: false, read: null };
  }
  if (state.reads.length >= MAX_ARTICLE_READS) {
    return {
      content: `Not read. A question may read ${MAX_ARTICLE_READS} articles and that limit is reached. Answer from the articles you have read, and point the reader to this one with its whole-article marker if it matters.`,
      isError: true,
      read: null,
    };
  }
  state.reads.push(article.slug);
  return { content: articleBlock(article), isError: false, read: { slug: article.slug, title: article.title } };
}

/**
 * Runs one question to its answer.
 *
 * Throws what the SDK throws, including on abort, so the caller keeps one error
 * path for the upstream call however many rounds it took.
 */
export async function answerQuestion(opts: {
  client: AnthropicFoundry;
  model: string;
  request: InsightsRequest;
  callbacks: AnswerCallbacks;
  signal?: AbortSignal;
  maxTokens?: number;
  ttl?: CacheTtl;
  /** Investor mode (investor raise FR-17, EM FR-28). Absent for the article assistant, whose request is unchanged. */
  investor?: InvestorMode;
}): Promise<AnswerOutcome> {
  const base = buildMessageRequest({
    model: opts.model,
    request: opts.request,
    maxTokens: opts.maxTokens,
    ttl: opts.ttl,
    investor: opts.investor,
  });
  const messages: InsightsApiMessage[] = [...base.messages];
  const usage: TurnUsage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const roundUsage: TurnUsage[] = [];
  const state = { reads: [] as string[], onPage: opts.request.articleSlug };

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const last = round === MAX_TOOL_ROUNDS;
    const params = {
      ...base,
      messages,
      // tool_choice changes only the message part of the cache, so the cached
      // index and instructions still read on this call.
      ...(last ? { tool_choice: { type: "none" as const } } : {}),
    };

    const gate = new AnswerGate(opts.callbacks.onText);
    const part: TurnUsage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

    const stream = opts.client.messages.stream(params as never, { signal: opts.signal });
    for await (const event of stream as AsyncIterable<Record<string, unknown>>) {
      const kind = event.type;
      if (kind === "content_block_start") {
        const block = event.content_block as Block | undefined;
        if (block?.type === "tool_use") gate.discard();
        continue;
      }
      if (kind === "content_block_delta") {
        const delta = event.delta as { type?: string; text?: string } | undefined;
        if (delta?.type === "text_delta" && delta.text) gate.push(delta.text);
        continue;
      }
      if (kind === "message_start") {
        const u = ((event.message as { usage?: Record<string, number> })?.usage ?? {}) as Record<string, number>;
        part.input = u.input_tokens ?? 0;
        part.cacheRead = u.cache_read_input_tokens ?? 0;
        part.cacheWrite = u.cache_creation_input_tokens ?? 0;
        continue;
      }
      if (kind === "message_delta") {
        const u = (event.usage ?? {}) as Record<string, number>;
        part.output = u.output_tokens ?? part.output;
      }
    }
    const final = (await stream.finalMessage()) as unknown as { content?: Block[]; stop_reason?: string };

    addUsage(usage, part);
    roundUsage.push(part);
    opts.callbacks.onRoundUsage?.(part);

    const toolUses = (final.content ?? []).filter((b) => b.type === "tool_use");

    // The answer is out, or there is nothing to run, or this was the last call.
    if (gate.committed || toolUses.length === 0 || last) {
      gate.release();
      return { usage, rounds: round + 1, reads: state.reads, roundUsage, stopReason: final.stop_reason ?? null };
    }

    let ranScenario = false;
    // Sequential, so a question's what-if count and the hourly limit are counted in order.
    const results: Array<Record<string, unknown>> = [];
    for (const use of toolUses) results.push(await (async () => {
      const scenario = opts.investor?.scenario;
      if (scenario && (SCENARIO_TOOL_NAMES as readonly string[]).includes(use.name ?? "")) {
        ranScenario = true;
        const r = await scenario(use.name ?? "", use.input);
        if (r.card) opts.callbacks.onCard?.(r.card, r.lever, r.holdId);
        else opts.callbacks.onRefused?.(use.name ?? "", r.lever);
        const content = r.card ? `${r.content}\n\nThe investor sees this as a card beside your answer.` : r.content;
        return { type: "tool_result", tool_use_id: use.id, content, ...(r.isError ? { is_error: true } : {}) };
      }
      if (use.name !== READ_ARTICLE_TOOL) {
        return {
          type: "tool_result",
          tool_use_id: use.id,
          content: `There is no tool called ${use.name}. The only tool is ${READ_ARTICLE_TOOL}.`,
          is_error: true,
        };
      }
      const result = readArticle(use.input, state);
      if (result.read) opts.callbacks.onReading?.(result.read);
      return {
        type: "tool_result",
        tool_use_id: use.id,
        content: result.content,
        ...(result.isError ? { is_error: true } : {}),
      };
    })());

    // Rebuilt rather than passed back, because the SDK's parsed message can carry
    // fields the API refuses on input, and an empty text block is refused too.
    const assistantBlocks = (final.content ?? []).flatMap((b): Array<Record<string, unknown>> => {
      if (b.type === "tool_use") return [{ type: "tool_use", id: b.id, name: b.name, input: b.input }];
      if (b.type === "text" && b.text && b.text.trim().length > 0) return [{ type: "text", text: b.text }];
      return [];
    });
    messages.push({ role: "assistant", content: assistantBlocks });
    // The reminder is measured rather than decorative: without it the model
    // dropped the provenance line on four of six answers written after a tool
    // round, and an unlabeled answer reads as general knowledge.
    messages.push({ role: "user", content: [...results, { type: "text", text: ranScenario ? AFTER_SCENARIO : AFTER_READING }] });
  }

  // Unreachable: the last round always returns.
  return { usage, rounds: MAX_TOOL_ROUNDS + 1, reads: state.reads, roundUsage, stopReason: null };
}
