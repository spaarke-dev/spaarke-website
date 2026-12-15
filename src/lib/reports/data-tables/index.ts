/**
 * Supporting financial data tables (drill-down level 3), one registry shared
 * by the report Data view, CSV and XLSX export and Print Analysis's Detailed
 * mode. Each table belongs to one canonical report. Tables select engine
 * outputs; no new formulas here.
 *
 * Investor reports only. The staff-only R6 tables live in `./staff`, which
 * this module never imports (a test guards it), so investor routes and client
 * bundles never reach the investment module.
 */
import type { Audience } from "../types";
import type { InvestorDataTable } from "./common";
import { SUMMARY_TABLES } from "./summary";
import { MEMBER_TABLES } from "./member";
import { MSO_TABLES } from "./mso";
import { SCALE_TABLES } from "./scale";
import { FINANCE_TABLES } from "./finance";
import { CAPITAL_TABLES } from "./capital";
import {
  capitalEfficiency,
  scaleCapacityGaps,
  scalePipeline,
  capitalLiquidity,
  capitalMilestones,
  financeRecurringMargin,
  msoFirmByContractYear,
  scaleMemberCounts,
  financeConcentration,
  financeContractCommitments,
  financeContractValue,
  financeGrowthEfficiency,
  financeMarginByContractYear,
  financeRetention,
  financeRevenueBridge,
  msoFiveYearContribution,
  msoMemberInvestment,
  msoStaffingByContractYear,
  scaleConcurrentOnboarding,
  scaleStaffingLeverage,
} from "./metrics";

export type { InvestorDataTable } from "./common";

/** The investor tables (task 102), in the Data view's order: report by report, R0 to R5. */
export const DATA_TABLES: InvestorDataTable[] = [
  ...SUMMARY_TABLES,
  ...MEMBER_TABLES,
  ...MSO_TABLES,
  // Engine 05.10 (financial spec Phase B): the investor metrics, each in its report.
  msoMemberInvestment,
  msoFiveYearContribution,
  msoStaffingByContractYear,
  // Phase B gaps (additive, no new release).
  msoFirmByContractYear,
  ...SCALE_TABLES,
  // Engine 05.12 (financial spec Phase D): operating leverage.
  scaleStaffingLeverage,
  scaleConcurrentOnboarding,
  scaleMemberCounts,
  // Engine 05.15 (financial spec Phase E): pipeline and capacity gaps.
  scalePipeline,
  scaleCapacityGaps,
  ...FINANCE_TABLES,
  financeRevenueBridge,
  financeMarginByContractYear,
  financeGrowthEfficiency,
  financeContractValue,
  // Engine 05.11 (financial spec Phase C): contract durability.
  financeContractCommitments,
  financeRetention,
  financeConcentration,
  financeRecurringMargin,
  ...CAPITAL_TABLES,
  capitalEfficiency,
  capitalLiquidity,
  capitalMilestones,
];

export const dataTableById = (id: string) => DATA_TABLES.find((t) => t.tableId === id);

/** The tables of one report that an audience may see (the server applies the same rule to exports). */
export const dataTablesFor = (reportId: string, audience: Audience) =>
  DATA_TABLES.filter((t) => t.reportId === reportId && t.audiences.includes(audience));
