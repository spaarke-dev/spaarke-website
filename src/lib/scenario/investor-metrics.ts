/**
 * Investor metrics (release 05.10, financial spec Phase B): the contracted
 * revenue bridge, member investment and payback, margin by contract age, burn
 * multiple and capital productivity. Additive: every figure is read from the
 * engine's own months and cohorts, and nothing here feeds back into them.
 *
 * Definitions follow the Investment Economics and Financial Metrics
 * Specification, adapted to how this engine works:
 * - A firm signs, goes live after onboarding, then activates its scope over the
 *   ramp. CRR counts every signed firm not yet exited at its full contracted
 *   scope; ARR counts live firms at their activated share. CRR less ARR splits
 *   into signed firms not yet live and the unactivated scope of live firms.
 * - Contracted fees are committed fees less credits (the fee provider's
 *   contracted annual fee); expected variable fees are left out, as the spec asks.
 * - Member investment (TMI) is the launch cost spent over onboarding, the other
 *   working capital at go-live and the negative contribution (collections less
 *   delivery cost) before contribution turns positive for good. Acquisition
 *   spend sits in central cost, so it is not added again.
 * - Release 05.22 (owner): three distinct capital measures. Investment capital
 *   productivity (primary, investor-facing) divides CRR, ARR, recognized
 *   revenue and operating EBITDA by cumulative external capital raised.
 *   Operating capital efficiency (secondary) divides them by the operating
 *   funding need to date (capitalConsumed: the deepest cumulative operating
 *   cash need, before reserves; not gross expenditure). Capital utilization is
 *   that need over capital raised. crrPerCapital and arrPerCapital are the
 *   operating-efficiency CRR and ARR, kept for the data tables.
 * Release 05.10 follow-up (financial spec Phase B leftovers), additive again:
 * - Rule of 40 (F05) is revenue growth plus free cash flow margin in the same
 *   year. Capex is not modeled, so free cash flow is operating cash flow.
 * - Incremental gross and EBITDA margin (L07) are the change in gross profit or
 *   EBITDA over the change in recognized revenue on the prior year; not
 *   meaningful when revenue did not grow.
 * - ACV (R07) is CRR per signed firm not exited and ARR per live firm, at year
 *   end. Firms of one size share terms, so the distribution across firms comes
 *   from the size mix and each firm's contract age (escalation): reported as
 *   the lowest, median and highest firm and the average by size.
 * - Five-year contribution per firm (U07) is each size's standalone firm over
 *   the 60 months from signing: collections less delivery cost, then net of
 *   the launch cost and working capital. Central cost is not allocated. The
 *   risk-adjusted (discounted, scenario-weighted) form needs a discount rate
 *   and scenario weights the model does not hold, so it is not built.
 * Release 05.11 (financial spec Phase C, contract durability), additive:
 * - A contract term runs from go-live; each renewal runs another term. The
 *   enforceable minimum is the contracted fee (committed fees less credits at
 *   full scope), owner decision 2026-12-15. TCV (R08) is that fee over the
 *   initial term, escalation included; the remaining minimum commitment runs
 *   to the end of the current term. Firms with no fixed term have none.
 * - Termination exposure (D02) is the remaining commitment a firm could avoid
 *   by ending early: what is left after the notice months and termination fee
 *   it would still pay. Firms with no fixed term are shown apart, since they
 *   may leave after notice.
 * - GRR, NRR and the ARR bridge (D03 to D05) follow the firms live at the
 *   prior year end over the year. Expansion is price (escalation of the
 *   contracted fee) and scope (later-starting capabilities and the activation
 *   ramp); churn is exits and non-renewals. The model has no step-downs, so
 *   contraction is zero unless a fee falls.
 * - Retention (D06) counts the opening live firms still live at year end;
 *   renewal counts the term ends in the year that renewed.
 * - Concentration (D07) is the largest firm's and the top five firms' share of
 *   year-end ARR and of the year's recognized revenue.
 * Release 05.12 (financial spec Phase D, operating leverage), additive:
 * - Delivery FTEs (L03) are the delivery personnel cost over the loaded cost
 *   per delivery FTE. With the levers on, the personnel cost is the existing
 *   operations' cost times the firm's personnel share today (owner decision
 *   2026-12-15), so FTEs fall along the transformation path. Avoided FTEs are
 *   the firm's own personnel at the same activated scope less those FTEs.
 * - Capacity per delivery FTE (L02) has no metered unit (OCU is deferred): the
 *   live firms' full-scope contracted fee per delivery FTE stands in.
 * - Revenue and gross profit per FTE (L04) use average FTEs in the year, for
 *   delivery alone and for all FTEs (delivery, onboarding and central).
 * - Concurrent onboarding (E04) counts firms signed and not yet live each
 *   month; the onboarding team per firm turns it into FTE demand.
 * - Members per central FTE (E05) divides year-end live firms by central FTEs
 *   (central cost over the loaded cost per central FTE); with capacity steps,
 *   utilization is live firms over the firms the central capacity supports.
 * - A staffing input left at 0 is not entered, and its figures are null.
 * Phase B gaps (additive, no new inputs or release):
 * - Member counts (R06) add firms onboarding, fully active and going live,
 *   and exits split by exit and non-renewal.
 * - Acquisition and activation cost (U02): the year's allocated acquisition
 *   spend per firm signed (it sits in central cost), and launch cost per firm
 *   going live.
 * - Each size's firm by contract year (U03): contracted fee, recognized
 *   revenue, delivery cost and gross profit, ramp included.
 * - Recurring service gross margin (F02): all modeled revenue is recurring and
 *   launch cost sits below gross profit, so it is the gross margin; the view
 *   also shows the margin after launch cost. FCF (F04) is operating cash flow.
 * - Cash thresholds (C02): first months below zero and below the minimum cash
 *   balance, months below each, and runway at year end. Break-even (C06): the
 *   first and the sustained positive EBITDA month beside the sustained
 *   positive cash flow month.
 * - Deployment (C07): the uses of cash up to the deepest cumulative operating
 *   cash need (central cost, launch cost, working capital, less member
 *   contribution), which add to the capital consumed, against opening cash
 *   and funding received.
 * Release 05.15 (financial spec Phase E), additive and report only:
 * - Pipeline (E01): conversion is the design rate times the sign rate. The
 *   opportunities the signings need are the signings over the conversion.
 *   With a sales cycle per size, each signing implies its opportunities were
 *   qualified that many months earlier: the opportunities to qualify in each
 *   year, those in progress at year end and their contracted value.
 * - Capacity gaps (E06): signings against the funnel's expected signings,
 *   onboarding team demand against the onboarding FTEs available each year,
 *   and live firms against central capacity when it grows in steps. Gaps are
 *   reported, never acted on: revenue, cost and cash follow the plan.
 * Pure; no figures. Amounts in USD thousands; index 0 of every series is month 1.
 */
import type { FirmSize } from "./commercial/types";

export type MemberSeries = {
  cohort: number;
  size: FirmSize;
  signMonth: number;
  goLiveMonth: number;
  /** Launch cost spent each month (over onboarding, or at go-live). */
  launchCost: number[];
  /** Other working capital placed each month (at go-live). */
  workingCapital: number[];
  revenue: number[];
  delivery: number[];
  collected: number[];
  /** Contracted annual fee at full scope while signed and not exited, else 0. */
  crr: number[];
  /** Annualized fee at the activated share of scope while live, else 0. */
  arr: number[];
  /** Contract year (0 is the first) while live, -1 otherwise. */
  contractYear: number[];
  /** Release 05.11: the contract terms, how the firm stops, and its commitment by month. */
  durability?: Durability;
  /** Release 05.12: delivery personnel cost and activation by month, and the size's staffing inputs. */
  staffing?: Staffing;
  /** Release 05.15: months from a qualified opportunity to signing; 0 is not entered. */
  salesCycle?: number;
  /**
   * Release 05.23: the contractual escalation, percent a year, present only when the member's fees grow. The retention bridge
   * then counts escalation alone as price and the rest of the change in the contracted fee as scope.
   */
  escalation?: number;
};

export type Staffing = {
  /** Delivery personnel cost each month (USD K a month). */
  personnel: number[];
  /** Share of scope activated each month while live. */
  activation: number[];
  /** Loaded annual cost of one delivery FTE; 0 is not entered. */
  fteCost: number;
  /** FTEs on the firm while it onboards; 0 is not entered. */
  onboardingTeam: number;
  /** The firm's own annual personnel cost at full scope, before the MLO. */
  baselinePersonnel: number;
  /** Release 05.23: the personnel cost of its work served by the pooled delivery center each month; absent without pooling. */
  pooled?: number[];
};

export type Durability = {
  /** Contract term in months from go-live; 0 is no fixed term. */
  term: number;
  notice: number;
  /** Termination fee in months of the contracted fee. */
  terminationFee: number;
  stopMonth: number | null;
  stopReason: "exit" | "nonRenewal" | null;
  termEnds: { month: number; renewed: boolean }[];
  /** The contracted fee over the initial term (0 without a fixed term). */
  tcv: number;
  /** Minimum fees still due to the end of the current term, after this month. */
  remaining: number[];
  remainingMonths: number[];
  /** What early termination would still pay: notice months and the fee, at most the remaining commitment. */
  secured: number[];
};

export type MemberEconomics = {
  launchCost: number;
  workingCapital: number;
  /** Negative contribution before contribution turns positive for good. */
  earlyLoss: number;
  /** Total member investment: launch cost, working capital and early loss. */
  tmi: number;
  /** Deepest cumulative member cash position, as a positive need. */
  peakCash: number;
  peakMonth: number | null;
  /** First month from which contribution stays at or above zero; null if not within the horizon. */
  positiveContributionMonth: number | null;
  /** First month from which cumulative member cash stays at or above zero (TMIP); null if not within the horizon. */
  paybackMonth: number | null;
  /** Contribution and cumulative member cash by month. */
  contribution: number[];
  cumulative: number[];
};

const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

/** One firm's investment and payback, from its own months. Months are plan months; the caller turns them into ages. */
export function memberEconomics(s: MemberSeries): MemberEconomics {
  const n = s.revenue.length;
  const contribution = s.collected.map((c, i) => c - s.delivery[i]);
  const cumulative: number[] = [];
  let run = 0;
  for (let i = 0; i < n; i++) cumulative.push((run += contribution[i] - s.launchCost[i] - s.workingCapital[i]));
  const lastNegative = (xs: number[]) => {
    for (let i = xs.length - 1; i >= 0; i--) if (xs[i] < 0) return i;
    return -1;
  };
  const lastLoss = lastNegative(contribution);
  const anyGain = contribution.some((c) => c > 0);
  const positiveContributionMonth = !anyGain || lastLoss === n - 1 ? null : lastLoss >= 0 ? lastLoss + 2 : contribution.findIndex((c) => c > 0) + 1;
  const lossUntil = positiveContributionMonth === null ? n : positiveContributionMonth - 1;
  const earlyLoss = sum(contribution.slice(0, lossUntil).map((c) => Math.max(0, -c)));
  const launchCost = sum(s.launchCost);
  const workingCapital = sum(s.workingCapital);
  let peakCash = 0;
  let peakMonth: number | null = null;
  cumulative.forEach((c, i) => {
    if (-c > peakCash) {
      peakCash = -c;
      peakMonth = i + 1;
    }
  });
  const lastBelow = lastNegative(cumulative);
  const paybackMonth = lastBelow === n - 1 ? null : lastBelow >= 0 ? lastBelow + 2 : peakCash > 0 ? null : s.signMonth;
  return { launchCost, workingCapital, earlyLoss, tmi: launchCost + workingCapital + earlyLoss, peakCash, peakMonth, positiveContributionMonth, paybackMonth, contribution, cumulative };
}

export type MetricsYear = {
  year: number;
  /** Contracted recurring revenue at year end: every signed firm not exited, at full scope. */
  crr: number;
  /** In-force recurring revenue at year end: live firms at their activated scope. */
  arr: number;
  /** CRR of firms signed and not yet live. */
  signedNotLive: number;
  /** CRR of live firms not yet activated (the ramp). */
  notYetActivated: number;
  revenue: number;
  crrGrowth: number | null;
  arrGrowth: number | null;
  revenueGrowth: number | null;
  /** Firms signed in the year and their contracted annual fee at signing (gross new CRR). */
  signed: number;
  newCrr: number;
  netNewCrr: number;
  netNewArr: number;
  /** Operating cash used in the year (zero when operating cash flow is positive). Funding is excluded. */
  burn: number;
  /** Burn over net new ARR; null when cash flow is positive or ARR did not grow. */
  burnMultiple: number | null;
  /** The deepest cumulative operating cash need up to year end: the operating funding need before reserves. Not gross expenditure. */
  capitalConsumed: number;
  /** CRR and ARR over the operating funding need to date (operating capital efficiency); kept for the data tables. */
  crrPerCapital: number | null;
  arrPerCapital: number | null;
  /** Release 05.22: cumulative external capital raised to year end (funding received; opening cash excluded). */
  externalCapitalRaised: number;
  /** Investment capital productivity, the primary investor measure: year-end CRR and ARR, and the year's recognized revenue and operating EBITDA, over cumulative external capital raised. Null without external capital. */
  investmentProductivity: CapitalRatios;
  /** Operating capital efficiency, the secondary management measure: the same outputs over the peak cumulative operating funding need to date, before reserves. Null without a need. */
  operatingEfficiency: CapitalRatios;
  /** Capital utilization: the operating funding need to date over cumulative external capital raised. Null without external capital. */
  capitalUtilization: number | null;
  /** Member investment of the firms signed in the year, each at its size's standalone TMI. */
  memberInvestment: number;
  tmiPerNewCrr: number | null;
  /** Gross profit, EBITDA and free cash flow in the year (FCF equals operating cash flow: no capex). */
  grossProfit: number;
  ebitda: number;
  freeCashFlow: number;
  fcfMargin: number | null;
  /** Revenue growth plus FCF margin, in points; null in Year 1 or without revenue. */
  ruleOf40: number | null;
  /** Change in gross profit (or EBITDA) over the change in revenue on the prior year, percent; null when revenue did not grow. */
  incrementalGrossMargin: number | null;
  incrementalEbitdaMargin: number | null;
  /** Firms signed and not exited (CRR above zero) and live firms (ARR basis) at year end. */
  signedFirms: number;
  liveFirms: number;
  /** ACV: CRR per signed firm and ARR per live firm, at year end. */
  acvSigned: number | null;
  acvLive: number | null;
  /** The distribution of contracted annual fee (CRR) across the signed firms at year end. */
  acvLowest: number | null;
  acvMedian: number | null;
  acvHighest: number | null;
  acvBySize: Record<FirmSize, { firms: number; average: number | null }>;
  // Release 05.11: contract durability
  /** TCV of the firms signed in the year that have a fixed term. */
  tcvSigned: number;
  /** CRR at year end of firms on a fixed term and with no fixed term. */
  crrFixedTerm: number;
  crrNoTerm: number;
  /** Remaining minimum commitment at year end, to the end of each current term. */
  remainingCommitment: number;
  /** Fee-weighted remaining and original term of the fixed-term firms, months; null without any. */
  weightedRemainingTerm: number | null;
  weightedOriginalTerm: number | null;
  /** What early termination would still pay (notice and fee), all signed firms. */
  securedOnTermination: number;
  /** Remaining commitment not secured by notice and fee: what early termination could avoid. */
  terminationExposure: number;
  /** ARR bridge of the firms live at the prior year end. */
  openingArr: number;
  expansionPrice: number;
  expansionScope: number;
  contraction: number;
  churnExit: number;
  churnNonRenewal: number;
  closingArrRetained: number;
  /** Percent; null without opening ARR. */
  grr: number | null;
  nrr: number | null;
  openingFirms: number;
  retainedFirms: number;
  firmRetention: number | null;
  renewalsDue: number;
  renewed: number;
  renewalRate: number | null;
  /** Shares of year-end ARR and of the year's revenue, percent; null without any. */
  largestArrShare: number | null;
  topFiveArrShare: number | null;
  largestRevenueShare: number | null;
  topFiveRevenueShare: number | null;
  // Release 05.12: operating leverage (null where a staffing input is not entered)
  /** Firm-MSO delivery FTEs; release 05.23 reports the pooled delivery center's apart. */
  deliveryFtes: number | null;
  deliveryFtesEnd: number | null;
  /** Release 05.23: the pooled delivery center's FTEs (average and year end); null without pooling. The per-FTE measures use delivery plus pooled. */
  pooledFtes: number | null;
  pooledFtesEnd: number | null;
  onboardingFirmsAverage: number;
  onboardingFirmsPeak: number;
  onboardingPeakMonth: number | null;
  onboardingPeakBySize: Record<FirmSize, number>;
  onboardingFtes: number | null;
  onboardingFtesPeak: number | null;
  centralFtes: number | null;
  totalFtes: number | null;
  revenuePerDeliveryFte: number | null;
  grossPerDeliveryFte: number | null;
  revenuePerFte: number | null;
  grossPerFte: number | null;
  /** Live firms' full-scope contracted fee per delivery FTE at year end: the capacity proxy. */
  feePerDeliveryFte: number | null;
  membersPerCentralFte: number | null;
  centralSupported: number | null;
  centralUtilization: number | null;
  // Phase B gaps
  onboardingFirms: number;
  fullyActiveFirms: number;
  wentLive: number;
  exited: number;
  notRenewed: number;
  acquisitionSpend: number;
  acquisitionPerSigned: number | null;
  launchCost: number;
  launchCostPerLive: number | null;
  delivery: number;
  grossMargin: number | null;
  marginAfterLaunch: number | null;
  cumulativeFreeCashFlow: number;
  cashEnd: number | null;
  lowestCash: number | null;
  monthsBelowZero: number | null;
  monthsBelowMinimum: number | null;
  /** Year-end cash over the year's average monthly operating cash used; null when cash flow was not negative. */
  runwayMonths: number | null;
  // Release 05.15: pipeline and capacity gaps (null where an input is not entered)
  /** Design rate times sign rate, percent; null when either is 0. */
  conversion: number | null;
  qualifiedAvailable: number;
  expectedSignings: number;
  opportunitiesNeeded: number | null;
  /** Signings above the funnel's expected signings (0 when the funnel covers them). */
  funnelShortfall: number;
  opportunitiesToQualify: number | null;
  pipelineAtYearEnd: number | null;
  /** Contracted annual fee of the firms whose opportunities are in progress at year end. */
  pipelineValue: number | null;
  averageSalesCycle: number | null;
  onboardingCapacity: number | null;
  /** Peak onboarding team demand above the FTEs available; null without a limit or a team. */
  onboardingGap: number | null;
  monthsOverOnboardingCapacity: number | null;
  /** Live firms above the firms central capacity supports; null without capacity steps. */
  centralGap: number | null;
  // Release 05.21: commercial capacity (null where an input is not entered)
  /** Qualified opportunities the sales team can work in the year: sellers x opportunities per seller. */
  salesCapacity: number | null;
  /** Required opportunities above the sales capacity (0 when it covers them); null without the funnel or capacity. */
  salesCapacityGap: number | null;
  /** Required opportunities covered by the secured pipeline, applied in year order; null when none is entered or no funnel. */
  securedCovered: number | null;
  /** Required opportunities not yet in hand: required less secured covered; null when none is entered or no funnel. */
  stillToFind: number | null;
};

/** Phase B gaps: plan-wide cash and break-even milestones, and where the capital went. */
/** Revenue-to-capital and earnings-to-capital ratios (release 05.22). Not investment returns or valuation multiples. */
export type CapitalRatios = { crr: number | null; arr: number | null; revenue: number | null; ebitda: number | null };

export type CapitalMilestones = {
  lowestCashMonth: number | null;
  lowestCash: number | null;
  firstBelowZeroMonth: number | null;
  firstBelowMinimumMonth: number | null;
  firstPositiveEbitdaMonth: number | null;
  sustainedEbitdaMonth: number | null;
  sustainedCashFlowMonth: number | null;
  /** The uses of cash up to the deepest cumulative operating cash need, and that need. */
  deployment: { month: number | null; central: number; launch: number; workingCapital: number; contribution: number; capitalConsumed: number; openingCash: number; funding: number; shortfall: number };
};

/** The network's monthly P&L and cash lines the year metrics read beside the cohorts. */
export type NetworkSeries = {
  revenue: readonly number[];
  gross: readonly number[];
  ebitda: readonly number[];
  operatingCashFlow: readonly number[];
  freeCashFlow: readonly number[];
  /** Release 05.12: central cost by month, the Firm-MSOs central capacity supports (null without steps) and the cost per central FTE. */
  central?: readonly number[];
  centralSupported?: readonly (number | null)[];
  centralFteCost?: number;
  /** Phase B gaps: launch cost, cash at month end, funding received, the minimum cash balance, opening cash and annual acquisition spend. */
  launchExpense?: readonly number[];
  cash?: readonly number[];
  financing?: readonly number[];
  minimumLiquidity?: number;
  openingCash?: number;
  acquisitionSpend?: number;
  /** Release 05.15: qualified opportunities a year, the funnel's conversion (0 to 1) and the onboarding FTEs available by plan year (0 no limit). */
  qualified?: number;
  conversion?: number;
  onboardingCapacity?: readonly number[];
  /** Release 05.21: qualified opportunities the sales team can work, by model year; absent when not entered. */
  salesCapacity?: readonly number[];
  /** Release 05.21: qualified opportunities in hand at the start; 0 when none entered. */
  securedPipeline?: number;
};

export type SizeEconomics = MemberEconomics & {
  size: FirmSize;
  signMonth: number;
  goLiveMonth: number;
  /** Contracted annual fee at signing. */
  contractedFee: number;
  /** Payback and positive contribution counted from signing (the signing month is month 1). */
  paybackAge: number | null;
  positiveContributionAge: number | null;
  /** Over the 60 months from signing: revenue, delivery cost, cash collected less delivery cost, and that less the launch cost and working capital. */
  fiveYear: { revenue: number; delivery: number; contribution: number; investment: number; net: number };
  /** Release 05.12: average delivery FTEs, the firm's own FTEs at the same scope, and FTEs avoided, by contract year 1 to 5; null when not entered or not live. */
  ftes: { byContractYear: (number | null)[]; baseline: (number | null)[]; avoided: (number | null)[] };
  /** Phase B gaps: contract years 1 to 5 from go-live; null where the firm is not live. */
  byContractYear: { months: number; contractedFee: number | null; revenue: number | null; delivery: number | null; gross: number | null; margin: number | null }[];
};

/** The one-firm basis: a size's economics without its size, and whether it is the Medium firm or the mix-weighted firm. */
export type FirmEconomics = Omit<SizeEconomics, "size"> & { basis: "medium" | "mix" };

export type MarginByContractYear = {
  /** contract year 1 to 5, each with revenue, delivery cost and margin by plan year and over the five years. */
  rows: { contractYear: number; revenue: number[]; delivery: number[]; margin: (number | null)[]; total: { revenue: number; delivery: number; margin: number | null } }[];
};

export type InvestorMetrics = {
  years: MetricsYear[];
  cagr: { crr: number | null; arr: number | null; revenue: number | null };
  bySize: Partial<Record<FirmSize, SizeEconomics>>;
  /** Owner, 2026-12-16: the one-firm basis, the mix-weighted firm (the Medium firm when the mix is all Medium). */
  oneFirm: FirmEconomics | null;
  marginByContractYear: MarginByContractYear;
  /** CRR, ARR and the two parts of the gap at each month end. */
  months: { month: number; crr: number; arr: number; signedNotLive: number; notYetActivated: number }[];
  capital: CapitalMilestones;
};

const growth = (x: number, prior: number): number | null => (prior > 0 ? (x / prior - 1) * 100 : null);
const ratio = (n: number, d: number): number | null => (d > 0 ? n / d : null);
const marginOf = (revenue: number, delivery: number): number | null => (revenue > 0 ? ((revenue - delivery) / revenue) * 100 : null);
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};

/** Release 05.12: one firm's delivery FTEs by contract year, its own FTEs at the same activated scope, and the difference. */
export function standaloneFtes(s: MemberSeries): SizeEconomics["ftes"] {
  const st = s.staffing;
  const none = (): (number | null)[] => [null, null, null, null, null];
  if (!st || !(st.fteCost > 0)) return { byContractYear: none(), baseline: none(), avoided: none() };
  const byContractYear = none();
  const baseline = none();
  const avoided = none();
  for (let cy = 0; cy < 5; cy++) {
    const idx = s.contractYear.flatMap((y, i) => (y === cy ? [i] : []));
    if (!idx.length) continue;
    const actual = sum(idx.map((i) => (st.personnel[i] * 12) / st.fteCost)) / idx.length;
    const own = sum(idx.map((i) => (st.baselinePersonnel * st.activation[i]) / st.fteCost)) / idx.length;
    byContractYear[cy] = actual;
    baseline[cy] = own;
    avoided[cy] = own - actual;
  }
  return { byContractYear, baseline, avoided };
}

/**
 * The network metrics from the cohorts' series, the network's monthly P&L and
 * cash lines and each size's standalone firm (signed in month 1).
 */
export function investorMetrics(
  cohorts: readonly MemberSeries[],
  network: NetworkSeries,
  standalone: Partial<Record<FirmSize, MemberSeries>>,
  /** The plan's firm mix, for the one-firm basis; absent means Medium. */
  weights?: Partial<Record<FirmSize, number>>,
): InvestorMetrics {
  const { operatingCashFlow, revenue } = network;
  const n = operatingCashFlow.length;
  const bySize: InvestorMetrics["bySize"] = {};
  for (const [size, s] of Object.entries(standalone) as [FirmSize, MemberSeries][]) {
    const e = memberEconomics(s);
    const age = (m: number | null) => (m === null ? null : m - s.signMonth + 1);
    const ftes = standaloneFtes(s);
    const byContractYear = [0, 1, 2, 3, 4].map((cy) => {
      const idx = s.contractYear.flatMap((y, i) => (y === cy ? [i] : []));
      if (!idx.length) return { months: 0, contractedFee: null, revenue: null, delivery: null, gross: null, margin: null };
      const revenue = sum(idx.map((i) => s.revenue[i]));
      const delivery = sum(idx.map((i) => s.delivery[i]));
      return { months: idx.length, contractedFee: s.crr[idx[0]], revenue, delivery, gross: revenue - delivery, margin: marginOf(revenue, delivery) };
    });
    const fiveYear = { revenue: sum(s.revenue), delivery: sum(s.delivery), contribution: sum(e.contribution), investment: e.launchCost + e.workingCapital, net: e.cumulative[e.cumulative.length - 1] ?? 0 };
    bySize[size] = { ...e, size, signMonth: s.signMonth, goLiveMonth: s.goLiveMonth, contractedFee: s.crr[s.signMonth - 1] ?? 0, paybackAge: age(e.paybackMonth), positiveContributionAge: age(e.positiveContributionMonth), fiveYear, ftes, byContractYear };
  }

  // Release 05.12: FTEs by month. Delivery is null in a month when a firm with personnel cost has no cost per FTE entered.
  const fteOf = (c: MemberSeries, i: number): number | null => {
    const st = c.staffing;
    if (!st || !(st.personnel[i] > 0)) return 0;
    return st.fteCost > 0 ? (st.personnel[i] * 12) / st.fteCost : null;
  };
  const deliveryFteMonths = Array.from({ length: n }, (_, i) => {
    let x = 0;
    for (const c of cohorts) {
      const f = fteOf(c, i);
      if (f === null) return null;
      x += f;
    }
    return x;
  });
  // Release 05.23: the pooled delivery center's FTEs by month, null in every month without pooling.
  const pooling = cohorts.some((c) => c.staffing?.pooled !== undefined);
  const pooledFteMonths = Array.from({ length: n }, (_, i) => {
    if (!pooling) return null;
    let x = 0;
    for (const c of cohorts) {
      const st = c.staffing;
      const p = st?.pooled?.[i] ?? 0;
      if (!(p > 0)) continue;
      if (!(st!.fteCost > 0)) return null;
      x += (p * 12) / st!.fteCost;
    }
    return x;
  });
  const onboarding = (c: MemberSeries, i: number) => c.crr[i] > 0 && c.contractYear[i] < 0;
  const teamEntered = cohorts.some((c) => (c.staffing?.onboardingTeam ?? 0) > 0);
  const onboardingFteMonths = Array.from({ length: n }, (_, i) => sum(cohorts.filter((c) => onboarding(c, i)).map((c) => c.staffing?.onboardingTeam ?? 0)));
  const centralFteMonths = Array.from({ length: n }, (_, i) => (network.central && (network.centralFteCost ?? 0) > 0 ? (network.central[i] * 12) / network.centralFteCost! : null));
  const average = (xs: (number | null)[]) => (xs.some((x) => x === null) || !xs.length ? null : sum(xs as number[]) / xs.length);

  const months = Array.from({ length: n }, (_, i) => {
    let crr = 0;
    let arr = 0;
    let liveCrr = 0;
    for (const c of cohorts) {
      crr += c.crr[i];
      arr += c.arr[i];
      if (c.contractYear[i] >= 0) liveCrr += c.crr[i];
    }
    return { month: i + 1, crr, arr, signedNotLive: crr - liveCrr, notYetActivated: liveCrr - arr };
  });

  let cumulative = 0;
  let deepest = 0;
  const consumedBy = operatingCashFlow.map((f) => {
    cumulative += f;
    deepest = Math.max(deepest, -cumulative);
    return deepest;
  });

  // Release 05.22: cumulative external capital raised by month (funding received; opening cash is not raised capital).
  let raisedSoFar = 0;
  const raisedBy = Array.from({ length: n }, (_, i) => (raisedSoFar += network.financing?.[i] ?? 0));
  const ratios = (o: { crr: number; arr: number; revenue: number; ebitda: number }, capital: number): CapitalRatios => ({
    crr: ratio(o.crr, capital),
    arr: ratio(o.arr, capital),
    revenue: ratio(o.revenue, capital),
    ebitda: ratio(o.ebitda, capital),
  });

  const years: MetricsYear[] = [];
  // Release 05.21: the secured pipeline, used against each year's required opportunities in turn.
  let securedLeft = network.securedPipeline ?? 0;
  for (let y = 0; y < Math.floor(n / 12); y++) {
    const end = months[12 * y + 11];
    const prior = y > 0 ? months[12 * y - 1] : { crr: 0, arr: 0 };
    const inYear = (m: number) => m > 12 * y && m <= 12 * y + 12;
    const signedNow = cohorts.filter((c) => inYear(c.signMonth));
    const newCrr = sum(signedNow.map((c) => c.crr[c.signMonth - 1]));
    const memberInvestment = sum(signedNow.map((c) => bySize[c.size]?.tmi ?? 0));
    const rev = sum(revenue.slice(12 * y, 12 * y + 12));
    const priorRev = y > 0 ? sum(revenue.slice(12 * y - 12, 12 * y)) : 0;
    const ocf = sum(operatingCashFlow.slice(12 * y, 12 * y + 12));
    const burn = Math.max(0, -ocf);
    const netNewArr = end.arr - prior.arr;
    const capitalConsumed = consumedBy[12 * y + 11];
    const inYearSum = (xs: readonly number[], at = y) => sum(xs.slice(12 * at, 12 * at + 12));
    const grossProfit = inYearSum(network.gross);
    const ebitda = inYearSum(network.ebitda);
    const freeCashFlow = inYearSum(network.freeCashFlow);
    const revenueGrowth = y > 0 ? growth(rev, priorRev) : null;
    const fcfMargin = rev > 0 ? (freeCashFlow / rev) * 100 : null;
    const deltaRev = rev - priorRev;
    const incremental = (xs: readonly number[]) => (y > 0 && deltaRev > 0 ? ((inYearSum(xs) - inYearSum(xs, y - 1)) / deltaRev) * 100 : null);
    // ACV: each firm's CRR at year end, signed and not exited; ARR over the live firms.
    const at = 12 * y + 11;
    const signedFees = cohorts.filter((c) => c.crr[at] > 0);
    const liveFirms = cohorts.filter((c) => c.contractYear[at] >= 0).length;
    const acvBySize = {} as MetricsYear["acvBySize"];
    for (const size of ["small", "medium", "large"] as FirmSize[]) {
      const of = signedFees.filter((c) => c.size === size);
      acvBySize[size] = { firms: of.length, average: of.length ? sum(of.map((c) => c.crr[at])) / of.length : null };
    }
    const fees = signedFees.map((c) => c.crr[at]);

    // Contract durability (05.11).
    const d = (c: MemberSeries) => c.durability;
    const fixed = signedFees.filter((c) => (d(c)?.term ?? 0) > 0);
    const crrFixedTerm = sum(fixed.map((c) => c.crr[at]));
    const remainingCommitment = sum(fixed.map((c) => d(c)!.remaining[at]));
    const securedOnTermination = sum(signedFees.map((c) => d(c)?.secured[at] ?? 0));
    const terminationExposure = sum(fixed.map((c) => Math.max(0, d(c)!.remaining[at] - d(c)!.secured[at])));
    const opening = y > 0 ? cohorts.filter((c) => c.contractYear[12 * y - 1] >= 0) : [];
    let openingArr = 0, expansionPrice = 0, expansionScope = 0, contraction = 0, churnExit = 0, churnNonRenewal = 0, retainedFirms = 0;
    for (const c of opening) {
      const p = 12 * y - 1;
      const arr0 = c.arr[p];
      openingArr += arr0;
      if (c.contractYear[at] < 0) {
        if (d(c)?.stopReason === "nonRenewal") churnNonRenewal += arr0;
        else churnExit += arr0;
        continue;
      }
      retainedFirms += 1;
      // Price: the change in the full-scope contracted fee at the opening share; scope: the rest of the change.
      // Release 05.23: with the member's growth, only the escalation over the contract years passed is price.
      const price =
        c.escalation !== undefined
          ? arr0 * ((1 + c.escalation / 100) ** Math.max(0, c.contractYear[at] - c.contractYear[p]) - 1)
          : c.crr[p] > 0 ? (c.crr[at] - c.crr[p]) * (arr0 / c.crr[p]) : 0;
      const scope = c.arr[at] - arr0 - price;
      for (const [x, into] of [[price, "price"], [scope, "scope"]] as const) {
        if (x >= 0) {
          if (into === "price") expansionPrice += x;
          else expansionScope += x;
        } else contraction -= x;
      }
    }
    const churn = churnExit + churnNonRenewal;
    const termEnds = cohorts.flatMap((c) => (d(c)?.termEnds ?? []).filter((e) => inYear(e.month)));
    const renewed = termEnds.filter((e) => e.renewed).length;
    const arrs = cohorts.map((c) => c.arr[at]).filter((x) => x > 0).sort((p, q) => q - p);
    const revs = cohorts.map((c) => sum(c.revenue.slice(12 * y, 12 * y + 12))).filter((x) => x > 0).sort((p, q) => q - p);
    const share = (xs: number[], k: number) => (xs.length ? (sum(xs.slice(0, k)) / sum(xs)) * 100 : null);
    const weighted = (f: (c: MemberSeries) => number) => (crrFixedTerm > 0 ? sum(fixed.map((c) => c.crr[at] * f(c))) / crrFixedTerm : null);

    // Operating leverage (05.12).
    const span = Array.from({ length: 12 }, (_, k) => 12 * y + k);
    const onboardCounts = span.map((i) => cohorts.filter((c) => onboarding(c, i)).length);
    const peakCount = Math.max(0, ...onboardCounts);
    const onboardingPeakBySize = {} as Record<FirmSize, number>;
    for (const size of ["small", "medium", "large"] as FirmSize[]) onboardingPeakBySize[size] = Math.max(0, ...span.map((i) => cohorts.filter((c) => c.size === size && onboarding(c, i)).length));
    const deliveryFtes = average(span.map((i) => deliveryFteMonths[i]));
    const onboardingFtes = teamEntered ? average(span.map((i) => onboardingFteMonths[i])) : null;
    const centralFtes = average(span.map((i) => centralFteMonths[i]));
    const pooledFtes = pooling ? average(span.map((i) => pooledFteMonths[i])) : null;
    // Release 05.23: delivery FTEs for the per-FTE measures, the Firm-MSOs' and the pooled center's; the Firm-MSOs' alone without pooling.
    const servingFtes = deliveryFtes !== null && pooling ? (pooledFtes === null ? null : deliveryFtes + pooledFtes) : deliveryFtes;
    const totalFtes = servingFtes !== null && centralFtes !== null ? servingFtes + (onboardingFtes ?? 0) + centralFtes : null;
    const per = (x: number, d: number | null) => (d !== null && d > 0 ? x / d : null);
    const deliveryFtesEnd = deliveryFteMonths[at];
    const pooledFtesEnd = pooling ? pooledFteMonths[at] : null;
    const servingFtesEnd = deliveryFtesEnd !== null && pooling ? (pooledFtesEnd === null ? null : deliveryFtesEnd + pooledFtesEnd) : deliveryFtesEnd;
    const centralFtesEnd = centralFteMonths[at];
    const supported = network.centralSupported?.[at] ?? null;

    // Phase B gaps.
    const stoppedIn = (r: "exit" | "nonRenewal") => cohorts.filter((c) => c.durability?.stopReason === r && c.durability.stopMonth !== null && inYear(c.durability.stopMonth)).length;
    const wentLive = cohorts.filter((c) => inYear(c.goLiveMonth)).length;
    const launchCost = network.launchExpense ? inYearSum(network.launchExpense) : sum(cohorts.map((c) => inYearSum(c.launchCost)));
    const acquisitionSpend = network.acquisitionSpend ?? 0;
    const delivery = sum(cohorts.map((c) => inYearSum(c.delivery)));
    const cashYear = network.cash ? network.cash.slice(12 * y, 12 * y + 12) : null;

    // Pipeline and capacity gaps (05.15).
    const conv = network.conversion ?? 0;
    const cycleEntered = cohorts.some((c) => (c.salesCycle ?? 0) > 0);
    const qualifyMonth = (c: MemberSeries) => c.signMonth - (c.salesCycle ?? 0);
    const yearEndMonth = at + 1;
    const inPipeline = cohorts.filter((c) => qualifyMonth(c) <= yearEndMonth && yearEndMonth < c.signMonth);
    const qualified = network.qualified ?? 0;
    const expectedSignings = qualified * conv;
    const cap = network.onboardingCapacity?.[y] ?? 0;
    const capacityApplies = cap > 0 && teamEntered;
    const minimum = network.minimumLiquidity ?? 0;
    const needed = conv > 0 ? signedNow.length / conv : null;
    const salesCap = network.salesCapacity ? network.salesCapacity[y] ?? 0 : null;
    const securedEntered = (network.securedPipeline ?? 0) > 0;
    const covered = securedEntered && needed !== null ? Math.min(securedLeft, needed) : null;
    if (covered !== null) securedLeft -= covered;
    years.push({
      year: y + 1,
      crr: end.crr,
      arr: end.arr,
      signedNotLive: end.signedNotLive,
      notYetActivated: end.notYetActivated,
      revenue: rev,
      crrGrowth: y > 0 ? growth(end.crr, prior.crr) : null,
      arrGrowth: y > 0 ? growth(end.arr, prior.arr) : null,
      revenueGrowth,
      signed: signedNow.length,
      newCrr,
      netNewCrr: end.crr - prior.crr,
      netNewArr,
      burn,
      burnMultiple: burn > 0 && netNewArr > 0 ? burn / netNewArr : null,
      capitalConsumed,
      crrPerCapital: ratio(end.crr, capitalConsumed),
      arrPerCapital: ratio(end.arr, capitalConsumed),
      externalCapitalRaised: raisedBy[12 * y + 11] ?? 0,
      investmentProductivity: ratios({ crr: end.crr, arr: end.arr, revenue: rev, ebitda }, raisedBy[12 * y + 11] ?? 0),
      operatingEfficiency: ratios({ crr: end.crr, arr: end.arr, revenue: rev, ebitda }, capitalConsumed),
      capitalUtilization: ratio(capitalConsumed, raisedBy[12 * y + 11] ?? 0),
      memberInvestment,
      tmiPerNewCrr: ratio(memberInvestment, newCrr),
      grossProfit,
      ebitda,
      freeCashFlow,
      fcfMargin,
      ruleOf40: revenueGrowth !== null && fcfMargin !== null ? revenueGrowth + fcfMargin : null,
      incrementalGrossMargin: incremental(network.gross),
      incrementalEbitdaMargin: incremental(network.ebitda),
      signedFirms: signedFees.length,
      liveFirms,
      acvSigned: signedFees.length ? end.crr / signedFees.length : null,
      acvLive: liveFirms ? end.arr / liveFirms : null,
      acvLowest: fees.length ? Math.min(...fees) : null,
      acvMedian: median(fees),
      acvHighest: fees.length ? Math.max(...fees) : null,
      acvBySize,
      tcvSigned: sum(signedNow.map((c) => d(c)?.tcv ?? 0)),
      crrFixedTerm,
      crrNoTerm: end.crr - crrFixedTerm,
      remainingCommitment,
      weightedRemainingTerm: weighted((c) => d(c)!.remainingMonths[at]),
      weightedOriginalTerm: weighted((c) => d(c)!.term),
      securedOnTermination,
      terminationExposure,
      openingArr,
      expansionPrice,
      expansionScope,
      contraction,
      churnExit,
      churnNonRenewal,
      closingArrRetained: openingArr + expansionPrice + expansionScope - contraction - churn,
      grr: openingArr > 0 ? Math.min(100, Math.max(0, ((openingArr - churn - contraction) / openingArr) * 100)) : null,
      nrr: openingArr > 0 ? ((openingArr - churn - contraction + expansionPrice + expansionScope) / openingArr) * 100 : null,
      openingFirms: opening.length,
      retainedFirms,
      firmRetention: opening.length ? (retainedFirms / opening.length) * 100 : null,
      renewalsDue: termEnds.length,
      renewed,
      renewalRate: termEnds.length ? (renewed / termEnds.length) * 100 : null,
      largestArrShare: share(arrs, 1),
      topFiveArrShare: share(arrs, 5),
      largestRevenueShare: share(revs, 1),
      topFiveRevenueShare: share(revs, 5),
      deliveryFtes,
      deliveryFtesEnd,
      pooledFtes,
      pooledFtesEnd,
      onboardingFirmsAverage: sum(onboardCounts) / 12,
      onboardingFirmsPeak: peakCount,
      onboardingPeakMonth: peakCount > 0 ? span[onboardCounts.indexOf(peakCount)] + 1 : null,
      onboardingPeakBySize,
      onboardingFtes,
      onboardingFtesPeak: teamEntered ? Math.max(0, ...span.map((i) => onboardingFteMonths[i])) : null,
      centralFtes,
      totalFtes,
      revenuePerDeliveryFte: per(rev, servingFtes),
      grossPerDeliveryFte: per(grossProfit, servingFtes),
      revenuePerFte: per(rev, totalFtes),
      grossPerFte: per(grossProfit, totalFtes),
      feePerDeliveryFte: per(sum(cohorts.filter((c) => c.contractYear[at] >= 0).map((c) => c.crr[at])), servingFtesEnd),
      membersPerCentralFte: per(liveFirms, centralFtesEnd),
      centralSupported: supported,
      centralUtilization: supported !== null && supported > 0 ? (liveFirms / supported) * 100 : null,
      onboardingFirms: cohorts.filter((c) => onboarding(c, at)).length,
      fullyActiveFirms: cohorts.filter((c) => c.contractYear[at] >= 0 && (c.staffing ? c.staffing.activation[at] >= 1 - 1e-9 : c.arr[at] >= c.crr[at] - 1e-9)).length,
      wentLive,
      exited: stoppedIn("exit"),
      notRenewed: stoppedIn("nonRenewal"),
      acquisitionSpend,
      acquisitionPerSigned: signedNow.length ? acquisitionSpend / signedNow.length : null,
      launchCost,
      launchCostPerLive: wentLive ? launchCost / wentLive : null,
      delivery,
      grossMargin: marginOf(rev, delivery),
      marginAfterLaunch: rev > 0 ? ((rev - delivery - launchCost) / rev) * 100 : null,
      cumulativeFreeCashFlow: sum(network.freeCashFlow.slice(0, 12 * y + 12)),
      cashEnd: cashYear ? cashYear[11] : null,
      lowestCash: cashYear ? Math.min(...cashYear) : null,
      monthsBelowZero: cashYear ? cashYear.filter((c) => c < 0).length : null,
      monthsBelowMinimum: cashYear ? cashYear.filter((c) => c < minimum).length : null,
      runwayMonths: cashYear && ocf < 0 ? Math.max(0, cashYear[11]) / (-ocf / 12) : null,
      conversion: conv > 0 ? conv * 100 : null,
      qualifiedAvailable: qualified,
      expectedSignings,
      opportunitiesNeeded: conv > 0 ? signedNow.length / conv : null,
      funnelShortfall: Math.max(0, signedNow.length - expectedSignings),
      opportunitiesToQualify: cycleEntered && conv > 0 ? cohorts.filter((c) => inYear(qualifyMonth(c))).length / conv : null,
      pipelineAtYearEnd: cycleEntered && conv > 0 ? inPipeline.length / conv : null,
      pipelineValue: cycleEntered ? sum(inPipeline.map((c) => c.crr[c.signMonth - 1] ?? 0)) : null,
      averageSalesCycle: cycleEntered && signedNow.length ? sum(signedNow.map((c) => c.salesCycle ?? 0)) / signedNow.length : null,
      // Shown only with a team per firm, as the workbook greys the limit without one.
      onboardingCapacity: capacityApplies ? cap : null,
      onboardingGap: capacityApplies ? Math.max(0, Math.max(0, ...span.map((i) => onboardingFteMonths[i])) - cap) : null,
      monthsOverOnboardingCapacity: capacityApplies ? span.filter((i) => onboardingFteMonths[i] > cap + 1e-9).length : null,
      centralGap: supported !== null ? Math.max(0, liveFirms - supported) : null,
      salesCapacity: salesCap,
      salesCapacityGap: salesCap !== null && needed !== null ? Math.max(0, needed - salesCap) : null,
      securedCovered: covered,
      stillToFind: covered !== null && needed !== null ? needed - covered : null,
    });
  }
  const cagr = (f: (y: MetricsYear) => number) => {
    const first = f(years[0]);
    const last = f(years[years.length - 1]);
    return years.length > 1 && first > 0 && last > 0 ? ((last / first) ** (1 / (years.length - 1)) - 1) * 100 : null;
  };

  const rows = [0, 1, 2, 3, 4].map((cy) => {
    const r = new Array<number>(5).fill(0);
    const d = new Array<number>(5).fill(0);
    for (const c of cohorts)
      for (let i = 0; i < n; i++)
        if (c.contractYear[i] === cy) {
          r[Math.floor(i / 12)] += c.revenue[i];
          d[Math.floor(i / 12)] += c.delivery[i];
        }
    return { contractYear: cy + 1, revenue: r, delivery: d, margin: r.map((x, i) => marginOf(x, d[i])), total: { revenue: sum(r), delivery: sum(d), margin: marginOf(sum(r), sum(d)) } };
  });

  // Phase B gaps: plan-wide milestones and deployment up to the deepest cumulative operating cash need.
  const firstMonth = (xs: readonly number[] | undefined, f: (x: number) => boolean) => {
    if (!xs) return null;
    const i = xs.findIndex(f);
    return i < 0 ? null : i + 1;
  };
  const sustained = (xs: readonly number[]) => {
    let from: number | null = null;
    for (let i = xs.length - 1; i >= 0; i--) {
      if (xs[i] < 0) break;
      from = i + 1;
    }
    return xs.some((x) => x > 0) ? from : null;
  };
  let lowestCashMonth: number | null = null;
  for (let i = 0; i < (network.cash?.length ?? 0); i++) if (lowestCashMonth === null || network.cash![i] < network.cash![lowestCashMonth - 1]) lowestCashMonth = i + 1;
  const deepestNeed = consumedBy[n - 1] ?? 0;
  const deepMonth = deepestNeed > 0 ? consumedBy.indexOf(deepestNeed) + 1 : null;
  const upTo = (xs: readonly number[]) => (deepMonth === null ? 0 : sum(xs.slice(0, deepMonth)));
  const funding = network.financing ? sum(network.financing) : 0;
  const openingCash = network.openingCash ?? 0;
  const capital: CapitalMilestones = {
    lowestCashMonth,
    lowestCash: lowestCashMonth === null ? null : network.cash![lowestCashMonth - 1],
    firstBelowZeroMonth: firstMonth(network.cash, (c) => c < 0),
    firstBelowMinimumMonth: firstMonth(network.cash, (c) => c < (network.minimumLiquidity ?? 0)),
    firstPositiveEbitdaMonth: firstMonth(network.ebitda, (x) => x > 0),
    sustainedEbitdaMonth: sustained(network.ebitda),
    sustainedCashFlowMonth: sustained(operatingCashFlow),
    deployment: {
      month: deepMonth,
      central: network.central ? upTo(network.central) : 0,
      launch: sum(cohorts.map((c) => upTo(c.launchCost))),
      workingCapital: sum(cohorts.map((c) => upTo(c.workingCapital))),
      contribution: sum(cohorts.map((c) => upTo(c.collected) - upTo(c.delivery))),
      capitalConsumed: deepestNeed,
      openingCash,
      funding,
      shortfall: Math.max(0, -Math.min(0, ...(network.cash ?? [0]))),
    },
  };

  return { years, cagr: { crr: cagr((y) => y.crr), arr: cagr((y) => y.arr), revenue: cagr((y) => y.revenue) }, bySize, oneFirm: oneFirmEconomics(standalone, bySize, weights), marginByContractYear: { rows }, months, capital };
}

/**
 * Owner, 2026-12-16: the one-firm basis every report reads is the mix-weighted firm. Each size's standalone firm (all
 * signed in month 1) is blended by the plan's mix: the money series are blended month by month and the investment,
 * peak and recovery are then read from the blended cash, so they describe the weighted firm, not an average of ages.
 * With only Medium in the mix it is the Medium firm.
 */
function oneFirmEconomics(
  standalone: Partial<Record<FirmSize, MemberSeries>>,
  bySize: InvestorMetrics["bySize"],
  weights: Partial<Record<FirmSize, number>> | undefined,
): FirmEconomics | null {
  const sizes = (Object.keys(bySize) as FirmSize[]).filter((s) => standalone[s] && (weights ? (weights[s] ?? 0) > 0 : s === "medium"));
  if (!sizes.length) return bySize.medium ? { ...bySize.medium, basis: "medium" } : null;
  const basis: FirmEconomics["basis"] = sizes.length === 1 && sizes[0] === "medium" ? "medium" : "mix";
  if (sizes.length === 1) return { ...bySize[sizes[0]]!, basis };
  const total = sum(sizes.map((s) => weights![s]!));
  const wt = sizes.map((s) => weights![s]! / total);
  const lin = (f: (s: FirmSize) => number) => sum(sizes.map((s, j) => wt[j] * f(s)));
  const first = standalone[sizes[0]]!;
  const n = first.revenue.length;
  const blendArr = (f: (x: MemberSeries) => readonly number[]) => Array.from({ length: n }, (_, i) => sum(sizes.map((s, j) => wt[j] * (f(standalone[s]!)[i] ?? 0))));
  const series = { ...first, revenue: blendArr((x) => x.revenue), delivery: blendArr((x) => x.delivery), collected: blendArr((x) => x.collected), launchCost: blendArr((x) => x.launchCost), workingCapital: blendArr((x) => x.workingCapital) };
  const e = memberEconomics(series);
  const age = (m: number | null) => (m === null ? null : m - first.signMonth + 1);
  const blendNullable = (f: (x: SizeEconomics) => readonly (number | null)[]) =>
    [0, 1, 2, 3, 4].map((i) => {
      const xs = sizes.map((s) => f(bySize[s]!)[i]);
      return xs.every((x): x is number => x !== null) ? sum(xs.map((x, j) => wt[j] * x)) : null;
    });
  const ftes = { byContractYear: blendNullable((x) => x.ftes.byContractYear), baseline: blendNullable((x) => x.ftes.baseline), avoided: blendNullable((x) => x.ftes.avoided) };
  const byContractYear = [0, 1, 2, 3, 4].map((cy) => {
    const rows = sizes.map((s) => bySize[s]!.byContractYear[cy]);
    if (rows.some((r) => r.revenue === null || r.delivery === null)) return { months: 0, contractedFee: null, revenue: null, delivery: null, gross: null, margin: null };
    const revenue = sum(rows.map((r, j) => wt[j] * r.revenue!));
    const delivery = sum(rows.map((r, j) => wt[j] * r.delivery!));
    return { months: Math.round(sum(rows.map((r, j) => wt[j] * r.months))), contractedFee: sum(rows.map((r, j) => wt[j] * (r.contractedFee ?? 0))), revenue, delivery, gross: revenue - delivery, margin: marginOf(revenue, delivery) };
  });
  const fiveYear = { revenue: sum(series.revenue), delivery: sum(series.delivery), contribution: sum(e.contribution), investment: e.launchCost + e.workingCapital, net: e.cumulative[e.cumulative.length - 1] ?? 0 };
  return {
    ...e,
    basis,
    signMonth: first.signMonth,
    goLiveMonth: Math.round(lin((s) => bySize[s]!.goLiveMonth)),
    contractedFee: lin((s) => bySize[s]!.contractedFee),
    paybackAge: age(e.paybackMonth),
    positiveContributionAge: age(e.positiveContributionMonth),
    fiveYear,
    ftes,
    byContractYear,
  };
}
