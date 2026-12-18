/**
 * The delivery cost provider (task 073, contract C2.5 to C2.8 and C5).
 *
 * Delivery cost is planned from its own lines and never reads the fee; margin
 * is derived. Floors are absolute amounts, the readiness proxy delays the cost
 * change, and assurance cost is added once per live cohort. Pure; no figures.
 */
import { grownAnnual } from "./fees";
import type { CohortMonthContext, CommercialTerms, CostClassification, CostLine, CostMonth, CostProvider } from "./types";

const CLASSES = new Set<CostClassification>(["personnel", "technology", "other"]);
const DRIVERS = new Set(["fixed", "activation"]);

/** Disclosed with every v5 result (Ralph, 2026-12-10). */
export const COST_CLASSIFICATION_NOTE =
  "Delivery cost is treated as external cost in full, including the technology and shared-services share, until finance reconciles the split.";

const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const wholeIn = (x: unknown, lo: number, hi: number) => finite(x) && Number.isInteger(x) && x >= lo && x <= hi;

/** Gross margin in percent; null unless revenue is positive. */
export const margin = (revenue: number, cost: number): number | null => (revenue > 0 ? ((revenue - cost) / revenue) * 100 : null);

/** Throws an Error naming the first invalid cost line or floor. */
export function validateCostTerms(t: CommercialTerms): void {
  const ids = new Set<string>();
  for (const l of t.costLines) {
    if (typeof l.id !== "string" || !l.id.trim()) throw new Error("A cost line needs an ID");
    if (ids.has(l.id)) throw new Error(`Duplicate cost ID: ${l.id}`);
    ids.add(l.id);
    if (!CLASSES.has(l.classification)) throw new Error(`Unknown cost classification: ${l.id}`);
    if (!DRIVERS.has(l.driver)) throw new Error(`Unknown cost driver: ${l.id}`);
    if (!finite(l.annual) || l.annual < 0) throw new Error(`Invalid annual cost: ${l.id}`);
    if (!finite(l.annualChange) || l.annualChange <= -100) throw new Error(`Annual cost change must be above -100%: ${l.id}`);
    if (l.startOffset !== undefined && !wholeIn(l.startOffset, 0, 59)) throw new Error(`Start offset must be whole months from 0 to 59: ${l.id}`);
    if (l.path !== undefined) {
      const p = l.path;
      if (!finite(p.reduction) || p.reduction < 0 || p.reduction >= 100) throw new Error(`The transformation reduction must be 0 to below 100%: ${l.id}`);
      if (!wholeIn(p.months, 0, 60)) throw new Error(`The transformation period must be whole months from 0 to 60: ${l.id}`);
      if (!finite(p.ongoing) || p.ongoing < 0 || p.ongoing >= 100) throw new Error(`Ongoing efficiency must be 0 to below 100% a year: ${l.id}`);
    }
    if (l.growth !== undefined && (!finite(l.growth) || l.growth <= -100)) throw new Error(`Growth must be above -100% a year: ${l.id}`);
    if (l.cap !== undefined && (!finite(l.cap.annual) || l.cap.annual < 0 || !finite(l.cap.growth) || l.cap.growth <= -100)) throw new Error(`Invalid cap: ${l.id}`);
    if (l.pool !== undefined) {
      const q = l.pool;
      if (!finite(q.share) || q.share < 0 || q.share > 100) throw new Error(`The pooled share must be 0 to 100%: ${l.id}`);
      if (!finite(q.efficiency) || q.efficiency < 0 || q.efficiency >= 100) throw new Error(`The pooled efficiency must be 0 to below 100%: ${l.id}`);
      if (!wholeIn(q.start, 0, 120)) throw new Error(`The pool start must be whole months from 0 to 120: ${l.id}`);
    }
  }
  const f = t.floors;
  if (!finite(f.deliveryFloor) || f.deliveryFloor < 0 || f.deliveryFloor > 100) throw new Error("Delivery floor must be 0 to 100%");
  if (!finite(f.resourceFloor) || f.resourceFloor < 0) throw new Error("Invalid resource floor");
  if (!finite(f.assuranceCost) || f.assuranceCost < 0) throw new Error("Invalid assurance cost");
  if (!wholeIn(f.readinessLag, 0, 60) || !wholeIn(f.retirementLag, 0, 60)) throw new Error("Readiness and retirement lags must be whole months from 0 to 60");
}

/**
 * The year a cohort's cost has reached: the contract year, or, when either
 * readiness lag is set, whole years since the later of readiness acceptance
 * and the scheduled resource exit (the release 1 proxy, C2.8).
 */
export function costYear(t: CommercialTerms, monthsLive: number): number {
  const lag = Math.max(t.floors.readinessLag, t.floors.retirementLag);
  if (!t.floors.readinessLag && !t.floors.retirementLag) return Math.floor(monthsLive / 12);
  return Math.floor(Math.max(0, monthsLive - lag) / 12);
}

/**
 * Release 05.08: a transformation path's factor on the line after `monthsLive`
 * months: linear from 1 to (1 - reduction) over the period, then compounding
 * monthly at the ongoing rate a year.
 */
export function pathFactor(p: NonNullable<CostLine["path"]>, monthsLive: number): number {
  // Release 05.13: the path's clock runs from the start of the transformation, `lead` months before go-live.
  monthsLive += p.lead ?? 0;
  const target = 1 - p.reduction / 100;
  if (monthsLive < p.months) return 1 - (p.reduction / 100) * (monthsLive / p.months);
  return target * (1 - p.ongoing / 100) ** ((monthsLive - p.months) / 12);
}

/**
 * A line's annual amount: on its path by months live (05.08), otherwise by cost year. Release 05.23: a line's growth and cap
 * apply by cost year before its path or annual change.
 */
const lineAnnual = (l: CostLine, year: number, monthsLive: number) => {
  const base = l.growth || l.cap ? grownAnnual(l.annual, l, year) : l.annual;
  return l.path ? base * pathFactor(l.path, Number.isFinite(monthsLive) ? monthsLive : 12 * year) : base * (1 + l.annualChange / 100) ** year;
};

/**
 * Planned annual cost at full scope in a given cost year, by line, before the
 * ramp; the resource floor tops the total up (C2.7). Used by the maturity view.
 */
export function plannedAnnual(t: CommercialTerms, year: number, monthsLive = Infinity) {
  const lines = t.costLines.filter((l) => monthsLive >= (l.startOffset ?? 0)).map((l) => ({ line: l, annual: lineAnnual(l, year, monthsLive) }));
  const planned = lines.reduce((s, x) => s + x.annual, 0);
  const topUp = Math.max(0, t.floors.resourceFloor - planned);
  return { lines, planned, topUp, total: planned + topUp };
}

/**
 * The v5 cost provider. Each month: activation lines times
 * max(activation, delivery floor) (a line that follows activation, such as
 * the firm's existing operations under the levers, takes activation alone:
 * model review 2026-12-15, F6), fixed lines in full, a resource-floor
 * top-up when the plan falls short of it (on the ramp), and the assurance cost
 * once. The fee is never read.
 */
export function costProvider(t: CommercialTerms): CostProvider {
  validateCostTerms(t);
  const rampFloor = t.floors.deliveryFloor / 100;
  return (ctx: CohortMonthContext): CostMonth => {
    const year = costYear(t, ctx.monthsLive);
    const ramp = Math.max(ctx.activation, rampFloor);
    const { lines, topUp } = plannedAnnual(t, year, ctx.monthsLive);
    const out: CostMonth = { personnel: 0, technology: 0, other: 0, dedicated: 0, assurance: 0, total: 0 };
    for (const { line, annual } of lines) {
      let monthly = (annual / 12) *
        (line.driver === "fixed" ? 1 : line.followsActivation ? ctx.activation : ramp);
      // Release 05.23: from its start, the pooled share leaves the line for the delivery center at the pooled cost.
      const pool = line.pool;
      if (pool && pool.share > 0) {
        if (out.pooled === undefined) out.pooled = 0;
        if (ctx.monthsLive >= pool.start) {
          const moved = monthly * (pool.share / 100);
          monthly -= moved;
          out.pooled += moved * (1 - pool.efficiency / 100);
        }
      }
      if (line.dedicated) out.dedicated += monthly;
      else out[line.classification] += monthly;
    }
    out.assurance = (topUp / 12) * ramp + t.floors.assuranceCost / 12;
    out.total = out.personnel + out.technology + out.other + out.dedicated + out.assurance + (out.pooled ?? 0);
    return out;
  };
}

// v4-only: the legacy cost path, kept for the v4 parity checks (contract C4).
/**
 * Legacy configuration (C5): v4's delivery cost, a margin on the launch fee
 * stepping down on each anniversary, with the delivery floor on the ramp.
 * Exactly v4's arithmetic; reported as a single "other" amount.
 */
export function legacyCostProvider(terms: { fee: number; initialMargin: number; costDecline: number }, deliveryFloor: number): CostProvider {
  return (ctx: CohortMonthContext): CostMonth => {
    const total =
      ((terms.fee * (1 - terms.initialMargin / 100) * (1 - terms.costDecline / 100) ** ctx.contractYear) / 12) *
      Math.max(ctx.activation, deliveryFloor / 100);
    return { personnel: 0, technology: 0, other: total, dedicated: 0, assurance: 0, total };
  };
}
