import { checkRateLimit } from "@/lib/rate-limit";
import { countersAvailable, countInWindow } from "@/lib/insights/rate-limit-durable";
import { trackEvent } from "@/lib/logger";
import { siteUrl } from "@/lib/ask-ai";

/**
 * Abuse controls for the public MCP server.
 *
 * Nothing behind /mcp costs money per call: no model, only reads of a JSON file
 * bundled at build time. So the limits exist to stop one client scraping or
 * hammering the function, not to protect a budget, and that changes two things
 * compared with the insights endpoint:
 *
 * - **They fail open.** If Table Storage cannot count, the call is served and the
 *   failure is logged. The in-process burst limit still applies.
 * - **They are generous.** A connector's requests come from the assistant
 *   vendor's servers, not from the reader's machine, so every claude.ai user who
 *   adds the connector may share a handful of egress addresses. A per-IP limit
 *   sized for one person would throttle all of them. The limits are a backstop
 *   against a single scripted client, set by app setting so they can be tuned
 *   from production data without a deploy.
 */

function envInt(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export const MCP_LIMITS = {
  /** Every POST, counted in process. Cheap first line against a tight loop. */
  burstPerMinute: () => envInt("MCP_BURST_PER_MINUTE", 120),
  /** Tool calls, counted durably across instances. */
  toolCallsPerIpHour: () => envInt("MCP_TOOL_CALLS_PER_IP_HOUR", 600),
  toolCallsPerIpDay: () => envInt("MCP_TOOL_CALLS_PER_IP_DAY", 5_000),
};

export function checkBurst(ipHash: string): { allowed: true } | { allowed: false; retryAfter: number } {
  return checkRateLimit(ipHash, { bucket: "mcp", max: MCP_LIMITS.burstPerMinute() });
}

/** Partitions in the shared counters table. Distinct from the insights scopes. */
const PARTITION = { hour: "mcp-ip-hour", day: "mcp-ip-day" } as const;

function minutes(seconds: number): string {
  const m = Math.max(1, Math.ceil(seconds / 60));
  return `${m} minute${m === 1 ? "" : "s"}`;
}

/**
 * Counts one tool call for this address. Returns a refusal message written for
 * the assistant to relay, because a tool error the model can read is more useful
 * to the reader than an HTTP status the connector swallows.
 */
export async function checkToolCall(
  ipHash: string,
): Promise<{ allowed: true } | { allowed: false; message: string }> {
  if (!countersAvailable()) return { allowed: true };
  try {
    const hour = await countInWindow(PARTITION.hour, ipHash, "hour");
    if (hour.count > MCP_LIMITS.toolCallsPerIpHour()) {
      trackEvent("mcp.rate_limited", { scope: "ip-hour" });
      return {
        allowed: false,
        message: `The Spaarke library is receiving too many requests from this connection. Try again in ${minutes(hour.retryAfterSeconds)}, or read the articles at ${siteUrl()}/why-spaarke.`,
      };
    }
    const day = await countInWindow(PARTITION.day, ipHash, "day");
    if (day.count > MCP_LIMITS.toolCallsPerIpDay()) {
      trackEvent("mcp.rate_limited", { scope: "ip-day" });
      return {
        allowed: false,
        message: `The Spaarke library has reached today's request limit for this connection. Try again tomorrow, or read the articles at ${siteUrl()}/why-spaarke.`,
      };
    }
    return { allowed: true };
  } catch (err) {
    console.error("[mcp] durable counter failed, serving anyway:", err);
    trackEvent("mcp.counters_error", { message: String((err as Error)?.message ?? err).slice(0, 200) });
    return { allowed: true };
  }
}

/*
 * The personal investor address (investor raise FR-21) also counts tool calls
 * per key, so one leaked address cannot be scripted from many networks. The
 * counter row is named by a hash of the key, never the key itself. Same fail
 * open rule: the material is already the member's to read.
 */

export const MCP_KEY_LIMITS = {
  toolCallsPerKeyHour: () => envInt("MCP_TOOL_CALLS_PER_KEY_HOUR", 200),
  toolCallsPerKeyDay: () => envInt("MCP_TOOL_CALLS_PER_KEY_DAY", 1_000),
};

const KEY_PARTITION = { hour: "mcp-key-hour", day: "mcp-key-day" } as const;

export async function checkKeyToolCall(
  keyHash: string,
): Promise<{ allowed: true } | { allowed: false; message: string }> {
  if (!countersAvailable()) return { allowed: true };
  try {
    const hour = await countInWindow(KEY_PARTITION.hour, keyHash, "hour");
    if (hour.count > MCP_KEY_LIMITS.toolCallsPerKeyHour()) {
      trackEvent("mcp.rate_limited", { scope: "key-hour", route: "mcp-investor" });
      return {
        allowed: false,
        message: `This connector has made many requests in the last hour. Try again in ${minutes(hour.retryAfterSeconds)}.`,
      };
    }
    const day = await countInWindow(KEY_PARTITION.day, keyHash, "day");
    if (day.count > MCP_KEY_LIMITS.toolCallsPerKeyDay()) {
      trackEvent("mcp.rate_limited", { scope: "key-day", route: "mcp-investor" });
      return { allowed: false, message: "This connector has reached today's request limit. Try again tomorrow." };
    }
    return { allowed: true };
  } catch (err) {
    console.error("[mcp] durable key counter failed, serving anyway:", (err as Error)?.message);
    trackEvent("mcp.counters_error", { message: String((err as Error)?.message ?? err).slice(0, 200) });
    return { allowed: true };
  }
}
