/**
 * Comparing plans (BP-01 FR-57, FR-61; task 055). Both sides are
 * recalculated on the current engine; a saved version from another engine
 * version is refused, since its figures would no longer be the ones saved.
 *
 * The variance bridge walks from the compared plan to this one, applying one
 * group of changes at a time and recalculating after each. The steps add up
 * to the total difference by construction. A different order would split it
 * differently, so the bridge shows timing and driver changes, never causal
 * attribution.
 */

import { INVESTOR_KEYS } from "@/lib/scenario/investor";
import { calculatePlan } from "./engine";
import { getAt, setAt } from "./edit";
import { effectiveCommercial } from "./commercial";
import { scenarioDrivers } from "./network";
import { assertComparable, ComparabilityError } from "./sensitivities";
import { PLAN_COMMERCIAL_ENGINE, PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, PLAN_SCHEMA_V2, operatingEngineOf, type AccountId, type PlanInputs, type PlanResult, type PlanScenario } from "./types";

export { ComparabilityError };

type Result = Pick<PlanResult, "statements" | "funding">;

/** Inputs with the scenario's driver patch applied, so a side is one set of inputs. */
export function effectiveInputs(inputs: PlanInputs, scenario?: PlanScenario): PlanInputs {
  if (!scenario || Object.keys(scenario.drivers).length === 0) return inputs;
  const copy = structuredClone(inputs);
  if (copy.schemaVersion === PLAN_SCHEMA_V2) {
    const run = effectiveCommercial(copy, scenario);
    copy.operating.drivers = run.drivers;
    copy.commercial = run.commercial;
  } else {
    copy.operating.drivers = scenarioDrivers(copy, scenario);
  }
  return copy;
}

/** A saved version compares only if it was saved on the current plan engine and a current operating engine (legacy or commercial). */
export function assertCurrentEngine(saved: { engineVersion: string; operatingEngineVersion: string }, name: string): void {
  try {
    const engine = saved.operatingEngineVersion === PLAN_COMMERCIAL_ENGINE ? PLAN_COMMERCIAL_ENGINE : PLAN_OPERATING_ENGINE;
    assertComparable([{ engineVersion: PLAN_ENGINE_VERSION, operatingEngineVersion: engine }, saved]);
  } catch {
    throw new ComparabilityError(`${name} was saved on another engine version, so its figures cannot be compared with this plan's. Recalculate it on the current engine by saving it again first.`);
  }
}

/** True when both plans run on the same operating engine: legacy with legacy, commercial with commercial. */
export const sameMode = (a: PlanInputs, b: PlanInputs): boolean => operatingEngineOf(a) === operatingEngineOf(b);

/** Comparisons and bridges refuse plans on different engines (BP-02 FR-78): their figures rest on different commercial models. */
export function assertSameMode(a: PlanInputs, b: PlanInputs, name: string): void {
  if (!sameMode(a, b)) {
    throw new ComparabilityError(`${name} runs on the ${isLegacy(b) ? "legacy" : "commercial"} model and this plan on the ${isLegacy(a) ? "legacy" : "commercial"} model, so their figures cannot be compared.`);
  }
}
const isLegacy = (p: PlanInputs) => operatingEngineOf(p) === PLAN_OPERATING_ENGINE;

const sum = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
const yearValue = (r: Result, y: number, id: AccountId) => r.statements.years[y].values[id];

export type Measure = { id: string; label: string; value: (r: Result) => number; kind: "money" | "month" };

export const MEASURES: Measure[] = [
  { id: "rev5", label: "Year 5 revenue", value: (r) => yearValue(r, 4, "pl.revenue.external"), kind: "money" },
  { id: "ebitda5", label: "Year 5 EBITDA", value: (r) => yearValue(r, 4, "pl.ebitda"), kind: "money" },
  { id: "ebitdaTotal", label: "Five-year EBITDA", value: (r) => sum(r.statements.years.map((y) => y.values["pl.ebitda"])), kind: "money" },
  { id: "netIncomeTotal", label: "Five-year net income", value: (r) => sum(r.statements.years.map((y) => y.values["pl.netIncome"])), kind: "money" },
  { id: "req24", label: "24-month requirement, with reserve", value: (r) => r.funding.requirement24, kind: "money" },
  { id: "req60", label: "60-month requirement, with reserve", value: (r) => r.funding.requirement60, kind: "money" },
  { id: "trough", label: "Lowest cash", value: (r) => r.funding.troughCash, kind: "money" },
  { id: "gap", label: "Still to fund to keep the reserve", value: (r) => r.funding.restoreReserve, kind: "money" },
  { id: "cash60", label: "Closing cash, month 60", value: (r) => r.funding.cashAfterFunding[59], kind: "money" },
];

export type HeadlineRow = { id: string; label: string; plan: number; compared: number; difference: number };

export function headlines(plan: Result, compared: Result): HeadlineRow[] {
  return MEASURES.map((m) => {
    const a = m.value(plan);
    const b = m.value(compared);
    return { id: m.id, label: m.label, plan: a, compared: b, difference: a - b };
  });
}

const drivers = (...keys: string[]) => keys.map((k) => `operating.drivers.${k}`);

/** The bridge's groups, in order. Anything they miss lands in the last step. */
export const BRIDGE_STEPS: { label: string; paths: string[] }[] = [
  { label: "Launch timing", paths: ["operating.launches", ...drivers("launches1", "launches2", "launches3", "launches4", "launches5", "launchDelay")] },
  { label: "Fees and service maturity", paths: ["commercial", "operating.deliverySplit", "operating.cohortOverrides", "operating.signedValue", ...drivers("transferable", "discount", "feeDecline", "initialMargin", "costDecline", "activationRamp", "deliveryFloor")] },
  { label: "Central budget", paths: ["centralBudget", ...drivers("direct1", "direct2", "indirectShare", "centralGrowth", "capacityMode", "baseCapacity", "capacityIncrement", "capacityCost")] },
  { label: "Launch cost and working capital", paths: ["launchCosts", "workingCapital", ...drivers("launchExpense", "otherWorkingCapital", "collectionLag")] },
  { label: "Capex and tax", paths: ["capex", "tax"] },
  { label: "Financing, reserve and opening balances", paths: ["financing", "reserve", "openingBalances", "policies", "fiscalStart"] },
];

export type BridgeStep = { label: string; delta: number; /** Groups that could not be calculated alone and are shown with this one. */ with: string[] };
export type Bridge = { start: number; end: number; steps: BridgeStep[]; total: number };

export function varianceBridge(from: PlanInputs, to: PlanInputs, measure: Measure): Bridge {
  assertSameMode(to, from, "The compared plan");
  const calc = (p: PlanInputs) => measure.value(calculatePlan(p, undefined, "compare"));
  const start = calc(from);
  const end = calc(to);
  const steps: BridgeStep[] = [];
  let current = from;
  let value = start;
  let pending: string[] = [];
  for (const step of BRIDGE_STEPS) {
    let next = current;
    for (const path of step.paths) {
      const target = getAt(to, path);
      // Optional inputs missing on the target side are removed.
      next = target === undefined ? removeAt(next, path) : setAt(next, path, structuredClone(target));
    }
    let v: number;
    try {
      v = calc(next);
    } catch {
      // This group alone breaks a rule that holds across groups; carry it into the next step.
      pending = [...pending, step.label];
      current = next;
      continue;
    }
    steps.push({ label: step.label, delta: v - value, with: pending });
    pending = [];
    current = next;
    value = v;
  }
  // Whatever the groups did not cover (and any carried group) closes the bridge exactly.
  steps.push({ label: "Other inputs", delta: end - value, with: pending });
  return { start, end, steps, total: end - start };
}

function removeAt(inputs: PlanInputs, path: string): PlanInputs {
  if (getAt(inputs, path) === undefined) return inputs;
  const copy = structuredClone(inputs);
  const keys = path.split(".");
  let v: Record<string, unknown> = copy as unknown as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) v = v[k] as Record<string, unknown>;
  delete v[keys[keys.length - 1]];
  return copy;
}

/** Every driver key the bridge's groups name, so tests can see what falls to "Other inputs". */
export const BRIDGED_DRIVERS = new Set(BRIDGE_STEPS.flatMap((s) => s.paths).filter((p) => p.startsWith("operating.drivers.")).map((p) => p.slice("operating.drivers.".length)));
export const UNBRIDGED_DRIVERS = INVESTOR_KEYS.filter((k) => !BRIDGED_DRIVERS.has(k));
