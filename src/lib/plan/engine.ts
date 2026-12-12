/**
 * The plan engine's one entry point (BP-01): schedules, statements, checks
 * and funding as one immutable result that every view, report and export
 * reads. Pure; the caller supplies the input hash (hash.ts is server only).
 */
import { fundingSummary } from "./funding";
import { providerFor } from "./network";
import { calculateStatements } from "./statements";
import { PLAN_ENGINE_VERSION, type OperatingProvider, type PlanInputs, type PlanResult, type PlanScenario } from "./types";

export function calculatePlan(inputs: PlanInputs, scenario: PlanScenario | undefined, inputHash: string, provider: OperatingProvider = providerFor(inputs)): PlanResult {
  const st = calculateStatements(inputs, scenario, provider);
  const { funding, warnings } = fundingSummary(inputs, st, scenario);
  const result: PlanResult = {
    engineVersion: PLAN_ENGINE_VERSION,
    operatingEngineVersion: provider.engineVersion,
    inputHash,
    scenarioId: scenario?.id ?? null,
    operating: st.operating,
    schedules: st.results,
    statements: st.statements,
    funding,
    checks: st.checks,
    warnings: [...st.warnings, ...warnings],
  };
  return deepFreeze(result);
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}
