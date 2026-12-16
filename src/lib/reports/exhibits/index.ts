/**
 * Built-in exhibits, in registration order. Add new exhibits here; the
 * registry loads this list once.
 */
import type { ExhibitDef } from "../types";
import { networkAnnualRevenue } from "./network-annual-revenue";
import { memberFeeBridge, memberFeeBridgeV1 } from "./member-fee-bridge";
import { memberValueCapture, memberValueCaptureV1, memberValueCaptureV3 } from "./member-value-capture";
import { memberFiveYearAlternatives, memberFiveYearAlternativesV1 } from "./member-alternatives";
import { msoUnitEconomics, msoUnitEconomicsV1 } from "./mso-unit-economics";
import { msoMaturity, msoMaturityV1 } from "./mso-maturity";
import { msoReleasedHours, msoReleasedHoursV1 } from "./mso-released-hours";
import { scaleOperatingLeverage } from "./scale-operating-leverage";
import { scaleLaunchFeasibility, scaleLaunchFeasibilityV1, scaleLaunchFeasibilityV2 } from "./scale-launch-feasibility";
import { scaleTopDown } from "./scale-top-down";
import { financeFiveYearSummary, financeFiveYearSummaryV2 } from "./finance-five-year-summary";
import { financeRevenueToCash, financeRevenueToCashV2 } from "./finance-revenue-to-cash";
import { capitalMonthlyCash } from "./capital-monthly-cash";
import { capitalFundingSummary, capitalFundingSummaryV2 } from "./capital-funding-summary";
import { capitalTornado, capitalTornadoV1 } from "./capital-tornado";
import { summaryHeadlines } from "./summary";
import { msoContractYear, msoContractYearV2, scaleSeasonedMargin, financeContributionBridge } from "./story";
import { revenueRecurring, revenueRecurringV2, msoMemberPayback, msoMemberPaybackV2, scaleRevenueDelivery, scaleRevenueDeliveryV2, memberValueWaterfall, memberValueWaterfallV2, memberScaleEconomics, memberScaleEconomicsV2, memberScaleEconomicsV3 } from "./pitch";
import { summaryKpisV1, summaryKpis, summaryTrajectory, summaryNetwork, summaryUnitEconomics, summaryUnitEconomicsV1, summaryOperatingLeverage, summaryCapital } from "./summary-dashboard";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BUILT_IN_EXHIBITS: ExhibitDef<any>[] = [
  networkAnnualRevenue,
  // R1 Member Value and R2 Firm-MSO Profitability (task 031)
  memberFeeBridge,
  memberValueCapture,
  memberFiveYearAlternatives,
  msoUnitEconomics,
  msoMaturity,
  msoReleasedHours,
  // R3 to R5 (task 032)
  scaleOperatingLeverage,
  scaleLaunchFeasibility,
  financeFiveYearSummary,
  financeRevenueToCash,
  capitalMonthlyCash,
  capitalFundingSummary,
  capitalTornado,
  // R0 Executive Financial Summary (task 033), composed from the metrics above
  summaryHeadlines,
  // Engine 05.04: the firm mix and the launch driver (version 2 of each), and the top-down check.
  // Version 1 of each stays registered so old releases re-render identically.
  memberFeeBridgeV1,
  memberValueCaptureV1,
  memberFiveYearAlternativesV1,
  msoUnitEconomicsV1,
  msoMaturityV1,
  msoReleasedHoursV1,
  scaleLaunchFeasibilityV1,
  scaleTopDown,
  // R0 executive dashboard (task 101): compact exhibits over the same engine outputs.
  summaryKpis,
  summaryTrajectory,
  summaryNetwork,
  summaryUnitEconomics,
  summaryOperatingLeverage,
  summaryCapital,
  // Visual refinement (2026-12-14): summary.unit-economics version 2; version 1 stays registered for old releases.
  summaryUnitEconomicsV1,
  // Model review (2026-12-15): capital.tornado version 2 ranks the 60-month funding need; scale.launch-feasibility version 3
  // shows the pipeline the signings by size need. The earlier versions stay registered for old releases.
  capitalTornadoV1,
  scaleLaunchFeasibilityV2,
  // The investor story (2026-12-16): one Firm-MSO by contract year, seasoned against blended margin, contribution to EBITDA.
  msoContractYear,
  msoContractYearV2,
  scaleSeasonedMargin,
  financeContributionBridge,
  // The capital headline leads with the capital needed (version 2); version 1 stays registered for old releases.
  capitalFundingSummaryV2,
  // summary.kpis version 2 adds the capital needed and the month cash flow turns positive; version 1 stays registered.
  summaryKpisV1,
  // The six pitch exhibits (2026-12-16): recurring revenue, one Firm-MSO's payback, revenue against delivery cost, the member
  // value waterfall and the economics of growth. member.value-capture version 3 shows the premium as the capability fee.
  revenueRecurring,
  revenueRecurringV2,
  msoMemberPayback,
  msoMemberPaybackV2,
  scaleRevenueDelivery,
  scaleRevenueDeliveryV2,
  memberValueWaterfall,
  memberValueWaterfallV2,
  memberScaleEconomics,
  memberScaleEconomicsV2,
  memberScaleEconomicsV3,
  memberValueCaptureV3,
  // Engine 05.19: the finance exhibits carried below EBITDA (depreciation, EBIT, tax, net income) and to free cash flow after
  // capex and tax, with bad debt and payables. Version 1 of each stays registered for old releases.
  financeFiveYearSummaryV2,
  financeRevenueToCashV2,
];
