import { currentSet } from "@/lib/scenario/assumption-sets";
import { INVESTOR_ENGINE_VERSION, type InvestorInputs } from "@/lib/scenario/investor";
import { seedFromSet } from "./seed";
import { getPlan, PlanStoreError, REFERENCE_PLAN_ID } from "./store";
import type { PlanInputs, PlanScenario, PlanningWarning, Seed } from "./types";

/**
 * Where a new plan starts (FR-51): the approved investor assumption set (the
 * default, as the Scenario Lab and the deck use it), the locked reference,
 * or a version of another plan.
 */
export type PlanSource =
  | { kind: "assumption-set"; program: string }
  | { kind: "reference" }
  | { kind: "plan"; planId: string; version?: number };

export type SeededPlan = { seed: Seed; inputs: PlanInputs; scenarios: PlanScenario[]; warnings: PlanningWarning[] };

const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function parseSource(raw: unknown): PlanSource {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (r.kind === "assumption-set" && typeof r.program === "string" && PROGRAM_RE.test(r.program)) return { kind: r.kind, program: r.program };
  if (r.kind === "reference") return { kind: r.kind };
  if (r.kind === "plan" && typeof r.planId === "string") {
    if (r.version !== undefined && (typeof r.version !== "number" || !Number.isInteger(r.version) || r.version < 1)) {
      throw new PlanStoreError("INVALID", "A plan version is a whole number from 1", 400);
    }
    return { kind: r.kind, planId: r.planId, ...(typeof r.version === "number" ? { version: r.version } : {}) };
  }
  throw new PlanStoreError("INVALID", "Start from the approved assumptions, the reference or another plan", 400);
}

export async function seedPlan(source: PlanSource): Promise<SeededPlan> {
  if (source.kind === "assumption-set") {
    const set = await currentSet<InvestorInputs>(source.program, "investor");
    if (!set || set.engineVersion !== INVESTOR_ENGINE_VERSION) {
      throw new PlanStoreError("NO_SOURCE", "The approved assumption set for that program is not published", 409);
    }
    return { seed: { kind: "assumption-set", program: source.program, version: set.version }, ...seedFromSet(set) };
  }
  if (source.kind === "reference") {
    let ref;
    try {
      ref = await getPlan(REFERENCE_PLAN_ID);
    } catch (err) {
      if (err instanceof PlanStoreError && err.code === "NOT_FOUND") throw new PlanStoreError("NO_SOURCE", "The historical reference is not uploaded yet", 409);
      throw err;
    }
    return { seed: { kind: "reference", id: REFERENCE_PLAN_ID, version: String(ref.record.version) }, inputs: ref.inputs, scenarios: ref.record.scenarios, warnings: [] };
  }
  const from = await getPlan(source.planId, source.version);
  return { seed: { kind: "plan", planId: source.planId, version: from.record.version }, inputs: from.inputs, scenarios: from.record.scenarios, warnings: [] };
}
