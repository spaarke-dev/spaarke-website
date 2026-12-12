/**
 * Funding and liquidity measures (BP-01 FR-57, task 049), read from the
 * statements; nothing here adds cash.
 *
 * - Pre-financing cumulative cash: operating plus investing cash to date,
 *   with debt interest added back (interest exists only because of the
 *   financing). Opening cash is not in it; requirements subtract it once.
 * - Cash after funding: the balance sheet's closing cash, with the included
 *   funding events only.
 * - Peak deficit: the largest pre-financing shortfall over the 60 months.
 * - Reserve target: a percent of that peak, or a fixed amount.
 * - Trough: the lowest closing cash and its month; first breach: the first
 *   month closing cash is below zero.
 * - Restore zero and restore the reserve: what the funding schedule still
 *   lacks, max(0, target - trough cash). Not added to cash.
 * - 24- and 60-month requirements: the single initial raise that covers the
 *   peak pre-financing deficit within the horizon plus the reserve, less
 *   opening cash. On the legacy inputs these are the legacy raise figures.
 * - First sustained positive operating cash flow: the first month from which
 *   operating cash stays positive through month 60.
 * The historical planning estimate is carried beside them for comparison.
 */
import type { PlanStatements } from "./statements";
import { cumulative } from "./lines";
import { effectiveCommercial } from "./commercial";
import { isCommercial, type FundingSummary, type PlanInputs, type PlanningWarning, type PlanScenario, type Series } from "./types";

const peakOf = (s: Series, months: number) => Math.max(0, ...s.slice(0, months).map((v) => -v));

/** The raise that covers the peak deficit within `months` plus the reserve, less opening cash. */
function requirement(pre: Series, months: number, inputs: PlanInputs): number {
  const peak = peakOf(pre, months);
  const reserve = inputs.reserve.kind === "fixed" ? inputs.reserve.amount : (peak * inputs.reserve.pct) / 100;
  return Math.max(0, peak + reserve - (inputs.openingBalances?.cash ?? 0));
}

export function fundingSummary(inputs: PlanInputs, st: Pick<PlanStatements, "accounts">, scenario?: PlanScenario): { funding: FundingSummary; warnings: PlanningWarning[] } {
  const a = st.accounts;
  const pre = cumulative(a["cf.operating"].map((v, i) => v - a["cf.interest"][i] + a["cf.investing"][i]));
  const cash = [...a["bs.cash"]];
  const peakDeficit = peakOf(pre, pre.length);
  const reserveTarget = inputs.reserve.kind === "fixed" ? inputs.reserve.amount : (peakDeficit * inputs.reserve.pct) / 100;
  let troughIndex = 0;
  cash.forEach((v, i) => (v < cash[troughIndex] ? (troughIndex = i) : undefined));
  const troughCash = cash[troughIndex];
  const breach = cash.findIndex((v) => v < 0);
  const cfo = a["cf.operating"];
  let sustained: number | null = null;
  for (let i = cfo.length - 1; i >= 0 && cfo[i] > 0; i--) sustained = i + 1;

  const funding: FundingSummary = {
    preFinancingCumulative: pre,
    cashAfterFunding: cash,
    reserveTarget,
    peakDeficit,
    troughMonth: troughIndex + 1,
    troughCash,
    firstBreachMonth: breach < 0 ? null : breach + 1,
    restoreZero: Math.max(0, -troughCash),
    restoreReserve: Math.max(0, reserveTarget - troughCash),
    requirement24: requirement(pre, 24, inputs),
    requirement60: requirement(pre, 60, inputs),
    sustainedPositiveCfoMonth: sustained,
    legacyEstimate: inputs.legacyEstimate ?? null,
  };
  // Commercial mode: the minimum cash balance is checked as the investor-v5 lab checks it, apart from the reserve.
  if (isCommercial(inputs)) {
    const minimumCash = effectiveCommercial(inputs, scenario).commercial.funding.minimumLiquidity;
    funding.minimumCash = minimumCash;
    funding.restoreMinimum = Math.max(0, minimumCash - troughCash);
  }
  const warnings: PlanningWarning[] = [];
  if (funding.restoreReserve > 0) warnings.push({ code: "funding.reserve-gap", message: "The funding schedule does not keep cash at or above the reserve target in every month." });
  if ((funding.restoreMinimum ?? 0) > 0) warnings.push({ code: "funding.minimum-gap", message: "The funding schedule does not keep cash at or above the minimum cash balance in every month." });
  if (sustained === null) warnings.push({ code: "funding.no-positive-cfo", message: "Operating cash flow does not stay positive by month 60." });
  if (funding.legacyEstimate !== null) warnings.push({ code: "funding.legacy-estimate", message: "The historical planning estimate is shown for comparison only. It is not the plan's raise." });
  return { funding, warnings };
}
