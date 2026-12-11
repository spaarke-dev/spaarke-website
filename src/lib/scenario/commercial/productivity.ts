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
