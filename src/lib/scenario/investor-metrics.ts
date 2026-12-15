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
 * - Capital productivity divides by capital consumed to date (the deepest
 *   cumulative operating cash need so far), not by funds raised, because the
 *   raise is an input or is sized to the need.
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
  /** The deepest cumulative operating cash need up to year end. */
  capitalConsumed: number;
  crrPerCapital: number | null;
  arrPerCapital: number | null;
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
};

/** The network's monthly P&L and cash lines the year metrics read beside the cohorts. */
export type NetworkSeries = {
  revenue: readonly number[];
  gross: readonly number[];
  ebitda: readonly number[];
  operatingCashFlow: readonly number[];
  freeCashFlow: readonly number[];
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
};

export type MarginByContractYear = {
  /** contract year 1 to 5, each with revenue, delivery cost and margin by plan year and over the five years. */
  rows: { contractYear: number; revenue: number[]; delivery: number[]; margin: (number | null)[]; total: { revenue: number; delivery: number; margin: number | null } }[];
};

export type InvestorMetrics = {
  years: MetricsYear[];
  cagr: { crr: number | null; arr: number | null; revenue: number | null };
  bySize: Partial<Record<FirmSize, SizeEconomics>>;
  marginByContractYear: MarginByContractYear;
  /** CRR, ARR and the two parts of the gap at each month end. */
  months: { month: number; crr: number; arr: number; signedNotLive: number; notYetActivated: number }[];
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

/**
 * The network metrics from the cohorts' series, the network's monthly P&L and
 * cash lines and each size's standalone firm (signed in month 1).
 */
export function investorMetrics(cohorts: readonly MemberSeries[], network: NetworkSeries, standalone: Partial<Record<FirmSize, MemberSeries>>): InvestorMetrics {
  const { operatingCashFlow, revenue } = network;
  const n = operatingCashFlow.length;
  const bySize: InvestorMetrics["bySize"] = {};
  for (const [size, s] of Object.entries(standalone) as [FirmSize, MemberSeries][]) {
    const e = memberEconomics(s);
    const age = (m: number | null) => (m === null ? null : m - s.signMonth + 1);
    const fiveYear = { revenue: sum(s.revenue), delivery: sum(s.delivery), contribution: sum(e.contribution), investment: e.launchCost + e.workingCapital, net: e.cumulative[e.cumulative.length - 1] ?? 0 };
    bySize[size] = { ...e, size, signMonth: s.signMonth, goLiveMonth: s.goLiveMonth, contractedFee: s.crr[s.signMonth - 1] ?? 0, paybackAge: age(e.paybackMonth), positiveContributionAge: age(e.positiveContributionMonth), fiveYear };
  }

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

  const years: MetricsYear[] = [];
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
      const price = c.crr[p] > 0 ? (c.crr[at] - c.crr[p]) * (arr0 / c.crr[p]) : 0;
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

  return { years, cagr: { crr: cagr((y) => y.crr), arr: cagr((y) => y.arr), revenue: cagr((y) => y.revenue) }, bySize, marginByContractYear: { rows }, months };
}
