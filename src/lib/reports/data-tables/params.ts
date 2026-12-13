/**
 * The input parameters each data table depends on, taken from the exhibits
 * that already read the same outputs, so the Assumptions view and the
 * dependency index list one set per figure.
 */
import { capitalFundingSummary } from "../exhibits/capital-funding-summary";
import { capitalMonthlyCash } from "../exhibits/capital-monthly-cash";
import { capitalTornado } from "../exhibits/capital-tornado";
import { financeFiveYearSummary } from "../exhibits/finance-five-year-summary";
import { memberFiveYearAlternatives } from "../exhibits/member-alternatives";
import { memberFeeBridge } from "../exhibits/member-fee-bridge";
import { memberValueCapture } from "../exhibits/member-value-capture";
import { msoMaturity } from "../exhibits/mso-maturity";
import { msoReleasedHoursV1 } from "../exhibits/mso-released-hours";
import { msoUnitEconomics } from "../exhibits/mso-unit-economics";
import { scaleLaunchFeasibility } from "../exhibits/scale-launch-feasibility";
import { scaleOperatingLeverage } from "../exhibits/scale-operating-leverage";

const unique = (...lists: string[][]) => [...new Set(lists.flat())];

export const memberValueParameters = unique(memberValueCapture.dependsOn.parameters);
export const memberBridgeParameters = unique(memberFeeBridge.dependsOn.parameters);
export const memberAlternativesParameters = unique(memberFiveYearAlternatives.dependsOn.parameters);
export const msoParameters = unique(msoUnitEconomics.dependsOn.parameters, msoMaturity.dependsOn.parameters);
export const ledgerParameters = unique(msoReleasedHoursV1.dependsOn.parameters);
export const scaleParameters = unique(scaleOperatingLeverage.dependsOn.parameters);
export const launchParameters = unique(scaleLaunchFeasibility.dependsOn.parameters);
export const financeParameters = unique(financeFiveYearSummary.dependsOn.parameters);
export const cashParameters = unique(capitalMonthlyCash.dependsOn.parameters);
export const fundingParameters = unique(capitalFundingSummary.dependsOn.parameters, capitalMonthlyCash.dependsOn.parameters);
export const sensitivityParameters = unique(capitalTornado.dependsOn.parameters);
export const summaryParameters = unique(financeFiveYearSummary.dependsOn.parameters, capitalFundingSummary.dependsOn.parameters);
