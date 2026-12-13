/**
 * Seeding a management plan from the approved investor assumption set
 * (FR-51, FR-53). Pure: the caller loads the set. The seed reproduces the
 * set's central budget in Years 1 and 2 exactly: roles and expense lines
 * from the set's reference tables, payroll burden as its own rate, and the
 * remaining difference as an explicit reference adjustment line.
 */

import { central, network, type InvestorInputs } from "@/lib/scenario/investor";
import { network as networkV5, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";
import type { AssumptionSet, ReferenceTables } from "@/lib/scenario/assumption-sets";
import { CommercialPatchError, isV50503Key, patchSection, splitPatch, splitV5Inputs } from "./commercial";
import {
  AUTO_EVENT_ID,
  HORIZON_MONTHS,
  SEED_EVENT_ID,
  PLAN_SCHEMA_V2,
  PLAN_SCHEMA_VERSION,
  type ExpenseLine,
  type OperatingPlan,
  type PlanInputs,
  type PlanInputsV1,
  type PlanInputsV2,
  type SharedDrivers,
  type PlanScenario,
  type PlanningWarning,
  type Role,
} from "./types";

export type Seeded = { inputs: PlanInputs; scenarios: PlanScenario[]; warnings: PlanningWarning[] };

/** A role row that is a nonpayroll budget (the reference lists marketing beside the positions). */
const NONPAYROLL_ROLE = /marketing|nonpayroll|non-payroll/i;
/** The indirect row that is payroll burden; it becomes the burden rate, never an expense line. */
const BURDEN_ROW = /payroll|benefit/i;

const slug = (s: string, fallback: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30) || fallback;

function uniqueId(base: string, used: Set<string>): string {
  let idv = base;
  for (let n = 2; used.has(idv); n++) idv = `${base.slice(0, 36)}-${n}`;
  used.add(idv);
  return idv;
}

/** Delivery cost split from the drivers: labor and technology as shares of total delivery cost. */
export function deliverySplitFrom(a: InvestorInputs): OperatingPlan["deliverySplit"] {
  const delivery = 100 - a.initialMargin;
  if (delivery <= 0) return { personnel: 0, technology: 0, other: 100 };
  const personnel = (a.directLaborShare / delivery) * 100;
  const technology = (a.techShare / delivery) * 100;
  return { personnel, technology, other: 100 - personnel - technology };
}

function seedBudget(a: SharedDrivers, reference: ReferenceTables | undefined, warnings: PlanningWarning[]): PlanInputs["centralBudget"] {
  const legacy = central(a as InvestorInputs); // central() reads the shared budget keys only
  if (!reference || (reference.roles.length === 0 && reference.indirect.length === 0)) {
    warnings.push({ code: "seed.no-reference", message: "The set has no role or expense tables, so the plan starts on the legacy aggregate budget." });
    return { mode: "legacy-aggregate", burdenPct: 0, roles: [], expenses: [], unallocatedGrowth: a.centralGrowth, referenceAdjustment: [0, 0, 0, 0, 0] };
  }
  const ids = new Set<string>();
  const roles: Role[] = [];
  const expenses: ExpenseLine[] = [];
  for (const [title, team, y1, y2] of reference.roles) {
    if (NONPAYROLL_ROLE.test(title)) {
      expenses.push({
        id: uniqueId(slug(title, "expense"), ids),
        label: title,
        function: team || "General",
        category: "marketing",
        startMonth: 1,
        endMonth: null,
        amounts: { kind: "annual", byYear: [y1, y2] },
        growth: 0,
        paymentLag: 0,
      });
      continue;
    }
    if (y1 <= 0 && y2 <= 0) continue;
    roles.push({
      id: uniqueId(slug(title, "role"), ids),
      title,
      function: team || "General",
      // Positions from Year 1 start in month 1; those added in Year 2 in month 13.
      startMonth: y1 > 0 ? 1 : 13,
      endMonth: null,
      fte: 1,
      baseSalary: y1 > 0 ? y1 : y2,
      annualIncrease: y1 > 0 && y2 > y1 ? ((y2 - y1) / y1) * 100 : 0,
    });
  }
  const salary = (year: 0 | 1) => reference.roles.filter(([t]) => !NONPAYROLL_ROLE.test(t)).reduce((s, r) => s + (year === 0 ? r[2] : r[3]), 0);
  let burdenPct = 0;
  let burden: [number, number] = [0, 0];
  for (const [label, y1, y2] of reference.indirect) {
    if (BURDEN_ROW.test(label)) {
      burden = [burden[0] + y1, burden[1] + y2];
      continue;
    }
    expenses.push({
      id: uniqueId(slug(label, "expense"), ids),
      label,
      function: "General",
      category: slug(label, "expense"),
      startMonth: 1,
      endMonth: null,
      amounts: { kind: "annual", byYear: [y1, y2] },
      growth: 0,
      paymentLag: 0,
    });
  }
  if (salary(0) > 0) burdenPct = (burden[0] / salary(0)) * 100;
  if (burdenPct === 0) warnings.push({ code: "seed.no-burden", message: "No payroll burden row was found; the burden rate starts at zero." });

  // What the seeded lines add up to in Years 1 and 2, against the legacy totals.
  const seeded = (year: 0 | 1) =>
    salary(year) * (1 + burdenPct / 100) + expenses.reduce((s, e) => s + (e.amounts.kind === "annual" ? (e.amounts.byYear[year] ?? e.amounts.byYear.at(-1)!) : 0), 0);
  const referenceAdjustment = [legacy[0].total - seeded(0), legacy[1].total - seeded(1), 0, 0, 0];
  if (Math.abs(referenceAdjustment[0]) > 1 || Math.abs(referenceAdjustment[1]) > 1) {
    warnings.push({ code: "seed.large-adjustment", message: "The role and expense tables differ from the set's budget by more than $1K; review the adjustment line." });
  }
  return { mode: "detailed", burdenPct, roles, expenses, unallocatedGrowth: a.centralGrowth, referenceAdjustment };
}

function scenarioKind(id: string, label: string): PlanScenario["kind"] {
  const s = `${id} ${label}`.toLowerCase();
  if (/conservative|downside/.test(s)) return "downside";
  if (/accelerated|aggressive|upside/.test(s)) return "accelerated";
  return "custom";
}

/** A plan seeded from the approved investor set. */
export function seedFromSet(set: Pick<AssumptionSet<InvestorInputs>, "inputs" | "presets" | "reference">): Seeded {
  const a = set.inputs;
  const warnings: PlanningWarning[] = [];
  const inputs: PlanInputsV1 = {
    schemaVersion: PLAN_SCHEMA_VERSION,
    currency: "USD",
    unit: "USD_K",
    horizonMonths: HORIZON_MONTHS,
    fiscalStart: null,
    operating: { drivers: { ...a }, launches: { mode: "annual" }, cohortOverrides: [], deliverySplit: deliverySplitFrom(a) },
    centralBudget: seedBudget(a, set.reference, warnings),
    // The legacy launch expense is one figure per launch; its split is a planning choice.
    launchCosts: { categories: { setup: 100, transition: 0, migration: 0 } },
    // The legacy cash model pays costs in the month they occur.
    workingCapital: { payableLag: { delivery: 0, nonpayroll: 0, launch: 0 }, otherWCRelease: { mode: "permanent" } },
    capex: { policyApproved: false, events: [] },
    tax: { enabled: false, reviewed: false, ratePct: 0, lossCarryforward: true, paymentMonths: [] },
    // One proposed equity event in month 1 at the lab's own 24-month raise
    // estimate; finance replaces it with the decided round before approval.
    financing: {
      events: [{ id: "initial-equity", label: "Initial equity (proposed)", month: 1, instrument: "equity", proceeds: network(a).raise, issuanceCosts: 0, status: "proposed", included: true }],
      distributions: [],
    },
    openingBalances: null,
    reserve: { kind: "percent-of-peak", pct: a.reserve },
    policies: { revenueBasis: "unresolved", issuanceCosts: "reduce-paid-in" },
  };
  warnings.push(
    { code: "seed.opening-balances", message: "Opening balances are not set; the plan uses zeros until finance supplies them." },
    { code: "seed.financing", message: "The initial equity is a proposed event at the lab's 24-month raise estimate. Confirm its amount and status against the decided round before approval." },
  );
  const used = new Set<string>(["base"]);
  const scenarios: PlanScenario[] = [{ id: "base", label: "Standard", kind: "base", drivers: {} }];
  for (const p of set.presets ?? []) {
    if (p.id === "base") continue;
    scenarios.push({ id: uniqueId(slug(p.id, "scenario"), used), label: p.label, kind: scenarioKind(p.id, p.label), drivers: { ...p.inputs } });
  }
  return { inputs, scenarios, warnings };
}

/**
 * A commercial-mode plan seeded from an approved investor-v5 set (BP-02
 * FR-78, task 083): the set's inputs split into drivers and the commercial
 * section, the same budget seeding as legacy mode, and one proposed funding
 * event from the set's funding choice. Presets become scenarios; a preset the
 * section cannot take as a patch is left out with a warning.
 */
export function seedFromV5Set(set: Pick<AssumptionSet<InvestorV5Inputs>, "inputs" | "presets" | "reference" | "defaultPreset">): Seeded {
  const a = set.inputs;
  const split = splitV5Inputs(a);
  const drivers = split.drivers;
  // Release 2 (task 092): capacity starts unset (adequate) and readiness projected until operations supply evidence.
  const commercial = { ...split.commercial, assurance: { requiredCapacity: 0, providedCapacity: 0, projected: true, qualityBreach: false } };
  const warnings: PlanningWarning[] = [];
  const funding = networkV5(a).funding;
  const event =
    commercial.funding.mode === "fixedSeed"
      ? { id: SEED_EVENT_ID, label: "Seed (proposed)", month: commercial.funding.seedMonth, proceeds: commercial.funding.seedAmount }
      : { id: AUTO_EVENT_ID, label: "Initial equity (proposed)", month: 1, proceeds: funding.autoRaise24 };
  const inputs: PlanInputsV2 = {
    schemaVersion: PLAN_SCHEMA_V2,
    currency: "USD",
    unit: "USD_K",
    horizonMonths: HORIZON_MONTHS,
    fiscalStart: null,
    operating: { drivers, launches: { mode: "annual" }, cohortOverrides: [] },
    commercial,
    centralBudget: seedBudget(drivers, set.reference, warnings),
    launchCosts: { categories: { setup: 100, transition: 0, migration: 0 } },
    workingCapital: { payableLag: { delivery: 0, nonpayroll: 0, launch: 0 }, otherWCRelease: { mode: "permanent" } },
    capex: { policyApproved: false, events: [] },
    tax: { enabled: false, reviewed: false, ratePct: 0, lossCarryforward: true, paymentMonths: [] },
    financing: { events: [{ ...event, instrument: "equity", issuanceCosts: 0, status: "proposed", included: true }], distributions: [] },
    openingBalances: null,
    reserve: { kind: "percent-of-peak", pct: drivers.reserve },
    policies: { revenueBasis: "unresolved", issuanceCosts: "reduce-paid-in" },
    illustrative: [],
  };
  warnings.push(
    { code: "seed.opening-balances", message: "Opening balances are not set; the plan uses zeros until finance supplies them." },
    {
      code: "seed.financing",
      message:
        commercial.funding.mode === "fixedSeed"
          ? "The seed is a proposed event at the set's fixed seed. Confirm its amount, month and status against the decided round before approval."
          : "The initial equity is a proposed event at the auto-sized 24-month raise. Confirm its amount and status against the decided round before approval.",
    },
  );
  const used = new Set<string>(["base"]);
  const scenarios: PlanScenario[] = [{ id: "base", label: "Standard", kind: "base", drivers: {} }];
  for (const p of set.presets ?? []) {
    if (p.id === "base") continue;
    const patch = { ...p.inputs } as PlanScenario["drivers"];
    const analysis = Object.keys(patch).find(isV50503Key);
    if (analysis) {
      warnings.push({ code: "seed.preset-skipped", message: `A preset changes ${analysis}, an investor analysis input that plans do not carry.` });
      continue;
    }
    try {
      patchSection(commercial, splitPatch(patch).section);
    } catch (err) {
      if (!(err instanceof CommercialPatchError)) throw err;
      warnings.push({ code: "seed.preset-skipped", message: `A preset changes ${err.key}, which a plan scenario cannot patch; edit the commercial section for it instead.` });
      continue;
    }
    scenarios.push({ id: uniqueId(slug(p.id, "scenario"), used), label: p.label, kind: scenarioKind(p.id, p.label), drivers: patch });
  }
  return { inputs, scenarios, warnings };
}
