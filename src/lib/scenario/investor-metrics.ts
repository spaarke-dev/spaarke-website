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

/**
 * The network metrics from the cohorts' series, the network's operating cash
 * flow by month and each size's standalone firm (signed in month 1).
 */
export function investorMetrics(cohorts: readonly MemberSeries[], operatingCashFlow: readonly number[], revenue: readonly number[], standalone: Partial<Record<FirmSize, MemberSeries>>): InvestorMetrics {
  const n = operatingCashFlow.length;
  const bySize: InvestorMetrics["bySize"] = {};
  for (const [size, s] of Object.entries(standalone) as [FirmSize, MemberSeries][]) {
    const e = memberEconomics(s);
    const age = (m: number | null) => (m === null ? null : m - s.signMonth + 1);
    bySize[size] = { ...e, size, signMonth: s.signMonth, goLiveMonth: s.goLiveMonth, contractedFee: s.crr[s.signMonth - 1] ?? 0, paybackAge: age(e.paybackMonth), positiveContributionAge: age(e.positiveContributionMonth) };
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
    years.push({
      year: y + 1,
      crr: end.crr,
      arr: end.arr,
      signedNotLive: end.signedNotLive,
      notYetActivated: end.notYetActivated,
      revenue: rev,
      crrGrowth: y > 0 ? growth(end.crr, prior.crr) : null,
      arrGrowth: y > 0 ? growth(end.arr, prior.arr) : null,
      revenueGrowth: y > 0 ? growth(rev, priorRev) : null,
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
