/**
 * Report-level headlines that replace the first exhibit's conclusion at the top of a report.
 *
 * Firm-MSO Profitability (owner decision 2026-12-16): the headline is the full-scope Firm-MSO, the same
 * basis as the report's sections 02 and 03 (the mix-weighted Firm-MSO with a firm mix, the Medium firm
 * otherwise), so the headline, the description and the margin cards never show two figures for one metric.
 */
import { millions, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { hasMix } from "./exhibits/firm-sizes";

type R = InvestorV5Outputs;

function msoProfitabilityHeadline(r: R): string | null {
  const y1 = r.maturity[0];
  const y5 = r.maturity[4];
  if (!y1 || !y5) return null;
  const firm = hasMix(r) ? "the mix-weighted Firm-MSO" : "one Medium Firm-MSO";
  if (y1.revenue <= 0 || y1.margin === null) return `At full scope, ${firm} earns no contracted fee in Year 1 in this scenario, so no gross margin is defined.`;
  const path =
    y5.margin === null
      ? ""
      : y5.margin > y1.margin
        ? `, targeted to reach ${pct(y5.margin)} by Year 5 as productivity lowers delivery cost`
        : y5.margin < y1.margin
          ? `, narrowing to ${pct(y5.margin)} by Year 5`
          : `, unchanged through Year 5`;
  const start = `At full scope, ${firm} earns ${millions(y1.revenue)} a year in contracted fees`;
  const margin = y1.margin < 0 ? `at a gross loss (${pct(y1.margin)} margin) in Year 1` : `at a ${pct(y1.margin)} gross margin in Year 1`;
  return `${start} ${margin}${path}, before Spaarke central cost.`;
}

const HEADLINES: Record<string, (r: R) => string | null> = {
  "mso-profitability": msoProfitabilityHeadline,
};

/** The report's own headline, or null when the report uses its first exhibit's conclusion. */
export function reportHeadline(reportId: string, r: R): string | null {
  const f = HEADLINES[reportId];
  return f ? f(r) : null;
}

export const hasReportHeadline = (reportId: string): boolean => reportId in HEADLINES;
