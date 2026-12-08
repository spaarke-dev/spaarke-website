/**
 * MLO scenario engine, mlo-v3: a port of the v07 reference package
 * (Spaarke_Scenario_Labs_v07, member/model.ts) with the arithmetic unchanged.
 * Pure functions, no I/O and no default figures: the approved assumption set
 * for each audience comes from private storage (contract C4).
 *
 * This module never imports investor code: the member lab ships in its own
 * route bundle and may be shown to investors by a separate grant (FR-35).
 *
 * Units: USD thousands; month 1 is the start of the assessment horizon.
 * Customer economics only: no operator margins. "Partner" means a law firm's
 * own equity partners; the per-partner figure is a change in cash, not
 * accounting profit.
 */

import { mergeNumbers, type Audience, type EngineModule } from "./types";

export const MEMBER_ENGINE_VERSION = "mlo-v3";

export type Service = {
  name: string;
  /** Annual incumbent cost ($K). */
  annualCost: number;
  /** Share of the service in scope (%). */
  scope: number;
  /** Initial fee discount against the in-scope cost (%). */
  discount: number;
  /** Go-live month. */
  start: number;
  /** Months from go-live to full scope. */
  ramp: number;
  /** Months between a share going live and its incumbent cost retiring. */
  retireLag: number;
  /** Share of the active incumbent cost actually retired (%). */
  retirement: number;
  /** One-time transition cost for the service ($K), paid from go-live. */
  transition: number;
  /** Extra overlap cost per month while the service ramps ($K). */
  overlap: number;
  /** Months over which the transition cost is paid, without interest. */
  paymentMonths: number;
};

export const SERVICE_KEYS = [
  "annualCost",
  "scope",
  "discount",
  "start",
  "ramp",
  "retireLag",
  "retirement",
  "transition",
  "overlap",
  "paymentMonths",
] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];

/** Whole-firm assumptions; revenue and partners apply to law firms only. */
export const MEMBER_KEYS = [
  "revenue",
  "partners",
  "retained",
  "inflation",
  "feeDecline",
  "selfInvestment",
  "selfAnnualCost",
  "selfSavings",
  "selfStart",
] as const;
export type MemberKey = (typeof MEMBER_KEYS)[number];

export type MemberInputs = Record<MemberKey, number> & { kind: Audience; services: Service[] };

export const LAW_ONLY: readonly MemberKey[] = ["revenue", "partners"];

const totalServiceCost = (a: MemberInputs) => a.services.reduce((n, s) => n + s.annualCost, 0);

/** Throws an Error naming the first invalid assumption. */
export function validate(a: MemberInputs): void {
  if (!["law", "corporate"].includes(a.kind) || !Array.isArray(a.services) || a.services.length < 1 || a.services.length > 20) {
    throw new Error("Invalid audience or services");
  }
  for (const key of MEMBER_KEYS) {
    const v = a[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1e7) throw new Error(`Invalid ${key}`);
  }
  if (
    a.feeDecline >= 100 ||
    a.inflation > 100 ||
    a.selfStart < 1 ||
    a.selfStart > 60 ||
    !Number.isInteger(a.selfStart) ||
    a.partners < 1 ||
    !Number.isInteger(a.partners)
  ) {
    throw new Error("Invalid rate, start or partner count");
  }
  if (a.kind === "law" && a.revenue < a.retained + totalServiceCost(a)) throw new Error("Baseline costs exceed revenue");
  if (a.selfSavings > a.retained + totalServiceCost(a)) throw new Error("Self-directed savings exceed baseline costs");
  for (const s of a.services) {
    if (typeof s.name !== "string" || !s.name.trim()) throw new Error("Missing service name");
    for (const key of SERVICE_KEYS) {
      const v = s[key];
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1e7) throw new Error(`Invalid service ${key}`);
      if ((key === "scope" || key === "discount" || key === "retirement") && v > 100) throw new Error("Percentage over 100");
      if (
        (key === "start" || key === "ramp" || key === "retireLag" || key === "paymentMonths") &&
        (!Number.isInteger(v) || v > 60 || (key !== "retireLag" && v < 1))
      ) {
        throw new Error("Invalid schedule");
      }
    }
  }
}

export type MemberMonth = {
  month: number;
  baseline: number;
  retained: number;
  residual: number;
  fee: number;
  transition: number;
  overlap: number;
  cost: number;
  saving: number;
  cumulative: number;
  selfCost: number;
  selfCumulative: number;
  /** Average active share across services (not spend-weighted), 0 to 1. */
  active: number;
  /** Selected full-scope annualized fee: hypothetical, not signed. */
  contractedFees: number;
  /** Annualized fee at the activated share of scope. */
  activatedFees: number;
};

/**
 * The 60-month model. Each service phases in from its go-live month over its
 * ramp; incumbent cost retires after the lag and only to the share entered; the
 * fee is prorated by active scope and falls on each service anniversary.
 * Retained + residual + fee + transition + overlap = total cash cost.
 */
export function calculate(a: MemberInputs) {
  validate(a);
  let cumulative = 0;
  let selfCumulative = 0;
  const rows: MemberMonth[] = Array.from({ length: 60 }, (_, i) => {
    const month = i + 1;
    const year = Math.floor(i / 12);
    const growth = (1 + a.inflation / 100) ** year;
    let baseline = (a.retained * growth) / 12;
    const retained = baseline;
    let residual = 0;
    let fee = 0;
    let transition = 0;
    let overlap = 0;
    let active = 0;
    let contractedFees = 0;
    let activatedFees = 0;
    for (const s of a.services) {
      const b = (s.annualCost * growth) / 12;
      baseline += b;
      const ramp = (m: number) => (Math.min(1, Math.max(0, (m - s.start + 1) / s.ramp)) * s.scope) / 100;
      const live = ramp(month);
      const retired = (ramp(month - s.retireLag) * s.retirement) / 100;
      active += live;
      const decline = (1 - a.feeDecline / 100) ** Math.max(0, Math.floor((month - s.start) / 12));
      const annualContract = s.annualCost * (1 - s.discount / 100) * decline;
      contractedFees += (annualContract * s.scope) / 100;
      activatedFees += annualContract * live;
      residual += b * (1 - retired);
      fee += ((s.annualCost * (1 - s.discount / 100)) / 12) * live * decline;
      if (s.scope > 0 && month >= s.start && month < s.start + s.paymentMonths) transition += s.transition / s.paymentMonths;
      if (live > 0 && month < s.start + s.ramp - 1 + s.retireLag) overlap += s.overlap;
    }
    const cost = retained + residual + fee + transition + overlap;
    const saving = baseline - cost;
    const selfCost =
      baseline + (month === 1 ? a.selfInvestment : 0) + (month >= a.selfStart ? (a.selfAnnualCost - a.selfSavings) / 12 : 0);
    cumulative += saving;
    selfCumulative += baseline - selfCost;
    return {
      month,
      baseline,
      retained,
      residual,
      fee,
      transition,
      overlap,
      cost,
      saving,
      cumulative,
      selfCost,
      selfCumulative,
      active: active / a.services.length,
      contractedFees,
      activatedFees,
    };
  });

  const annual = Array.from({ length: 5 }, (_, i) => {
    const r = rows.slice(i * 12, i * 12 + 12);
    const sum = (k: Exclude<keyof MemberMonth, "month">) => r.reduce((n, x) => n + x[k], 0);
    return {
      year: i + 1,
      baseline: sum("baseline"),
      retained: sum("retained"),
      residual: sum("residual"),
      fee: sum("fee"),
      transition: sum("transition"),
      overlap: sum("overlap"),
      cost: sum("cost"),
      saving: sum("saving"),
      cumulative: r[11].cumulative,
      selfCost: sum("selfCost"),
      selfCumulative: r[11].selfCumulative,
      contractedFees: r[11].contractedFees,
      activatedFees: r[11].activatedFees,
      partnerCashChange: a.kind === "law" ? sum("saving") / a.partners : null,
    };
  });

  const finish = Math.max(
    1,
    ...a.services.filter((s) => s.scope > 0).map((s) => s.start + Math.max(s.ramp - 1 + s.retireLag, s.paymentMonths - 1)),
  );
  const be = rows.findIndex((r, i) => r.month >= finish && r.cumulative >= 0 && rows.slice(i).every((x) => x.cumulative >= 0));
  return {
    rows,
    annual,
    peak: Math.max(0, ...rows.map((r) => -r.cumulative)),
    breakEven: be < 0 ? null : be + 1,
    finish,
  };
}

export type MemberOutputs = ReturnType<typeof calculate>;

/** Older MLO scenarios this engine can load: mlo-v2 inputs are compatible. */
const MIGRATES_FROM = ["mlo-v2", MEMBER_ENGINE_VERSION];

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/**
 * Stored inputs over the baseline. The audience always comes from the
 * baseline; services are matched by position, and a stored list of a
 * different length keeps its own length (each service merged over the
 * baseline's service at that position, or its first).
 */
export function migrate(fromVersion: string, inputs: unknown, baseline: MemberInputs): MemberInputs {
  if (!MIGRATES_FROM.includes(fromVersion)) throw new Error(`Unknown MLO engine version: ${fromVersion}`);
  const stored = isRecord(inputs) ? inputs : {};
  const top = mergeNumbers<Record<MemberKey, number>>(
    stored,
    Object.fromEntries(MEMBER_KEYS.map((k) => [k, baseline[k]])) as Record<MemberKey, number>,
  );
  const storedServices = Array.isArray(stored.services) ? stored.services.filter(isRecord) : null;
  const services: Service[] = storedServices?.length
    ? storedServices.map((s, i) => {
        const base = baseline.services[i] ?? baseline.services[0];
        const numbers = mergeNumbers<Record<ServiceKey, number>>(
          s,
          Object.fromEntries(SERVICE_KEYS.map((k) => [k, base[k]])) as Record<ServiceKey, number>,
        );
        return { name: typeof s.name === "string" && s.name.trim() ? s.name : base.name, ...numbers };
      })
    : baseline.services.map((s) => ({ ...s }));
  const next: MemberInputs = { ...top, kind: baseline.kind, services };
  validate(next);
  return next;
}

/** A validated preview of a proposed change to one service; applied only after the user confirms. */
export function previewServicePatch(a: MemberInputs, index: number, patch: unknown): MemberInputs {
  if (!Number.isInteger(index) || index < 0 || index >= a.services.length || !isRecord(patch)) {
    throw new Error("Invalid service patch");
  }
  const s = { ...a.services[index] };
  for (const [key, value] of Object.entries(patch)) {
    if (!(SERVICE_KEYS as readonly string[]).includes(key) || typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`Invalid field ${key}`);
    }
    s[key as ServiceKey] = value;
  }
  const next = { ...a, services: a.services.map((x, i) => (i === index ? s : x)) };
  validate(next);
  return next;
}

export const memberEngine: EngineModule<MemberInputs, MemberOutputs> = {
  ENGINE_VERSION: MEMBER_ENGINE_VERSION,
  validate,
  calculate,
  migrate,
};
