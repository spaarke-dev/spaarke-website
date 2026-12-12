/**
 * The productivity ledger (BP-02 FR-80, task 091; contract section 4).
 *
 * Per service and period: baseline human hours for the accepted workload,
 * actual human hours including review, rework and exception support, and the
 * hours released between them. Released hours are allocated once, across
 * redeployment, monetized additional work, avoided future hiring, actual
 * retirement and what is left unallocated; the total never exceeds what was
 * released.
 *
 * Cash savings come only from external spend actually removed against the
 * approved counterfactual, net of the incremental cost, never from released
 * hours times a salary. Avoided hiring lowers a forecast increment, never
 * current spend. The human equivalent and the modeled cost reduction are
 * analysis, shown apart from cash. Pure; no figures.
 */

export type Basis = "projected" | "realized";

/** One kind of work in a period. Minutes are per item. */
export type WorkloadLine = {
  id: string;
  /** Accepted items in the period. */
  volume: number;
  /** Human minutes per item before the change. */
  baselineMinutes: number;
  /** Human minutes per item now, including review. */
  actualMinutes: number;
  /** Rework and exception support, human minutes per item. */
  reworkMinutes?: number;
  exceptionMinutes?: number;
};

export type Hours = { baseline: number; actual: number; released: number };

export type Allocation = {
  redeployed: number;
  monetized: number;
  avoidedHiring: number;
  retired: number;
};

export type Allocated = Allocation & { released: number; unallocated: number };

export class LedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerError";
  }
}

const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const nonNegative = (x: unknown, what: string) => {
  if (!finite(x) || x < 0) throw new LedgerError(`Invalid ${what}`);
};

/** Baseline and actual human hours for the accepted workload; released = max(0, baseline - actual). */
export function ledgerHours(lines: readonly WorkloadLine[]): Hours {
  let baseline = 0;
  let actual = 0;
  for (const l of lines) {
    for (const k of ["volume", "baselineMinutes", "actualMinutes", "reworkMinutes", "exceptionMinutes"] as const) {
      if (l[k] !== undefined) nonNegative(l[k], `${k}: ${l.id}`);
    }
    baseline += (l.volume * l.baselineMinutes) / 60;
    actual += (l.volume * (l.actualMinutes + (l.reworkMinutes ?? 0) + (l.exceptionMinutes ?? 0))) / 60;
  }
  return { baseline, actual, released: Math.max(0, baseline - actual) };
}

/**
 * Allocates released hours once. Refuses any allocation whose total exceeds
 * the released hours, naming the bucket that overflows (in the order
 * redeployed, monetized, avoided hiring, retired), never a figure.
 */
export function allocate(released: number, a: Partial<Allocation>): Allocated {
  nonNegative(released, "released hours");
  const order: (keyof Allocation)[] = ["redeployed", "monetized", "avoidedHiring", "retired"];
  const out: Allocation = { redeployed: 0, monetized: 0, avoidedHiring: 0, retired: 0 };
  let used = 0;
  for (const k of order) {
    const v = a[k] ?? 0;
    nonNegative(v, `${k} hours`);
    if (used + v > released + 1e-9) throw new LedgerError(`The ${k} hours exceed the hours still available; released hours are allocated once.`);
    out[k] = v;
    used += v;
  }
  return { ...out, released, unallocated: released - used };
}

/** Hours still free to allocate after an allocation. */
export const available = (x: Allocated) => x.unallocated;

/**
 * Comparable human equivalent: released hours over the productive hours of
 * one person in the same period. Analysis, not a replacement claim.
 */
export function humanEquivalent(releasedHours: number, annualProductiveHours: number, periodMonths = 12): number {
  nonNegative(releasedHours, "released hours");
  if (!finite(annualProductiveHours) || annualProductiveHours <= 0) throw new LedgerError("Invalid productive hours");
  if (!finite(periodMonths) || periodMonths <= 0) throw new LedgerError("Invalid period");
  return releasedHours / ((annualProductiveHours * periodMonths) / 12);
}

/**
 * The modeled cost of a service after the change: residual human cost plus
 * AI cost, and the reduction against the baseline. Modeled, never cash.
 */
export function modeledCost(baselineCost: number, residualHuman: number, ai: number): { allocated: number; reductionPercent: number | null; cash: false } {
  for (const [v, w] of [
    [baselineCost, "baseline cost"],
    [residualHuman, "residual human cost"],
    [ai, "AI cost"],
  ] as const)
    nonNegative(v, w);
  const allocated = residualHuman + ai;
  return { allocated, reductionPercent: baselineCost > 0 ? ((baselineCost - allocated) / baselineCost) * 100 : null, cash: false };
}

export type CashInputs = {
  /** External spend actually removed against the approved comparable counterfactual, in the period. */
  removedSpend: number;
  /** Incremental recurring cost of the change in the period (AI, supervision, support). */
  incrementalRecurring: number;
  /** One-time cost in the period (training, transition, severance). */
  oneTime: number;
  /** A planned hire the change makes unnecessary: lowers the forecast increment only. */
  avoidedHiring: number;
  basis: Basis;
};

export type CashSavings = {
  /** Removed spend net of incremental recurring cost; zero unless spend actually changed. */
  recurring: number;
  /** Reported separately, by period. */
  oneTime: number;
  net: number;
  /** Lowers the forecast increment, never current spend; not in `net`. */
  avoidedForecastIncrement: number;
  basis: Basis;
};

/** Cash savings: only spend that actually changed counts. */
export function cashSavings(c: CashInputs): CashSavings {
  for (const k of ["removedSpend", "incrementalRecurring", "oneTime", "avoidedHiring"] as const) nonNegative(c[k], k);
  if (c.basis !== "projected" && c.basis !== "realized") throw new LedgerError("Basis is projected or realized");
  const recurring = c.removedSpend - c.incrementalRecurring;
  return { recurring, oneTime: c.oneTime, net: recurring - c.oneTime, avoidedForecastIncrement: c.avoidedHiring, basis: c.basis };
}

/**
 * Savings that may be claimed (contract fixture 7, task 093): none while a
 * service quality or attorney-burden threshold is breached. The hours and the
 * modeled figures stay as analysis; only the claim is withheld.
 */
export function claimableSavings(c: CashSavings, breach: boolean): CashSavings & { withheld: boolean } {
  return breach && c.net > 0 ? { ...c, recurring: 0, oneTime: 0, net: 0, withheld: true } : { ...c, withheld: false };
}

/** The workflow inputs the labs keep (investor-v4 and v5 share them). */
export type WorkflowInputs = {
  workflowVolume: number;
  beforeMinutes: number;
  afterMinutes: number;
  hourly: number;
  techPerUnit: number;
  /** Share of the released labor spend actually removed, percent. */
  realization: number;
};

export type WorkflowLedger = {
  hours: Hours;
  allocation: Allocated;
  /** Modeled annual cost, K: baseline labor, residual labor plus technology. Not cash. */
  modeled: { baselineCost: number; residualHuman: number; ai: number; allocated: number; reductionPercent: number | null };
  cash: CashSavings;
};

/**
 * The annual ledger for one repeatable process, from the workflow inputs
 * (BP-02 task 092). Released hours whose spend is removed (the realization
 * share) are allocated to retirement and the rest stays unallocated; cash is
 * the removed labor spend less the full technology cost, projected. Never
 * released hours times a rate unless spend is removed.
 */
export function workflowLedger(w: WorkflowInputs): WorkflowLedger {
  const hours = ledgerHours([{ id: "workflow", volume: w.workflowVolume, baselineMinutes: w.beforeMinutes, actualMinutes: w.afterMinutes }]);
  const share = Math.min(100, Math.max(0, w.realization)) / 100;
  const allocation = allocate(hours.released, { retired: hours.released * share });
  const baselineCost = (w.workflowVolume * (w.beforeMinutes / 60) * w.hourly) / 1000;
  const residualHuman = (w.workflowVolume * (w.afterMinutes / 60) * w.hourly) / 1000;
  const ai = (w.workflowVolume * w.techPerUnit) / 1000;
  const m = modeledCost(baselineCost, residualHuman, ai);
  const releasedSpend = Math.max(0, baselineCost - residualHuman);
  const cash = cashSavings({ removedSpend: releasedSpend * share, incrementalRecurring: ai, oneTime: 0, avoidedHiring: 0, basis: "projected" });
  return { hours, allocation, modeled: { baselineCost, residualHuman, ai, allocated: m.allocated, reductionPercent: m.reductionPercent }, cash };
}
