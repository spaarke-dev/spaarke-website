/**
 * Plan input validation (FR-59: the server validates every save). Returns a
 * clean copy holding only known fields, or throws a PlanInputError naming the
 * field. Messages name paths and rules, never figures.
 */

import { cohorts, INVESTOR_KEYS, validate as validateDrivers, type InvestorInputs } from "@/lib/scenario/investor";
import { INVESTOR_V5_INTEGER_KEYS, INVESTOR_V5_KEYS } from "@/lib/scenario/investor-v5";
import type { BillingTerm, CommercialSection, CostLine, FeeComponent } from "@/lib/scenario/commercial/types";
import { CommercialPatchError, isSectionKey, isV50503Key, patchSection, seedMismatch, splitPatch, validateCommercial } from "./commercial";
import { cohortSchedules, commercialMonths } from "./network";
import {
  HORIZON_MONTHS,
  PLAN_SCHEMA_V2,
  PLAN_SCHEMA_VERSION,
  type CohortOverrideV5,
  type DriverPatch,
  type PlanDriversV5,
  type PlanInputsV1,
  type PlanInputsV2,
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

/** A commercial-mode plan's drivers: every v5 key its section does not hold. */
export const V5_DRIVER_KEYS = INVESTOR_V5_KEYS.filter((k) => !isSectionKey(k) && !isV50503Key(k)) as (keyof PlanDriversV5)[];
const V5_DRIVER_INTEGERS = new Set<string>(INVESTOR_V5_INTEGER_KEYS);
const V5_DRIVER_RATES = ["baselineGrowth", "realization", "reserve", "designRate", "signRate"] as const;

/** The v5 engine's rules for the keys a plan keeps as drivers (investor-v5 validate, less the section's). */
export function validateDriversV5Input(v: unknown, path = "operating.drivers"): PlanDriversV5 {
  const r = rec(v, path);
  const out = {} as PlanDriversV5;
  for (const k of V5_DRIVER_KEYS) {
    const x = r[k];
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0) throw new PlanInputError(`${path}.${k}`, "must be a number from 0");
    if (V5_DRIVER_INTEGERS.has(k) && !Number.isInteger(x)) throw new PlanInputError(`${path}.${k}`, "must be a whole number");
    out[k] = x;
  }
  for (const k of V5_DRIVER_RATES) if (out[k] > 100) throw new PlanInputError(`${path}.${k}`, "exceeds 100%");
  if ([out.launches1, out.launches2, out.launches3, out.launches4, out.launches5].some((n) => n > 1000)) throw new PlanInputError(path, "Launch count exceeds the reference model limit");
  if (out.activationRamp < 1 || out.activationRamp > 60 || out.launchDelay > 60 || out.baseCapacity < 1 || out.capacityIncrement < 1 || out.capacityMode > 1) {
    throw new PlanInputError(path, "Invalid capacity or activation schedule");
  }
  if (out.indirectShare >= 100 || out.partners < 1 || out.targetFirms < 1 || out.firmRevenue <= 0) throw new PlanInputError(path, "Positive denominators and valid rates required");
  return out;
}

const BILLING_TERMS = ["sameMonth", "advance", "arrears"] as const;
const COMPONENT_KINDS = ["base", "option", "overage", "dedicated", "reimbursable", "credit"] as const;
const optNum = (v: unknown, path: string, rule?: Parameters<typeof num>[2]) => (v === undefined ? undefined : num(v, path, rule));
const optText = (v: unknown, path: string) => (v === undefined ? undefined : text(v, path, 80));
const defined = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined)) as T;

function component(v: unknown, path: string): FeeComponent {
  const r = rec(v, path);
  if (typeof r.id !== "string" || !r.id.trim() || r.id.length > 40) throw new PlanInputError(`${path}.id`, "must be a short ID");
  return defined({
    id: r.id,
    kind: oneOf(r.kind, `${path}.kind`, COMPONENT_KINDS),
    label: optText(r.label, `${path}.label`),
    annual: optNum(r.annual, `${path}.annual`),
    includedUnits: optNum(r.includedUnits, `${path}.includedUnits`),
    expectedUnits: optNum(r.expectedUnits, `${path}.expectedUnits`),
    unitRate: optNum(r.unitRate, `${path}.unitRate`),
    loadedCost: optNum(r.loadedCost, `${path}.loadedCost`),
    markup: optNum(r.markup, `${path}.markup`, { max: 1000 }),
    billing: oneOf<BillingTerm>(r.billing, `${path}.billing`, BILLING_TERMS),
    advanceMonths: optNum(r.advanceMonths, `${path}.advanceMonths`, { min: 1, max: 12, int: true }),
    startOffset: optNum(r.startOffset, `${path}.startOffset`, { max: 59, int: true }),
  });
}

function costLine(v: unknown, path: string): CostLine {
  const r = rec(v, path);
  if (typeof r.id !== "string" || !r.id.trim() || r.id.length > 40) throw new PlanInputError(`${path}.id`, "must be a short ID");
  if (r.inFee !== undefined && r.inFee !== false) throw new PlanInputError(`${path}.inFee`, "cost never reads price");
  return defined({
    id: r.id,
    label: text(r.label, `${path}.label`, 80),
    classification: oneOf(r.classification, `${path}.classification`, ["personnel", "technology", "other"] as const),
    driver: oneOf(r.driver, `${path}.driver`, ["fixed", "activation"] as const),
    annual: num(r.annual, `${path}.annual`),
    annualChange: num(r.annualChange, `${path}.annualChange`, { min: Number.NEGATIVE_INFINITY, max: 1000 }),
    startOffset: optNum(r.startOffset, `${path}.startOffset`, { max: 59, int: true }),
    note: r.note === undefined ? undefined : text(r.note, `${path}.note`, 300),
    dedicated: r.dedicated === undefined ? undefined : r.dedicated === true ? true : undefined,
  });
}

/** The commercial section (contract C7), shape first, then the fee, cost and funding rules. */
export function commercialSection(v: unknown, collectionLag: number, path = "commercial"): CommercialSection {
  const r = rec(v, path);
  const pr = rec(r.pricing, `${path}.pricing`);
  const fl = rec(r.floors, `${path}.floors`);
  const fu = rec(r.funding, `${path}.funding`);
  const section: CommercialSection = {
    pricing: {
      basis: oneOf(pr.basis, `${path}.pricing.basis`, ["relative", "catalogue"] as const),
      comparableBaseline: num(pr.comparableBaseline, `${path}.pricing.comparableBaseline`, { min: Number.MIN_VALUE }),
      priceAdjustment: num(pr.priceAdjustment, `${path}.pricing.priceAdjustment`, { min: Number.NEGATIVE_INFINITY, max: 1000 }),
      feeEscalation: num(pr.feeEscalation, `${path}.pricing.feeEscalation`, { min: Number.NEGATIVE_INFINITY, max: 1000 }),
    },
    components: arr(r.components, `${path}.components`, 50).map((x, i) => component(x, `${path}.components[${i}]`)),
    costLines: arr(r.costLines, `${path}.costLines`, 50).map((x, i) => costLine(x, `${path}.costLines[${i}]`)),
    floors: {
      deliveryFloor: pct(fl.deliveryFloor, `${path}.floors.deliveryFloor`),
      resourceFloor: num(fl.resourceFloor, `${path}.floors.resourceFloor`),
      assuranceCost: num(fl.assuranceCost, `${path}.floors.assuranceCost`),
      readinessLag: num(fl.readinessLag, `${path}.floors.readinessLag`, { max: 60, int: true }),
      retirementLag: num(fl.retirementLag, `${path}.floors.retirementLag`, { max: 60, int: true }),
    },
    funding: {
      mode: oneOf(fu.mode, `${path}.funding.mode`, ["fixedSeed", "autoSized"] as const),
      seedAmount: num(fu.seedAmount, `${path}.funding.seedAmount`),
      seedMonth: num(fu.seedMonth, `${path}.funding.seedMonth`, { min: 1, max: HORIZON_MONTHS, int: true }),
      minimumLiquidity: num(fu.minimumLiquidity, `${path}.funding.minimumLiquidity`),
    },
    avoidedInvestment: num(r.avoidedInvestment, `${path}.avoidedInvestment`),
  };
  if (r.assurance !== undefined) {
    const as = rec(r.assurance, `${path}.assurance`);
    section.assurance = {
      requiredCapacity: num(as.requiredCapacity, `${path}.assurance.requiredCapacity`),
      providedCapacity: num(as.providedCapacity, `${path}.assurance.providedCapacity`),
      projected: bool(as.projected, `${path}.assurance.projected`),
      ...(as.qualityBreach !== undefined ? { qualityBreach: bool(as.qualityBreach, `${path}.assurance.qualityBreach`) } : {}),
    };
  }
  try {
    validateCommercial(section, collectionLag);
  } catch (err) {
    throw new PlanInputError(path, (err as Error).message);
  }
  return section;
}

/** Commercial mode: a cohort may change its timing only; price and cost belong to the section. */
function cohortOverrideV5(v: unknown, path: string, seen: Set<number>): CohortOverrideV5 {
  const r = rec(v, path);
  for (const k of ["fee", "initialMargin", "feeDecline", "costDecline"]) {
    if (r[k] !== undefined) throw new PlanInputError(`${path}.${k}`, "is a legacy-mode override; price and cost belong to the commercial section");
  }
  const { cohort, activationRamp, collectionLag, stopMonth } = cohortOverride(r, path, seen);
  return defined({ cohort, activationRamp, collectionLag, stopMonth });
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

/** Whether a dotted path names a number, string or boolean input of the plan. */
function inputAt(inputs: unknown, path: string): boolean {
  if (path.length === 0 || path.length > 200) return false;
  let v: unknown = inputs;
  for (const key of path.split(".")) {
    if (v === null || typeof v !== "object" || !Object.prototype.hasOwnProperty.call(v, key)) return false;
    v = (v as Record<string, unknown>)[key];
  }
  return typeof v === "number" || typeof v === "string" || typeof v === "boolean";
}

/** The plan inputs, checked and cleaned. */
export function validatePlanInputs(raw: unknown): PlanInputs {
  const r = rec(raw, "plan");
  if (r.schemaVersion !== PLAN_SCHEMA_VERSION && r.schemaVersion !== PLAN_SCHEMA_V2) {
    throw new PlanInputError("schemaVersion", `must be ${PLAN_SCHEMA_VERSION} (legacy mode) or ${PLAN_SCHEMA_V2} (commercial mode)`);
  }
  const commercialMode = r.schemaVersion === PLAN_SCHEMA_V2;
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
  const l = rec(op.launches, "operating.launches");
  const mode = oneOf(l.mode, "operating.launches.mode", ["annual", "monthly"] as const);
  const launches: PlanInputs["operating"]["launches"] =
    mode === "annual" ? { mode } : { mode, months: arr(l.months, "operating.launches.months", 5000).map((x, i) => month(x, `operating.launches.months[${i}]`)) };
  const seenCohorts = new Set<number>();
  const signedValue = op.signedValue === undefined ? undefined : series(op.signedValue, "operating.signedValue");
  let operating: PlanInputsV1["operating"] | undefined;
  let operatingV5: PlanInputsV2["operating"] | undefined;
  let commercial: CommercialSection | undefined;
  if (commercialMode) {
    const drivers = validateDriversV5Input(op.drivers);
    if (op.deliverySplit !== undefined) throw new PlanInputError("operating.deliverySplit", "is legacy mode only; cost lines belong to the commercial section");
    const cohortOverrides = arr(op.cohortOverrides, "operating.cohortOverrides").map((x, i) => cohortOverrideV5(x, `operating.cohortOverrides[${i}]`, seenCohorts));
    operatingV5 = { drivers, launches, cohortOverrides, ...(signedValue ? { signedValue } : {}) };
    commercial = commercialSection(r.commercial, drivers.collectionLag);
    if (drivers.partnerProfit + commercial.pricing.comparableBaseline > drivers.firmRevenue) {
      throw new PlanInputError("commercial.pricing.comparableBaseline", "Partner profit plus the comparable baseline exceeds firm revenue");
    }
  } else {
    if (r.commercial !== undefined) throw new PlanInputError("commercial", "needs schema version 2");
    const drivers = validateDriversInput(op.drivers);
    const cohortOverrides = arr(op.cohortOverrides, "operating.cohortOverrides").map((x, i) => cohortOverride(x, `operating.cohortOverrides[${i}]`, seenCohorts));
    operating = {
      drivers,
      launches,
      cohortOverrides,
      deliverySplit: shares(op.deliverySplit, "operating.deliverySplit", ["personnel", "technology", "other"] as const),
    };
    if (signedValue) operating.signedValue = signedValue;
    // Overrides must name launched cohorts, and their terms must hold together.
    try {
      cohorts(drivers, cohortSchedules({ operating } as PlanInputsV1));
    } catch (err) {
      throw new PlanInputError("operating.cohortOverrides", (err as Error).message);
    }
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

  const common = {
    currency: "USD" as const,
    unit: "USD_K" as const,
    horizonMonths: HORIZON_MONTHS as typeof HORIZON_MONTHS,
    fiscalStart,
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
  if (!commercialMode) return { schemaVersion: PLAN_SCHEMA_VERSION, operating: operating!, ...common };
  const v2: PlanInputsV2 = { schemaVersion: PLAN_SCHEMA_V2, operating: operatingV5!, commercial: commercial!, ...common, illustrative: [] };
  const mismatch = seedMismatch(financing.events, commercial!.funding);
  if (mismatch) throw new PlanInputError(`financing.events[${mismatch[0]}].${mismatch[1]}`, mismatch[2]);
  // Illustrative flags name inputs of this plan, once each.
  const flagged = arr(r.illustrative, "illustrative", 200).map((x, i) => {
    if (typeof x !== "string" || !inputAt(v2, x)) throw new PlanInputError(`illustrative[${i}]`, "must name an input of this plan");
    return x;
  });
  if (new Set(flagged).size !== flagged.length) throw new PlanInputError("illustrative", "names an input twice");
  v2.illustrative = flagged;
  // Overrides must name launched cohorts and keep their timing in range.
  try {
    commercialMonths(v2);
  } catch (err) {
    throw new PlanInputError("operating.cohortOverrides", (err as Error).message.replace(/^Network schedule: /, ""));
  }
  return v2;
}

/**
 * Named scenarios: a patch over the drivers, checked against them. Pass a
 * legacy-mode plan's drivers, or a plan's inputs: a commercial-mode patch may
 * also change section keys, applied to the section and checked there.
 */
export function validateScenarios(raw: unknown, against: InvestorInputs | PlanInputs): PlanScenario[] {
  const plan = "schemaVersion" in against ? against : null;
  const v5 = plan?.schemaVersion === PLAN_SCHEMA_V2 ? (plan as PlanInputsV2) : null;
  const drivers = plan ? plan.operating.drivers : (against as InvestorInputs);
  const keys = new Set<string>(v5 ? INVESTOR_V5_KEYS.filter((k) => !isV50503Key(k)) : INVESTOR_KEYS);
  const seen = new Set<string>();
  const list = arr(raw, "scenarios", 20).map((x, i) => {
    const r = rec(x, `scenarios[${i}]`);
    const patch = rec(r.drivers, `scenarios[${i}].drivers`);
    const clean: DriverPatch = {};
    for (const [k, val] of Object.entries(patch)) {
      if (!keys.has(k)) throw new PlanInputError(`scenarios[${i}].drivers.${k}`, "is not an assumption");
      // v5 patches may be signed (price adjustment, escalation, cost decline); the section's rules check them.
      clean[k as keyof DriverPatch] = num(val, `scenarios[${i}].drivers.${k}`, v5 ? { min: Number.NEGATIVE_INFINITY } : {});
    }
    if (v5) {
      const split = splitPatch(clean);
      validateDriversV5Input({ ...v5.operating.drivers, ...split.drivers }, `scenarios[${i}].drivers`);
      try {
        validateCommercial(patchSection(v5.commercial, split.section), { ...v5.operating.drivers, ...split.drivers }.collectionLag);
      } catch (err) {
        const key = err instanceof CommercialPatchError ? `.${err.key}` : "";
        throw new PlanInputError(`scenarios[${i}].drivers${key}`, (err as Error).message);
      }
    } else {
      validateDriversInput({ ...drivers, ...clean }, `scenarios[${i}].drivers`);
    }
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
