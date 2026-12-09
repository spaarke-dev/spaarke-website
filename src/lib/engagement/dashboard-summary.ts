import { createHash } from "node:crypto";
import { foundryClient, foundryConfig } from "@/lib/insights/client";
import { ceilingState, recordSpend } from "@/lib/insights/ceiling";
import { countersAvailable } from "@/lib/insights/rate-limit-durable";
import { trackException } from "@/lib/logger";

/**
 * "What changed since you last looked" (Engagement Method FR-42): a few
 * sentences written by the assistant from the dashboard's own facts
 * (`summaryFacts`), which hold engagement names, stages and counts only. The
 * same facts give the same summary from a cache for half an hour, so a
 * reload costs nothing. It shares the article assistant's daily spend
 * ceiling. Null when the model is not configured, over the ceiling or fails;
 * the page then shows the counts alone.
 */

export const SUMMARY_INSTRUCTIONS = `You write a short note for Spaarke's staff at the top of their engagement dashboard: what changed since they last looked. Use only the facts given. Never add a name, number, date, cause or prediction that is not in them.

Write two to four plain sentences, about 70 words at most. Lead with what most needs attention: an engagement that moved forward, a meeting, questions handed to Ralph, overdue to-dos. Name engagements as the facts name them. Then one sentence on the overall level of activity. If nothing happened, say so in one sentence.

No headings, no bullet points, no em dashes, no praise, no exclamation marks. American spelling. Call network firms members, never partners.`;

const TTL_MS = 30 * 60_000;
const cache = new Map<string, { text: string; at: number }>();

export async function writeSummary(facts: string, now = Date.now()): Promise<string | null> {
  const key = createHash("sha256").update(facts).digest("hex");
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.text;
  const config = foundryConfig();
  if (!config) return null;
  try {
    if (countersAvailable() && (await ceilingState()).reached) return null;
    const res = await foundryClient(config).messages.create({
      model: config.deployment,
      max_tokens: 300,
      system: SUMMARY_INSTRUCTIONS,
      messages: [{ role: "user", content: `<facts>\n${facts}\n</facts>` }],
    });
    const u = res.usage;
    if (countersAvailable() && u) {
      await recordSpend({
        input: u.input_tokens ?? 0,
        output: u.output_tokens ?? 0,
        cacheRead: u.cache_read_input_tokens ?? 0,
        cacheWrite: u.cache_creation_input_tokens ?? 0,
      }).catch(() => {});
    }
    const text = res.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .replace(/\s*[—–]\s*/g, ", ")
      .trim();
    if (!text) return null;
    if (cache.size > 200) cache.clear();
    cache.set(key, { text, at: now });
    return text;
  } catch (err) {
    trackException(err instanceof Error ? err : new Error(String(err)), { step: "dashboard.summary" });
    return null;
  }
}
