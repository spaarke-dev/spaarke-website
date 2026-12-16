/**
 * The capital assessment of the executive summary (design v02, page 4):
 * deterministic, from engine outputs only. Two separate flags, because both
 * can fail: cash-flow sustainability (does monthly operating cash flow turn
 * and stay positive within the horizon?) and funding sufficiency (does the
 * selected funding keep cash above zero, and above the minimum liquidity?).
 * Positive Year 5 EBITDA alone never makes a scenario sustainable.
 */
import type { FundingSummary } from "@/lib/scenario/commercial/types";

export type FundingStatus = "funded" | "additional-funding" | "not-sustainable";

export type FundingAssessment = {
  status: FundingStatus;
  /** Sustained positive monthly cash flow within 60 months. */
  sustainable: boolean;
  sustainedMonth: number | null;
  /** Cash never falls below zero with the selected funding. */
  aboveZero: boolean;
  /** Cash never falls below the minimum liquidity with the selected funding. */
  aboveReserve: boolean;
  firstNegativeMonth: number | null;
  troughMonth: number;
  troughCash: number;
  gapToZero: number;
  gapToReserve: number;
  headline: string;
  detail: string;
};

/** Engine amounts are $K. */
const money = (k: number) => {
  const n = k * 1000;
  const a = Math.abs(n);
  // At most one decimal (owner, 2026-12-16).
  const s = a >= 999_500 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `$${(a / 1e3).toFixed(0)}K` : `$${a.toFixed(0)}`;
  return n < 0 && s !== "$0" ? `-${s}` : s;
};

/** Amounts in $K, as the engine's network funding summary. `ebitda5` is Year 5 operating EBITDA, for the contrast only. */
export function assessFunding(f: FundingSummary, ebitda5: number): FundingAssessment {
  const sustainable = f.firstSustainedPositiveMonth !== null;
  const aboveZero = f.firstBreachMonth === null;
  const aboveReserve = f.minimumBreaches === 0;
  const status: FundingStatus = !sustainable ? "not-sustainable" : aboveZero && aboveReserve ? "funded" : "additional-funding";
  const ebitdaNote = ebitda5 > 0 ? "Positive Year 5 EBITDA" : "Negative Year 5 EBITDA";
  let headline: string;
  let detail: string;
  if (status === "funded") {
    headline = "Funded through sustainability";
    detail = `Monthly cash flow turns and stays positive from month ${f.firstSustainedPositiveMonth}; the selected funding keeps cash above the minimum liquidity, with the lowest balance ${money(f.troughCash)} in month ${f.troughMonth}.`;
  } else if (status === "additional-funding") {
    headline = "Additional funding required";
    detail = aboveZero
      ? `${ebitdaNote} and sustained positive cash flow from month ${f.firstSustainedPositiveMonth}, but cash falls below the minimum liquidity; ${money(f.gapToMinimum)} more keeps it there.`
      : `${ebitdaNote}, but cash falls below zero in month ${f.firstBreachMonth}; ${money(f.gapToZero)} additional funding keeps it at or above zero, ${money(f.gapToMinimum)} above the minimum liquidity.`;
  } else {
    headline = "Sustainability not achieved";
    detail = `Monthly cash flow does not turn and stay positive within 60 months${aboveZero ? "" : `; cash falls below zero in month ${f.firstBreachMonth}`}. ${ebitdaNote} does not by itself make the plan self-funding.`;
  }
  return {
    status,
    sustainable,
    sustainedMonth: f.firstSustainedPositiveMonth,
    aboveZero,
    aboveReserve,
    firstNegativeMonth: f.firstBreachMonth,
    troughMonth: f.troughMonth,
    troughCash: f.troughCash,
    gapToZero: f.gapToZero,
    gapToReserve: f.gapToMinimum,
    headline,
    detail,
  };
}
