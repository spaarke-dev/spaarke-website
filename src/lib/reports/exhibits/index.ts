/**
 * Built-in exhibits, in registration order. Add new exhibits here; the
 * registry loads this list once.
 */
import type { ExhibitDef } from "../types";
import { networkAnnualRevenue } from "./network-annual-revenue";
import { memberFeeBridge } from "./member-fee-bridge";
import { memberValueCapture } from "./member-value-capture";
import { memberFiveYearAlternatives } from "./member-alternatives";
import { msoUnitEconomics } from "./mso-unit-economics";
import { msoMaturity } from "./mso-maturity";
import { msoReleasedHours } from "./mso-released-hours";
import { scaleOperatingLeverage } from "./scale-operating-leverage";
import { scaleLaunchFeasibility } from "./scale-launch-feasibility";
import { financeFiveYearSummary } from "./finance-five-year-summary";
import { financeRevenueToCash } from "./finance-revenue-to-cash";
import { capitalMonthlyCash } from "./capital-monthly-cash";
import { capitalFundingSummary } from "./capital-funding-summary";
import { capitalTornado } from "./capital-tornado";
import { summaryHeadlines } from "./summary";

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
];
