/**
 * Plan sensitivities and comparability (BP-01 FR-57, task 049). Each case is
 * a full recompute of the selected plan and scenario on the same engine,
 * reported as deltas from that plan, never from hard-coded legacy figures.
 * The cases are the investor engine's own (`sensitivityCases`); in the
 * detailed budget the central-budget case raises the positions' base
 * salaries, since the legacy direct budget is not used there.
 */
import { sensitivityCases } from "@/lib/scenario/investor";
import { commercialCases, effectiveCommercial } from "./commercial";
import { calculatePlan } from "./engine";
import { scenarioDrivers } from "./network";
import { PLAN_ENGINE_VERSION, isCommercial, operatingEngineOf, type PlanInputs, type PlanInputsV2, type PlanResult, type PlanScenario } from "./types";

export class ComparabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ComparabilityError";
  }
}

/** Results compare only on one plan engine and one operating engine. */
export function assertComparable(results: { engineVersion: string; operatingEngineVersion: string }[]): void {
  const [first, ...rest] = results;
  if (!first) return;
  for (const r of rest) {
    if (r.engineVersion !== first.engineVersion || r.operatingEngineVersion !== first.operatingEngineVersion) {
      throw new ComparabilityError("Results from different engine versions cannot be compared; recalculate them on the current engine.");
    }
  }
}

export type PlanSensitivity = {
  label: string;
  /** Null when the patched inputs are outside the engine's ranges. */
  result: {
    requirement24: number;
    requirement60: number;
    troughCash: number;
    troughMonth: number;
    restoreReserve: number;
    delta24: number;
    delta60: number;
    deltaTrough: number;
    deltaRestore: number;
  } | null;
  note?: string;
};

/** The base needs only its engine versions, input hash and funding measures, so a result without schedules will do. */
export type SensitivityBase = Pick<PlanResult, "engineVersion" | "operatingEngineVersion" | "inputHash" | "funding">;

export function planSensitivities(inputs: PlanInputs, scenario: PlanScenario | undefined, base: SensitivityBase): PlanSensitivity[] {
  assertComparable([base, { engineVersion: PLAN_ENGINE_VERSION, operatingEngineVersion: operatingEngineOf(inputs) }]);
  if (isCommercial(inputs)) return commercialSensitivities(inputs, scenario, base);
  const drivers = scenarioDrivers(inputs, scenario);
  const detailed = inputs.centralBudget.mode === "detailed";
  return sensitivityCases(drivers).map(([label, patch]) => {
    let plan = inputs;
    let note: string | undefined;
    if (detailed && ("direct1" in patch || "direct2" in patch)) {
      plan = structuredClone(inputs);
      for (const r of plan.centralBudget.roles) r.baseSalary *= 1.15;
      note = "In the detailed budget this raises every position's base salary by 15%; burden follows.";
    }
    const patched: PlanScenario = { id: scenario?.id ?? "base", label: scenario?.label ?? "Base", kind: scenario?.kind ?? "base", drivers: { ...(scenario?.drivers ?? {}), ...patch } };
    let x: PlanResult;
    try {
      x = calculatePlan(plan, patched, base.inputHash);
    } catch {
      return { label, result: null, note: "The patched inputs fall outside the engine's ranges." };
    }
    return { label, ...delta(x, base, note) };
  });
}

function delta(x: PlanResult, base: SensitivityBase, note?: string): Omit<PlanSensitivity, "label"> {
  const f = x.funding;
  const b = base.funding;
  return {
    result: {
      requirement24: f.requirement24,
      requirement60: f.requirement60,
      troughCash: f.troughCash,
      troughMonth: f.troughMonth,
      restoreReserve: f.restoreReserve,
      delta24: f.requirement24 - b.requirement24,
      delta60: f.requirement60 - b.requirement60,
      deltaTrough: f.troughCash - b.troughCash,
      deltaRestore: f.restoreReserve - b.restoreReserve,
    },
    ...(note ? { note } : {}),
  };
}

/**
 * Commercial mode: the investor-v5 cases (contract C6) applied to the run's
 * drivers and commercial section, each a full recompute. Funding events are
 * the plan's own, so a case never changes the seed.
 */
function commercialSensitivities(inputs: PlanInputsV2, scenario: PlanScenario | undefined, base: SensitivityBase): PlanSensitivity[] {
  const run = effectiveCommercial(inputs, scenario);
  const detailed = inputs.centralBudget.mode === "detailed";
  return commercialCases().map(([label, apply]) => {
    const next = apply(run);
    let note: string | undefined;
    const plan: PlanInputsV2 = structuredClone({ ...inputs, operating: { ...inputs.operating, drivers: next.drivers }, commercial: next.commercial });
    if (detailed && (next.drivers.direct1 !== run.drivers.direct1 || next.drivers.direct2 !== run.drivers.direct2)) {
      for (const r of plan.centralBudget.roles) r.baseSalary *= 1.15;
      note = "In the detailed budget this raises every position's base salary by 15%; burden follows.";
    }
    let x: PlanResult;
    try {
      x = calculatePlan(plan, undefined, base.inputHash);
    } catch {
      return { label, result: null, note: "The changed inputs fall outside the engine's ranges." };
    }
    return { label, ...delta(x, base, note) };
  });
}
