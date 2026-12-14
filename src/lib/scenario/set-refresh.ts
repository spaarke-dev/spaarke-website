import { axisOf } from "@/lib/scenario/catalog";

/**
 * A saved investor-v5 working copy opened under a newer assumption set takes
 * that set's firm terms (Ralph, 2026-12-14): every firm-profile input, the
 * firm mix and the Small and Large terms come from the set, so a new set's
 * firm size, revenue and operating spend reach saved scenarios. The
 * investor's other choices (launch plan, pricing, funding) are kept.
 */
export function withSetFirmTerms<T extends Record<string, unknown>>(inputs: T, baseline: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...inputs };
  for (const [k, v] of Object.entries(baseline)) if (axisOf(k) === "profile") out[k] = v;
  if (baseline.firmSizes !== undefined) out.firmSizes = baseline.firmSizes;
  else delete out.firmSizes;
  return out as T;
}

/** True when a working copy saved under `savedSet` (absent before 2026-12-14) needs the current set's firm terms. */
export const needsSetFirmTerms = (savedSet: unknown, currentSet: string): boolean => savedSet !== currentSet;
