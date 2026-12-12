/**
 * Managed Capability Assurance (BP-02 FR-79, task 090; contract section 4).
 *
 * Per cohort and service: a readiness state, the resource cost it keeps until
 * an approved retirement, the floor it may never fall below, and the overlap
 * and fallback it adds. The rules:
 *
 * - no cost retirement before both readiness acceptance and a scheduled
 *   resource exit, and never while capacity falls short of what the contract
 *   requires;
 * - a suspension restores the full resource cost for its months;
 * - the floor constrains the resource cost, max(planned, floor); only
 *   incremental, non-overlapping cost (fallback not already in the planned
 *   cost, parallel-run overlap) is added on top, once;
 * - insufficient capacity blocks plan approval.
 *
 * Months are cohort months from launch, 1-based: month 1 is the launch month
 * (`monthsLive` 0). Amounts are K per month. Projected readiness is allowed
 * in management scenarios and is labeled hypothetical. Pure; no figures.
 *
 * This module replaces the release 1 readiness proxy (`readinessLag`,
 * `retirementLag`); wiring it into the labs and exports is task 092.
 */
import type { CohortMonthContext } from "./types";

export type ReadinessState = "not-ready" | "pilot" | "accepted" | "suspended";

/** A suspension from `from` through `to` (inclusive); open-ended without `to`. */
export type Suspension = { from: number; to?: number };

export type ServiceAssurance = {
  id: string;
  label: string;
  /** Resource cost before any retirement, K per month. */
  plannedCost: number;
  /** The planned monthly reduction once the resource is retired. */
  plannedReduction: number;
  /** The external resource cost required to meet the commitments, K per month; not a share of fee. */
  requiredFloor: number;
  /** Fallback or contingency cost, K per month. */
  fallbackCost: number;
  /** True when the planned cost already includes the fallback, so it is not added again. */
  fallbackIncluded: boolean;
  /** Parallel-operation cost, K per month, from the pilot (or acceptance) until retirement. */
  overlapCost: number;
  /** Cohort month the pilot starts; null if none. */
  pilotMonth: number | null;
  /** Cohort month readiness is accepted; null while not accepted. */
  acceptanceMonth: number | null;
  /** Cohort month the resource exit is scheduled; null while none is scheduled. */
  scheduledExitMonth: number | null;
  suspensions: Suspension[];
  /** Throughput the contracted workload and peaks need, and what is provided, in the same units. */
  requiredCapacity: number;
  providedCapacity: number;
  /** Readiness is projected for a management scenario, not evidenced. */
  projected: boolean;
};

export type AssuranceMonth = {
  state: ReadinessState;
  retired: boolean;
  /** Resource cost after the floor: max(planned after any retirement, required floor). */
  resource: number;
  /** Fallback added on top: zero when the planned cost already includes it. */
  fallback: number;
  overlap: number;
  total: number;
  /** The floor raised the resource cost this month. */
  floorBinding: boolean;
};

const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const month = (x: unknown) => x === null || (finite(x) && Number.isInteger(x) && x >= 1 && x <= 600);

/** Throws an Error naming the first invalid service. */
export function validateAssurance(services: readonly ServiceAssurance[]): void {
  const ids = new Set<string>();
  for (const s of services) {
    if (typeof s.id !== "string" || !s.id.trim()) throw new Error("A service needs an ID");
    if (ids.has(s.id)) throw new Error(`Duplicate service ID: ${s.id}`);
    ids.add(s.id);
    for (const k of ["plannedCost", "plannedReduction", "requiredFloor", "fallbackCost", "overlapCost", "requiredCapacity", "providedCapacity"] as const) {
      if (!finite(s[k]) || s[k] < 0) throw new Error(`Invalid ${k}: ${s.id}`);
    }
    if (s.plannedReduction > s.plannedCost) throw new Error(`The planned reduction exceeds the planned cost: ${s.id}`);
    for (const k of ["pilotMonth", "acceptanceMonth", "scheduledExitMonth"] as const) {
      if (!month(s[k])) throw new Error(`${k} must be a whole cohort month from 1: ${s.id}`);
    }
    if (s.pilotMonth !== null && s.acceptanceMonth !== null && s.pilotMonth > s.acceptanceMonth) throw new Error(`The pilot starts after acceptance: ${s.id}`);
    for (const p of s.suspensions) {
      if (!month(p.from) || (p.to !== undefined && (!month(p.to) || p.to < p.from))) throw new Error(`Invalid suspension: ${s.id}`);
    }
  }
}

const suspendedAt = (s: ServiceAssurance, m: number) => s.suspensions.some((p) => m >= p.from && (p.to === undefined || m <= p.to));

/** Capacity covers the contracted workload and peaks. */
export const capacityAdequate = (s: ServiceAssurance) => s.providedCapacity >= s.requiredCapacity;

export function readinessAt(s: ServiceAssurance, m: number): ReadinessState {
  if (suspendedAt(s, m)) return "suspended";
  if (s.acceptanceMonth !== null && m >= s.acceptanceMonth) return "accepted";
  if (s.pilotMonth !== null && m >= s.pilotMonth) return "pilot";
  return "not-ready";
}

/** One service in one cohort month. */
export function assuranceMonth(s: ServiceAssurance, m: number): AssuranceMonth {
  const state = readinessAt(s, m);
  const retired = state === "accepted" && s.scheduledExitMonth !== null && m >= s.scheduledExitMonth && capacityAdequate(s);
  const planned = s.plannedCost - (retired ? s.plannedReduction : 0);
  const resource = Math.max(planned, s.requiredFloor);
  const fallback = s.fallbackIncluded ? 0 : s.fallbackCost;
  // Parallel running: from the pilot (or acceptance) until the resource is retired; never during a suspension, when the full resource cost is back.
  const start = s.pilotMonth ?? s.acceptanceMonth;
  const overlap = !retired && state !== "suspended" && state !== "not-ready" && start !== null && m >= start ? s.overlapCost : 0;
  return { state, retired, resource, fallback, overlap, total: resource + fallback + overlap, floorBinding: s.requiredFloor > planned };
}

/** Every service in one cohort month, from the kernel's context. */
export function cohortAssurance(services: readonly ServiceAssurance[], ctx: Pick<CohortMonthContext, "monthsLive">): { total: number; byService: Record<string, AssuranceMonth> } {
  const byService: Record<string, AssuranceMonth> = {};
  let total = 0;
  for (const s of services) {
    const r = assuranceMonth(s, ctx.monthsLive + 1);
    byService[s.id] = r;
    total += r.total;
  }
  return { total, byService };
}

/** Monthly assurance cost for one cohort over `months` cohort months. */
export function assuranceSchedule(services: readonly ServiceAssurance[], months: number): number[] {
  return Array.from({ length: months }, (_, i) => cohortAssurance(services, { monthsLive: i }).total);
}

/**
 * What blocks approval: a service whose capacity falls short of the
 * contracted workload, unless remediation is funded. Messages name the
 * service, never a figure.
 */
export function assuranceBlockers(services: readonly ServiceAssurance[]): string[] {
  return services.filter((s) => !capacityAdequate(s)).map((s) => `Capacity for ${s.label} is below the contracted workload; fund remediation before approval.`);
}

/** Services whose readiness is projected, to label the result hypothetical. */
export const projectedServices = (services: readonly ServiceAssurance[]) => services.filter((s) => s.projected).map((s) => s.label);

/** Capacity for the derived service, entered by the planner; adequate when absent. */
export type ServiceCapacity = { requiredCapacity: number; providedCapacity: number; projected: boolean };

/**
 * The one delivery service a set or plan has until operations supplies
 * service records (Ralph, 2026-12-11): acceptance and the scheduled exit come
 * from the release 1 readiness and retirement lags, so costs are unchanged;
 * the cost itself stays with the cost lines, so the record carries no amount.
 */
export function proxyService(floors: { readinessLag: number; retirementLag: number }, capacity?: ServiceCapacity): ServiceAssurance {
  return {
    id: "delivery",
    label: "Delivery resources",
    plannedCost: 0,
    plannedReduction: 0,
    requiredFloor: 0,
    fallbackCost: 0,
    fallbackIncluded: false,
    overlapCost: 0,
    pilotMonth: null,
    acceptanceMonth: floors.readinessLag + 1,
    scheduledExitMonth: floors.retirementLag + 1,
    suspensions: [],
    requiredCapacity: capacity?.requiredCapacity ?? 0,
    providedCapacity: capacity?.providedCapacity ?? 0,
    projected: capacity?.projected ?? true,
  };
}

/**
 * Live cohorts by readiness each month, from the cohorts launched each month:
 * not yet accepted, accepted and not retired, and retired.
 */
export function readinessCounts(launched: readonly number[], s: ServiceAssurance): { notReady: number[]; accepted: number[]; retired: number[] } {
  const n = launched.length;
  const out = { notReady: Array(n).fill(0), accepted: Array(n).fill(0), retired: Array(n).fill(0) };
  launched.forEach((count, l) => {
    if (!count) return;
    for (let m = l; m < n; m++) {
      const r = assuranceMonth(s, m - l + 1);
      if (r.retired) out.retired[m] += count;
      else if (r.state === "accepted") out.accepted[m] += count;
      else out.notReady[m] += count;
    }
  });
  return out;
}
