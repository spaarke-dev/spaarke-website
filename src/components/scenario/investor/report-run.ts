import { calculate, INVESTOR_V5_INTEGER_KEYS, validate, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";

/**
 * The engine run behind the report screens (BP-03 task 035). The renderer in
 * components/reports stays engine-free, so the lab runs investor-v5 here,
 * once per set of inputs (the host memoizes), and passes the result down.
 * Invalid inputs return the reason instead of figures.
 */
export type ReportRun = { result: InvestorV5Outputs; error: null } | { result: null; error: string };

export function runReport(inputs: InvestorV5Inputs): ReportRun {
  try {
    validate(inputs);
    return { result: calculate(inputs), error: null };
  } catch (e) {
    return { result: null, error: e instanceof Error ? e.message : "These assumptions cannot be calculated." };
  }
}

/** Inputs the field controls round to whole numbers. */
export const REPORT_INTEGER_KEYS: readonly string[] = INVESTOR_V5_INTEGER_KEYS;
