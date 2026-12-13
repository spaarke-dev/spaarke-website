/**
 * Built-in exhibits, in registration order. Add new exhibits here; the
 * registry loads this list once.
 */
import type { ExhibitDef } from "../types";
import { networkAnnualRevenue } from "./network-annual-revenue";
import { scaleOperatingLeverage } from "./scale-operating-leverage";
import { scaleLaunchFeasibility } from "./scale-launch-feasibility";
import { financeFiveYearSummary } from "./finance-five-year-summary";
import { financeRevenueToCash } from "./finance-revenue-to-cash";
import { capitalMonthlyCash } from "./capital-monthly-cash";
import { capitalFundingSummary } from "./capital-funding-summary";
import { capitalTornado } from "./capital-tornado";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BUILT_IN_EXHIBITS: ExhibitDef<any>[] = [
  networkAnnualRevenue,
  // R3 to R5 (task 032)
  scaleOperatingLeverage,
  scaleLaunchFeasibility,
  financeFiveYearSummary,
  financeRevenueToCash,
  capitalMonthlyCash,
  capitalFundingSummary,
  capitalTornado,
];
