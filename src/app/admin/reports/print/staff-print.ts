/**
 * SERVER-ONLY, STAFF ROUTES ONLY. The staff side of Print Analysis (BP-03
 * task 050): the R6 Enterprise & Investment Value exhibits from the staff
 * registry, with their result, for PrintAnalysis's `staff` hook. Investor
 * prints never import this module (decision M6; the import-graph test and
 * scripts/check-engagement.mts guard the staff-only modules it reaches).
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { InvestmentInputs } from "@/lib/scenario/investment";
import { investmentSource, staffReportExhibits } from "@/lib/reports/staff-exhibits";
import { R6_ENGINE } from "@/lib/reports/r6/common";
import { INVESTMENT_REPORT_ID } from "@/lib/reports/print-plan";
import { STAFF_DATA_TABLES } from "@/lib/reports/data-tables/staff";

/** The R6 exhibits, their data tables and their result over a scenario's engine run (and an optional downside run). */
export function staffPrint(investmentInputs: InvestmentInputs, scenario: InvestorV5Outputs, downside?: InvestorV5Outputs) {
  return {
    exhibits: staffReportExhibits(INVESTMENT_REPORT_ID),
    tables: STAFF_DATA_TABLES,
    results: { [R6_ENGINE]: investmentSource(investmentInputs, { outputs: scenario }, downside ? { outputs: downside } : undefined) } as Record<string, unknown>,
  };
}
