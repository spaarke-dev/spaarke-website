/**
 * The cohort kernel with providers (task 074, contract C5).
 *
 * One loop for every engine: investor-v4 and the BP-01 plan engine pass the
 * legacy providers and get v4's arithmetic exactly; investor-v5 passes the fee
 * and cost providers built from its terms. The kernel owns the schedule
 * (launch, ramp, stop month) and collections at each cohort's lag; the
 * providers own price and cost. Pure; no figures.
 */
import type { CohortMonthContext, CostMonth, CostProvider, FeeMonth, FeeProvider } from "./types";

export type ProviderCohort = {
  cohort: number;
  launchMonth: number;
  /** Last live month, inclusive; null runs to the horizon. */
  stopMonth: number | null;
  activationRamp: number;
  collectionLag: number;
  fee: FeeProvider;
  cost: CostProvider;
};

export type CohortDetail = { cohort: number; ctx: CohortMonthContext; fees: FeeMonth; costs: CostMonth };

export type KernelMonth = {
  month: number;
  launches: number;
  live: number;
  fullScope: number;
  /** Earned external revenue. */
  revenue: number;
  delivery: number;
  /** Earned revenue collected this month, each cohort after its own lag (same-month billing). */
  collected: number;
  /** Annualized fees at the activated share of scope. */
  exitFees: number;
  /** Annualized contracted fees at full scope for live cohorts. */
  contractedFees: number;
  fees: FeeMonth;
  costs: CostMonth;
  /** Per-cohort detail for billing (task 075); present when asked for. */
  detail?: CohortDetail[];
};

export const HORIZON = 60;

const zeroFees = (): FeeMonth => ({ base: 0, options: 0, overage: 0, dedicated: 0, reimbursables: 0, credits: 0, total: 0, contractedAnnual: 0 });
const zeroCosts = (): CostMonth => ({ personnel: 0, technology: 0, other: 0, dedicated: 0, assurance: 0, total: 0 });

function addFees(into: FeeMonth, m: FeeMonth): void {
  into.base += m.base;
  into.options += m.options;
  into.overage += m.overage;
  into.dedicated += m.dedicated;
  into.reimbursables += m.reimbursables;
  into.credits += m.credits;
  into.total += m.total;
  into.contractedAnnual += m.contractedAnnual;
}

function addCosts(into: CostMonth, m: CostMonth): void {
  into.personnel += m.personnel;
  into.technology += m.technology;
  into.other += m.other;
  into.dedicated += m.dedicated;
  into.assurance += m.assurance;
  // Release 05.23: the pooled delivery cost, carried only when a cohort pools.
  if (m.pooled !== undefined) into.pooled = (into.pooled ?? 0) + m.pooled;
  into.total += m.total;
}

/**
 * Runs the cohorts over the horizon. Activation rises linearly over each
 * cohort's ramp from its launch month; a cohort is live from its launch month
 * through its stop month.
 */
export function providerKernel(list: readonly ProviderCohort[], options: { detail?: boolean } = {}): KernelMonth[] {
  const rows: KernelMonth[] = [];
  const revenueBy: number[][] = [];
  for (let month = 1; month <= HORIZON; month++) {
    const live = list.filter((c) => c.launchMonth <= month && (c.stopMonth === null || month <= c.stopMonth));
    const added = list.filter((c) => c.launchMonth === month).length;
    let revenue = 0;
    let delivery = 0;
    let exitFees = 0;
    let contractedFees = 0;
    let fullScope = 0;
    const fees = zeroFees();
    const costs = zeroCosts();
    const byCohort: number[] = [];
    const detail: CohortDetail[] = [];
    for (const c of live) {
      const monthsLive = month - c.launchMonth;
      const activation = Math.min(1, (monthsLive + 1) / c.activationRamp);
      if (activation >= 1) fullScope++;
      const ctx: CohortMonthContext = { month, launchMonth: c.launchMonth, monthsLive, contractYear: Math.floor(monthsLive / 12), activation };
      const f = c.fee(ctx);
      const k = c.cost(ctx);
      contractedFees += f.contractedAnnual;
      revenue += f.total;
      byCohort[c.cohort] = f.total;
      exitFees += f.contractedAnnual * activation;
      delivery += k.total;
      addFees(fees, f);
      addCosts(costs, k);
      if (options.detail) detail.push({ cohort: c.cohort, ctx, fees: f, costs: k });
    }
    revenueBy.push(byCohort);
    let collected = 0;
    for (const c of list) {
      const from = month - c.collectionLag;
      if (from >= 1) collected += revenueBy[from - 1][c.cohort] ?? 0;
    }
    rows.push({
      month,
      launches: added,
      live: live.length,
      fullScope,
      revenue,
      delivery,
      collected,
      exitFees,
      contractedFees,
      fees,
      costs,
      ...(options.detail ? { detail } : {}),
    });
  }
  return rows;
}
