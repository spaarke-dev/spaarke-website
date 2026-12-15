import { axisOf } from "@/lib/scenario/catalog";

/**
 * The set-owned inputs outside the firm profile that a newer set also brings
 * to saved scenarios (Ralph, 2026-12-14): the price position and the launch
 * cost. Signings, launches and funding stay the investor's.
 */
export const SET_OWNED_KEYS: readonly string[] = [
  "priceAdjustment",
  "targetVcp",
  "launchExpense",
  "launchShareSmall",
  "launchShareMedium",
  "launchShareLarge",
  // Release 05.08: the transformation period, so a saved scenario never runs the levers on an older record's 0
  "transformationMonths",
];

/**
 * A saved investor-v5 working copy opened under a newer assumption set takes
 * that set's firm terms and pricing and launch costs (Ralph, 2026-12-14):
 * every firm-profile input, the firm mix, the Small and Large terms and
 * SET_OWNED_KEYS come from the set. The investor's other choices (launch
 * plan, funding) are kept.
 */
export function withSetFirmTerms<T extends Record<string, unknown>>(inputs: T, baseline: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...inputs };
  for (const [k, v] of Object.entries(baseline)) if (axisOf(k) === "profile" || SET_OWNED_KEYS.includes(k)) out[k] = v;
  if (baseline.firmSizes !== undefined) out.firmSizes = baseline.firmSizes;
  else delete out.firmSizes;
  return out as T;
}

/** True when a working copy saved under `savedSet` (absent before 2026-12-14) needs the current set's firm terms. */
export const needsSetFirmTerms = (savedSet: unknown, currentSet: string): boolean => savedSet !== currentSet;
