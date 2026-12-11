/**
 * Plan input validation (FR-59: the server validates every save). Returns a
 * clean copy holding only known fields, or throws a PlanInputError naming the
 * field. Messages name paths and rules, never figures.
 */

import { cohorts, INVESTOR_KEYS, validate as validateDrivers, type InvestorInputs } from "@/lib/scenario/investor";
import { cohortSchedules } from "./network";
import {
  HORIZON_MONTHS,
  PLAN_SCHEMA_VERSION,
  type BudgetMode,
  type CapexEvent,
  type CohortOverride,
  type ExpenseLine,
  type FundingEvent,
  type OpeningBalances,
  type PlanInputs,
  type PlanScenario,
  type Role,
  type Series,
} from "./types";

export class PlanInputError extends Error {
  constructor(
    readonly path: string,
    message: string,
  ) {
    super(`${path}: ${message}`);
    this.name = "PlanInputError";
  }
}

const MAX_ROWS = 500;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const SHARE_TOLERANCE = 1e-6;
/** Opening balances must tie to $1. */
export const OPENING_TOLERANCE_K = 0.001;

type Raw = Record<string, unknown>;

const isRecord = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

function rec(v: unknown, path: string): Raw {
  if (!isRecord(v)) throw new PlanInputError(path, "must be an object");
  return v;
}

function arr(v: unknown, path: string, max = MAX_ROWS): unknown[] {
  if (!Array.isArray(v)) throw new PlanInputError(path, "must be a list");
  if (v.length > max) throw new PlanInputError(path, `at most ${max} rows`);
  return v;
}

type NumRule = { min?: number; max?: number; int?: boolean; below?: number };

function num(v: unknown, path: string, rule: NumRule = {}): number {
  const { min = 0, max = Number.POSITIVE_INFINITY, int = false, below } = rule;
  if (typeof v !== "number" || !Number.isFinite(v)) throw new PlanInputError(path, "must be a finite number");
  if (int && !Number.isInteger(v)) throw new PlanInputError(path, "must be a whole number");
  if (v < min) throw new PlanInputError(path, `must be at least ${min}`);
  if (v > max) throw new PlanInputError(path, `must be at most ${max}`);
  if (below !== undefined && v >= below) throw new PlanInputError(path, `must be below ${below}`);
  return v;
}

const month = (v: unknown, path: string) => num(v, path, { min: 1, max: 1200, int: true });
const pct = (v: unknown, path: string) => num(v, path, { max: 100 });
const lag = (v: unknown, path: string) => num(v, path, { max: 24, int: true });

function bool(v: unknown, path: string): boolean {
  if (typeof v !== "boolean") throw new PlanInputError(path, "must be true or false");
  return v;
}

function text(v: unknown, path: string, max = 120): string {
  if (typeof v !== "string") throw new PlanInputError(path, "must be text");
  const s = v.replace(/\s+/g, " ").trim();
  if (!s) throw new PlanInputError(path, "is required");
  if (s.length > max) throw new PlanInputError(path, `at most ${max} characters`);
  if (/[\u0000-\u001f\u007f]/.test(s)) throw new PlanInputError(path, "has control characters");
  return s;
}

function oneOf<T extends string>(v: unknown, path: string, options: readonly T[]): T {
  if (typeof v !== "string" || !(options as readonly string[]).includes(v)) throw new PlanInputError(path, `must be one of ${options.join(", ")}`);
  return v as T;
}

function id(v: unknown, path: string, seen: Set<string>): string {
  if (typeof v !== "string" || !ID_RE.test(v)) throw new PlanInputError(path, "must be a short lower-case id");
  if (seen.has(v)) throw new PlanInputError(path, "is used twice");
  seen.add(v);
  return v;
}

function series(v: unknown, path: string, rule: NumRule = {}): Series {
  const a = arr(v, path, HORIZON_MONTHS);
  if (a.length !== HORIZON_MONTHS) throw new PlanInputError(path, `needs ${HORIZON_MONTHS} months`);
  return a.map((x, i) => num(x, `${path}[${i}]`, rule));
}

function shares<K extends string>(v: unknown, path: string, keys: readonly K[]): Record<K, number> {
  const r = rec(v, path);
  const out = {} as Record<K, number>;
  for (const k of keys) out[k] = pct(r[k], `${path}.${k}`);
  const total = keys.reduce((s, k) => s + out[k], 0);
  if (Math.abs(total - 100) > SHARE_TOLERANCE) throw new PlanInputError(path, "shares must sum to 100");
  return out;
}

function endMonth(v: unknown, path: string, start: number): number | null {
  if (v === null) return null;
  const m = month(v, path);
  if (m < start) throw new PlanInputError(path, "must be on or after the start month");
  return m;
}

export function validateDriversInput(v: unknown, path = "operating.drivers"): InvestorInputs {
  const r = rec(v, path);
  const out = {} as InvestorInputs;
  for (const k of INVESTOR_KEYS) {
    if (typeof r[k] !== "number") throw new PlanInputError(`${path}.${k}`, "must be a number");
    out[k] = r[k];
  }
  try {
    validateDrivers(out);
  } catch (err) {
    throw new PlanInputError(path, (err as Error).message);
  }
  return out;
}

function cohortOverride(v: unknown, path: string, seen: Set<number>): CohortOverride {
  const r = rec(v, path);
  const cohort = num(r.cohort, `${path}.cohort`, { min: 1, int: true });
  if (seen.has(cohort)) throw new PlanInputError(`${path}.cohort`, "is overridden twice");
  seen.add(cohort);
  const out: CohortOverride = { cohort };
  if (r.fee !== undefined) out.fee = num(r.fee, `${path}.fee`, { min: Number.MIN_VALUE });
  if (r.initialMargin !== undefined) out.initialMargin = pct(r.initialMargin, `${path}.initialMargin`);
  if (r.feeDecline !== undefined) out.feeDecline = num(r.feeDecline, `${path}.feeDecline`, { below: 100 });
  if (r.costDecline !== undefined) out.costDecline = num(r.costDecline, `${path}.costDecline`, { below: 100 });
  if (r.activationRamp !== undefined) out.activationRamp = num(r.activationRamp, `${path}.activationRamp`, { min: 1, max: 60, int: true });
  if (r.collectionLag !== undefined) out.collectionLag = lag(r.collectionLag, `${path}.collectionLag`);
  if (r.stopMonth !== undefined) out.stopMonth = month(r.stopMonth, `${path}.stopMonth`);
  return out;
}

function role(v: unknown, path: string, seen: Set<string>): Role {
  const r = rec(v, path);
  const startMonth = month(r.startMonth, `${path}.startMonth`);
  const out: Role = {
    id: id(r.id, `${path}.id`, seen),
    title: text(r.title, `${path}.title`),
    function: text(r.function, `${path}.function`, 60),
    startMonth,
    endMonth: endMonth(r.endMonth, `${path}.endMonth`, startMonth),
    fte: num(r.fte, `${path}.fte`, { max: 1 }),
    baseSalary: num(r.baseSalary, `${path}.baseSalary`),
    annualIncrease: pct(r.annualIncrease, `${path}.annualIncrease`),
  };
  if (r.burdenPct !== undefined) out.burdenPct = pct(r.burdenPct, `${path}.burdenPct`);
  return out;
}

function expense(v: unknown, path: string, seen: Set<string>): ExpenseLine {
  const r = rec(v, path);
  const startMonth = month(r.startMonth, `${path}.startMonth`);
  const a = rec(r.amounts, `${path}.amounts`);
  const kind = oneOf(a.kind, `${path}.amounts.kind`, ["annual", "monthly"] as const);
  let amounts: ExpenseLine["amounts"];
  if (kind === "annual") {
    const byYear = arr(a.byYear, `${path}.amounts.byYear`, 5).map((x, i) => num(x, `${path}.amounts.byYear[${i}]`));
    if (byYear.length === 0) throw new PlanInputError(`${path}.amounts.byYear`, "needs at least Year 1");
    amounts = { kind, byYear };
  } else {
    amounts = { kind, values: series(a.values, `${path}.amounts.values`) };
  }
  return {
    id: id(r.id, `${path}.id`, seen),
    label: text(r.label, `${path}.label`),
    function: text(r.function, `${path}.function`, 60),
    category: text(r.category, `${path}.category`, 60),
    startMonth,
    endMonth: endMonth(r.endMonth, `${path}.endMonth`, startMonth),
    amounts,
    growth: num(r.growth, `${path}.growth`, { max: 1000 }),
    paymentLag: lag(r.paymentLag, `${path}.paymentLag`),
  };
}

function capexEvent(v: unknown, path: string, seen: Set<string>): CapexEvent {
  const r = rec(v, path);
  const m = month(r.month, `${path}.month`);
  const inServiceMonth = month(r.inServiceMonth, `${path}.inServiceMonth`);
  if (inServiceMonth < m) throw new PlanInputError(`${path}.inServiceMonth`, "must be on or after the purchase month");
  return {
    id: id(r.id, `${path}.id`, seen),
    label: text(r.label, `${path}.label`),
    month: m,
    amount: num(r.amount, `${path}.amount`),
    inServiceMonth,
    lifeMonths: num(r.lifeMonths, `${path}.lifeMonths`, { min: 1, max: 600, int: true }),
  };
}

function fundingEvent(v: unknown, path: string, seen: Set<string>): FundingEvent {
  const r = rec(v, path);
  const instrument = oneOf(r.instrument, `${path}.instrument`, ["equity", "debt"] as const);
  const m = month(r.month, `${path}.month`);
  const proceeds = num(r.proceeds, `${path}.proceeds`);
  const issuanceCosts = num(r.issuanceCosts, `${path}.issuanceCosts`);
  if (issuanceCosts > proceeds) throw new PlanInputError(`${path}.issuanceCosts`, "cannot exceed the proceeds");
  const out: FundingEvent = {
    id: id(r.id, `${path}.id`, seen),
    label: text(r.label, `${path}.label`),
    month: m,
    instrument,
    proceeds,
    issuanceCosts,
    status: oneOf(r.status, `${path}.status`, ["proposed", "committed", "received"] as const),
    included: bool(r.included, `${path}.included`),
  };
  if (instrument === "debt") {
    out.ratePct = pct(r.ratePct ?? 0, `${path}.ratePct`);
    out.interestLag = lag(r.interestLag ?? 0, `${path}.interestLag`);
    const repayments = arr(r.repayments ?? [], `${path}.repayments`, 600).map((x, i) => {
      const p = rec(x, `${path}.repayments[${i}]`);
      const rm = month(p.month, `${path}.repayments[${i}].month`);
      if (rm <= m) throw new PlanInputError(`${path}.repayments[${i}].month`, "must be after the draw");
      return { month: rm, amount: num(p.amount, `${path}.repayments[${i}].amount`) };
    });
    if (repayments.reduce((s, x) => s + x.amount, 0) > proceeds + SHARE_TOLERANCE) {
      throw new PlanInputError(`${path}.repayments`, "cannot repay more than was drawn");
    }
    out.repayments = repayments;
  } else if (r.ratePct !== undefined || r.repayments !== undefined || r.interestLag !== undefined) {
    throw new PlanInputError(path, "equity has no rate, repayments or interest lag");
  }
  return out;
}

const OPENING_KEYS = [
  "cash",
  "ar",
  "otherWC",
  "fixedGross",
  "accumDep",
  "otherAssets",
  "ap",
  "taxPayable",
  "interestPayable",
  "debt",
  "otherLiabilities",
  "paidIn",
  "retained",
] as const satisfies readonly (keyof OpeningBalances)[];

/** Opening assets less liabilities and equity; zero when they tie. */
export function openingGap(o: OpeningBalances): number {
  const assets = o.cash + o.ar + o.otherWC + o.fixedGross - o.accumDep + o.otherAssets;
  const claims = o.ap + o.taxPayable + o.interestPayable + o.debt + o.otherLiabilities + o.paidIn + o.retained;
  return assets - claims;
}

function opening(v: unknown, path: string): OpeningBalances | null {
  if (v === null) return null;
  const r = rec(v, path);
  const out = {} as OpeningBalances;
  for (const k of OPENING_KEYS) {
    out[k] = k === "retained" ? num(r[k], `${path}.${k}`, { min: Number.NEGATIVE_INFINITY }) : num(r[k], `${path}.${k}`);
  }
  if (out.accumDep > out.fixedGross) throw new PlanInputError(`${path}.accumDep`, "cannot exceed fixed assets at cost");
  if (Math.abs(openingGap(out)) > OPENING_TOLERANCE_K) throw new PlanInputError(path, "assets must equal liabilities plus equity");
  return out;
}

/** The plan inputs, checked and cleaned. */
export function validatePlanInputs(raw: unknown): PlanInputs {
  const r = rec(raw, "plan");
  if (r.schemaVersion !== PLAN_SCHEMA_VERSION) throw new PlanInputError("schemaVersion", `must be ${PLAN_SCHEMA_VERSION}`);
  if (r.currency !== "USD") throw new PlanInputError("currency", "must be USD");
  if (r.unit !== "USD_K") throw new PlanInputError("unit", "must be USD_K");
  if (r.horizonMonths !== HORIZON_MONTHS) throw new PlanInputError("horizonMonths", `must be ${HORIZON_MONTHS}`);
  let fiscalStart: string | null = null;
  if (r.fiscalStart !== null) {
    if (typeof r.fiscalStart !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.fiscalStart)) throw new PlanInputError("fiscalStart", "must be YYYY-MM or empty");
    fiscalStart = r.fiscalStart;
  }

  // Operating
  const op = rec(r.operating, "operating");
  const drivers = validateDriversInput(op.drivers);
  const l = rec(op.launches, "operating.launches");
  const mode = oneOf(l.mode, "operating.launches.mode", ["annual", "monthly"] as const);
  const launches: PlanInputs["operating"]["launches"] =
    mode === "annual" ? { mode } : { mode, months: arr(l.months, "operating.launches.months", 5000).map((x, i) => month(x, `operating.launches.months[${i}]`)) };
  const seenCohorts = new Set<number>();
  const cohortOverrides = arr(op.cohortOverrides, "operating.cohortOverrides").map((x, i) => cohortOverride(x, `operating.cohortOverrides[${i}]`, seenCohorts));
  const operating: PlanInputs["operating"] = {
    drivers,
    launches,
    cohortOverrides,
    deliverySplit: shares(op.deliverySplit, "operating.deliverySplit", ["personnel", "technology", "other"] as const),
  };
  if (op.signedValue !== undefined) operating.signedValue = series(op.signedValue, "operating.signedValue");
  // Overrides must name launched cohorts, and their terms must hold together.
  try {
    cohorts(drivers, cohortSchedules({ operating } as PlanInputs));
  } catch (err) {
    throw new PlanInputError("operating.cohortOverrides", (err as Error).message);
  }

  // Central budget
  const cb = rec(r.centralBudget, "centralBudget");
  const roleIds = new Set<string>();
  const expenseIds = new Set<string>();
  const adjustment = arr(cb.referenceAdjustment, "centralBudget.referenceAdjustment", 5);
  if (adjustment.length !== 5) throw new PlanInputError("centralBudget.referenceAdjustment", "needs five years");
  const centralBudget: PlanInputs["centralBudget"] = {
    mode: oneOf<BudgetMode>(cb.mode, "centralBudget.mode", ["legacy-aggregate", "detailed", "stepped-capacity"]),
    burdenPct: pct(cb.burdenPct, "centralBudget.burdenPct"),
    roles: arr(cb.roles, "centralBudget.roles").map((x, i) => role(x, `centralBudget.roles[${i}]`, roleIds)),
    expenses: arr(cb.expenses, "centralBudget.expenses").map((x, i) => expense(x, `centralBudget.expenses[${i}]`, expenseIds)),
    unallocatedGrowth: num(cb.unallocatedGrowth, "centralBudget.unallocatedGrowth", { max: 1000 }),
    referenceAdjustment: adjustment.map((x, i) => num(x, `centralBudget.referenceAdjustment[${i}]`, { min: Number.NEGATIVE_INFINITY })),
  };

  const lc = rec(r.launchCosts, "launchCosts");
  const launchCosts = { categories: shares(lc.categories, "launchCosts.categories", ["setup", "transition", "migration"] as const) };

  const wc = rec(r.workingCapital, "workingCapital");
  const pl = rec(wc.payableLag, "workingCapital.payableLag");
  const rel = rec(wc.otherWCRelease, "workingCapital.otherWCRelease");
  const relMode = oneOf(rel.mode, "workingCapital.otherWCRelease.mode", ["permanent", "schedule"] as const);
  const workingCapital: PlanInputs["workingCapital"] = {
    payableLag: {
      delivery: lag(pl.delivery, "workingCapital.payableLag.delivery"),
      nonpayroll: lag(pl.nonpayroll, "workingCapital.payableLag.nonpayroll"),
      launch: lag(pl.launch, "workingCapital.payableLag.launch"),
    },
    otherWCRelease: relMode === "permanent" ? { mode: relMode } : { mode: relMode, months: series(rel.months, "workingCapital.otherWCRelease.months") },
  };

  const cx = rec(r.capex, "capex");
  const capexIds = new Set<string>();
  const capex = {
    policyApproved: bool(cx.policyApproved, "capex.policyApproved"),
    events: arr(cx.events, "capex.events", 200).map((x, i) => capexEvent(x, `capex.events[${i}]`, capexIds)),
  };

  const tx = rec(r.tax, "tax");
  const paymentMonths = arr(tx.paymentMonths, "tax.paymentMonths", 12).map((x, i) => num(x, `tax.paymentMonths[${i}]`, { min: 1, max: 12, int: true }));
  if (new Set(paymentMonths).size !== paymentMonths.length) throw new PlanInputError("tax.paymentMonths", "has a month twice");
  const tax = {
    enabled: bool(tx.enabled, "tax.enabled"),
    reviewed: bool(tx.reviewed, "tax.reviewed"),
    ratePct: pct(tx.ratePct, "tax.ratePct"),
    lossCarryforward: bool(tx.lossCarryforward, "tax.lossCarryforward"),
    paymentMonths,
  };
  if (tax.enabled && paymentMonths.length === 0) throw new PlanInputError("tax.paymentMonths", "needs at least one month when tax is on");

  const fn = rec(r.financing, "financing");
  const fundingIds = new Set<string>();
  const financing = {
    events: arr(fn.events, "financing.events", 50).map((x, i) => fundingEvent(x, `financing.events[${i}]`, fundingIds)),
    distributions: arr(fn.distributions, "financing.distributions", 600).map((x, i) => {
      const d = rec(x, `financing.distributions[${i}]`);
      return { month: month(d.month, `financing.distributions[${i}].month`), amount: num(d.amount, `financing.distributions[${i}].amount`) };
    }),
  };

  const rs = rec(r.reserve, "reserve");
  const reserveKind = oneOf(rs.kind, "reserve.kind", ["percent-of-peak", "fixed"] as const);
  const reserve: PlanInputs["reserve"] =
    reserveKind === "percent-of-peak" ? { kind: reserveKind, pct: num(rs.pct, "reserve.pct", { max: 1000 }) } : { kind: reserveKind, amount: num(rs.amount, "reserve.amount") };

  const po = rec(r.policies, "policies");
  const policies = {
    revenueBasis: oneOf(po.revenueBasis, "policies.revenueBasis", ["gross", "net", "unresolved"] as const),
    issuanceCosts: oneOf(po.issuanceCosts, "policies.issuanceCosts", ["reduce-paid-in", "expense"] as const),
  };
  const legacyEstimate = r.legacyEstimate === undefined ? undefined : num(r.legacyEstimate, "legacyEstimate");

  return {
    schemaVersion: PLAN_SCHEMA_VERSION,
    currency: "USD",
    unit: "USD_K",
    horizonMonths: HORIZON_MONTHS,
    fiscalStart,
    operating,
    centralBudget,
    launchCosts,
    workingCapital,
    capex,
    tax,
    financing,
    openingBalances: opening(r.openingBalances, "openingBalances"),
    reserve,
    ...(legacyEstimate === undefined ? {} : { legacyEstimate }),
    policies,
  };
}

/** Named scenarios: a patch over the drivers, checked against them. */
export function validateScenarios(raw: unknown, drivers: InvestorInputs): PlanScenario[] {
  const seen = new Set<string>();
  const list = arr(raw, "scenarios", 20).map((x, i) => {
    const r = rec(x, `scenarios[${i}]`);
    const patch = rec(r.drivers, `scenarios[${i}].drivers`);
    const clean: Partial<InvestorInputs> = {};
    for (const [k, val] of Object.entries(patch)) {
      if (!(INVESTOR_KEYS as readonly string[]).includes(k)) throw new PlanInputError(`scenarios[${i}].drivers.${k}`, "is not an assumption");
      clean[k as keyof InvestorInputs] = num(val, `scenarios[${i}].drivers.${k}`);
    }
    validateDriversInput({ ...drivers, ...clean }, `scenarios[${i}].drivers`);
    return {
      id: id(r.id, `scenarios[${i}].id`, seen),
      label: text(r.label, `scenarios[${i}].label`, 60),
      kind: oneOf(r.kind, `scenarios[${i}].kind`, ["base", "downside", "accelerated", "custom"] as const),
      drivers: clean,
    };
  });
  if (list.filter((s) => s.kind === "base").length !== 1) throw new PlanInputError("scenarios", "needs exactly one base scenario");
  return list;
}
