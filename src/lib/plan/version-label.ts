/**
 * The version line under a plan's name (Ralph, 2026-12-12): the engine that
 * calculates it and the model (assumption set) it was seeded from, as
 * "Engine v05.02 | Model v05.01". Server only: it reads the set's own release.
 */
import { currentSet, type SetEngine } from "@/lib/scenario/assumption-sets";
import { engineLabel } from "@/lib/scenario/versions";
import type { PlanRecord } from "./types";

export async function planVersionLabel(record: Pick<PlanRecord, "operatingEngineVersion" | "seed">): Promise<string> {
  const engine = engineLabel(record.operatingEngineVersion);
  const seed = record.seed;
  if (seed.kind === "reference") return `${engine} | Model v06 reference (locked)`;
  if (seed.kind === "plan") return `${engine} | Started from plan ${seed.planId}, version ${seed.version}`;
  // The set the plan was seeded from: its release when it is still the current set, else its version string.
  const setEngine: SetEngine = seed.engine === "investor-v5" ? "investor-v5" : "investor";
  const set = await currentSet(seed.program, setEngine).catch(() => null);
  const model = set && set.version === seed.version && set.modelVersion ? `Model v${set.modelVersion}` : `Model ${seed.version}`;
  return `${engine} | ${model}`;
}
