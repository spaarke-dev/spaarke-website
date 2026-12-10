/**
 * Plan sensitivities and comparability (BP-01 FR-57, task 049). Each case is
 * a full recompute of the selected plan and scenario on the same engine,
 * reported as deltas from that plan, never from hard-coded legacy figures.
 * The cases are the investor engine's own (`sensitivityCases`); in the
 * detailed budget the central-budget case raises the positions' base
 * salaries, since the legacy direct budget is not used there.
 */
import { INVESTOR_ENGINE_VERSION, sensitivityCases } from "@/lib/scenario/investor";
import { calculatePlan } from "./engine";
import { scenarioDrivers } from "./network";
import { PLAN_ENGINE_VERSION, type PlanInputs, type PlanResult, type PlanScenario } from "./types";

export class ComparabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ComparabilityError";
  }
}

/** Results compare only on one plan engine and one operating engine. */
export function assertComparable(results: Pick<PlanResult, "engineVersion" | "operatingEngineVersion">[]): void {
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
  assertComparable([base, { engineVersion: PLAN_ENGINE_VERSION, operatingEngineVersion: INVESTOR_ENGINE_VERSION }]);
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
    const f = x.funding;
    const b = base.funding;
    return {
      label,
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
  });
}
