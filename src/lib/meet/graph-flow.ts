import { trackException } from "@/lib/logger";
import { getMeetConfig, wantsGraphMode, withWindowDays } from "@/lib/meet/config";
import { getOpenSlots } from "@/lib/meet/service";
import { isStorageConfigured } from "@/lib/meet/store";

export type GraphFlow = { slots: string[]; durationMinutes: number };

/**
 * The Graph booking flow, when MEET_BOOKING_MODE=graph and every setting it
 * needs is present and Graph answers. Null means fall back: to the Bookings
 * embed when its URL is set, otherwise to /contact. The fallback is decided
 * per request, so a Graph outage degrades the page rather than breaking it.
 * Used by /meet and by the investor page's booking section, which asks for
 * a longer window.
 */
export async function loadGraphFlow(
  step = "meet.page",
  options: { windowDays?: number } = {},
): Promise<GraphFlow | null> {
  if (!wantsGraphMode()) return null;
  const base = getMeetConfig();
  const config = base && options.windowDays ? withWindowDays(base, options.windowDays) : base;
  if (!config || !isStorageConfigured()) {
    console.warn("[meet] MEET_BOOKING_MODE=graph but Graph or storage settings are missing; falling back.");
    return null;
  }
  try {
    const slots = await getOpenSlots(config);
    return {
      slots: slots.map((s) => new Date(s).toISOString()),
      durationMinutes: config.rules.durationMinutes,
    };
  } catch (err) {
    console.error("[meet] availability failed; falling back:", err);
    trackException(err instanceof Error ? err : new Error(String(err)), { step });
    return null;
  }
}
