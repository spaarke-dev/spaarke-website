import { FIRM_SIZES, LAUNCH_DRIVER, SIGN_KEYS, type FirmSize, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";

/**
 * Bottom up or top down (Ralph, 2026-12-15): how the launches are set, as the
 * Assumptions view's switch shows it. Bottom up is the launch driver
 * "signings by firm size" (3): new firms signed each year by size, and the
 * firm mix follows from them. Top down is any other driver: a launch plan
 * (or the funnel, or a revenue target) with a firm mix that splits it.
 *
 * Switching carries the current picture across, so a scenario does not jump
 * to unrelated stored values: top down takes the signings by year as its
 * launch plan and their shares as its mix; bottom up, when no signings are
 * set, splits the launch plan by the mix. Pure; the engine checks the result.
 */

export type LaunchMode = "bottom-up" | "top-down";

const LAUNCHES = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;

export function launchMode(a: Pick<InvestorV5Inputs, "launchDriver">): LaunchMode {
  return a.launchDriver === LAUNCH_DRIVER.tiers ? "bottom-up" : "top-down";
}

const signed = (a: InvestorV5Inputs, s: FirmSize): number => SIGN_KEYS[s].reduce((t, k) => t + (a[k] ?? 0), 0);

/** Firms signed over the five years, by size and in all. */
export function signingsBySize(a: InvestorV5Inputs): Record<FirmSize, number> & { total: number } {
  const by = Object.fromEntries(FIRM_SIZES.map((s) => [s, signed(a, s)])) as Record<FirmSize, number>;
  return { ...by, total: by.small + by.medium + by.large };
}

/** The mix the engine reads under bottom up: each size's share of all signings, percent; null with no signings. */
export function signedMix(a: InvestorV5Inputs): Record<FirmSize, number> | null {
  const n = signingsBySize(a);
  if (n.total <= 0) return null;
  const small = (100 * n.small) / n.total;
  const large = (100 * n.large) / n.total;
  return { small, medium: 100 - small - large, large };
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** Top down from bottom up: the signings by year become the launch plan and their shares the mix. */
export function toTopDown(a: InvestorV5Inputs): InvestorV5Inputs {
  if (launchMode(a) === "top-down") return a;
  const mix = signedMix(a);
  const plan = Object.fromEntries(LAUNCHES.map((k, y) => [k, FIRM_SIZES.reduce((t, s) => t + (a[SIGN_KEYS[s][y]] ?? 0), 0)]));
  const small = mix ? round1(mix.small) : a.mixSmall;
  const large = mix ? round1(mix.large) : a.mixLarge;
  return { ...a, launchDriver: LAUNCH_DRIVER.plan, ...(mix ? { ...plan, mixSmall: small, mixLarge: large, mixMedium: round1(100 - small - large) } : {}) };
}

/**
 * Bottom up from top down. Signings already set are kept. With none, the
 * launch plan is split by the mix; a size without its own firm terms takes
 * its share as Medium, since the engine prices signings on a size's terms,
 * and the stored mix is set to the shares signed.
 */
export function toBottomUp(a: InvestorV5Inputs): InvestorV5Inputs {
  if (launchMode(a) === "bottom-up") return a;
  if (signingsBySize(a).total > 0) return { ...a, launchDriver: LAUNCH_DRIVER.tiers };
  const has = (s: FirmSize) => s === "medium" || Boolean(a.firmSizes?.[s]);
  const next: InvestorV5Inputs = { ...a, launchDriver: LAUNCH_DRIVER.tiers };
  LAUNCHES.forEach((k, y) => {
    const total = Math.max(0, Math.round(a[k] ?? 0));
    const small = has("small") ? Math.round((total * a.mixSmall) / 100) : 0;
    const large = has("large") ? Math.min(total - small, Math.round((total * a.mixLarge) / 100)) : 0;
    next[SIGN_KEYS.small[y]] = small;
    next[SIGN_KEYS.large[y]] = large;
    next[SIGN_KEYS.medium[y]] = total - small - large;
  });
  // The stored mix follows the signings, so it never names a size without terms.
  const mix = signedMix(next);
  if (mix) {
    next.mixSmall = round1(mix.small);
    next.mixLarge = round1(mix.large);
    next.mixMedium = round1(100 - next.mixSmall - next.mixLarge);
  }
  return next;
}
