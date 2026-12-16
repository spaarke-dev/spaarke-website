/**
 * Shared selections for the R6 exhibits (BP-03 task 071). STAFF ONLY until
 * decision M6 releases R6: imported only by the R6 exhibit modules, which
 * only `src/lib/reports/staff-exhibits.ts` loads (guarded in
 * src/components/scenario/import-graph.test.ts).
 *
 * Display helpers only: every figure comes from `investment()` in
 * src/lib/scenario/investment.ts.
 */
import { millions, num, pct } from "@/components/scenario/format";
import type { InvestmentOutputs, MultipleLevel, ValuationCell } from "@/lib/scenario/investment";
import { QUALIFICATIONS } from "@/lib/scenario/investment";
import type { Audience, Dependencies, Variant } from "../types";

export type R = InvestmentOutputs;

/** The engine id the R6 exhibits read: the investment module over investor-v5 outputs. */
export const R6_ENGINE = "investment-r6";

/** Staff only (decision M6). */
export const R6_AUDIENCES: Audience[] = ["staff"];

/** Exhibit for Print Analysis, detailed for the staff preview and diligence. */
export const R6_VARIANTS: Variant[] = ["exhibit", "detailed"];

export const LEVELS: MultipleLevel[] = ["low", "mid", "high"];
export const LEVEL_TITLES: Record<MultipleLevel, string> = { low: "Low multiple", mid: "Mid multiple", high: "High multiple" };
export const PERIODS = LEVELS.map((l) => LEVEL_TITLES[l]);

/** The scenario's cells (the first case). */
export const scenarioRow = (r: R): ValuationCell[] => r.matrix[0];
/** The downside's cells (the second case), or null when the source has none. */
export const downsideRow = (r: R): ValuationCell[] | null => r.matrix[1] ?? null;

/** A fraction (0.016) as a percent ("1.6%"). Display only. */
export const share = (f: number) => pct(f * 100);
/** A simple IRR fraction as a percent; -1 reads "-100.0%". */
export const irrText = (f: number) => pct(f * 100);
export const moicText = (m: number) => `${m.toFixed(1)}x`;
export const multipleText = (m: number) => `${num(m)}x`;
export { millions };

export const R6_QUALIFICATIONS: string[] = [...QUALIFICATIONS];

export const R6_DEPENDS: Dependencies = {
  outputs: ["network.annual.ebitda", "network.annual.cashEnd", "network.funding.mode", "network.funding.seedAmount", "network.funding.autoRaise24", "network.funding.troughCash"],
  parameters: [
    "multiples.low",
    "multiples.mid",
    "multiples.high",
    "netDebt",
    "netDebtOverride",
    "safeAmount",
    "valuationCap",
    "capBasis",
    "safeDiscount",
    "pricedRoundValuation",
    "preMoneyShares",
    "optionPoolIncrease",
    "laterRoundDilution",
    "exitYears",
  ],
};

/** The levels whose proceeds are zero, in words ("low and mid"), or null when none are. */
export function zeroLevels(cells: ValuationCell[]): string | null {
  const zero = cells.filter((c) => c.proceeds <= 0).map((c) => c.level);
  if (zero.length === 0) return null;
  return zero.length === 1 ? zero[0] : `${zero.slice(0, -1).join(", ")} and ${zero[zero.length - 1]}`;
}
