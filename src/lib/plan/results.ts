/**
 * The result set every report and export reads (BP-01 FR-58; task 056).
 * Server only: the server recalculates the saved inputs itself and never
 * takes a figure from the browser.
 *
 * Each plan result is stored once, by a hash of the engine versions, the
 * saved inputs and the scenario's drivers, as a private blob:
 *
 *   private-plans/<planId>/results/<resultHash>.json
 *
 * A stored result is used only when its engine versions and hash match; any
 * other is recalculated and stored again. Storage is optional: without it
 * the result is calculated and not kept. Nothing here is logged but names
 * of errors.
 *
 * The set also carries the figures a report compares against (the plan's
 * other scenarios, the sensitivities and the bridge from the locked
 * reference), so every report on one export reads the same object.
 */
import { BlobServiceClient } from "@azure/storage-blob";
import { assertCurrentEngine, effectiveInputs, MEASURES, sameMode, varianceBridge, type Bridge } from "./compare";
import { calculatePlan } from "./engine";
import { inputHash } from "./hash";
import { planSensitivities, type PlanSensitivity } from "./sensitivities";
import { getPlan, PlanStoreError, REFERENCE_PLAN_ID } from "./store";
import { PLAN_ENGINE_VERSION, operatingEngineOf, type PlanInputs, type PlanRecord, type PlanResult, type PlanScenario } from "./types";

export const PLAN_CONTAINER = "private-plans";

/** The headline figures the reference bridge explains. */
export const BRIDGE_MEASURES = ["ebitdaTotal", "req24", "req60"] as const;

export type PlanResultSet = {
  plan: Omit<PlanRecord, "etag">;
  inputs: PlanInputs;
  /** The scenario the result is for; null for the base. */
  scenario: PlanScenario | null;
  resultHash: string;
  result: PlanResult;
  /** Every scenario of the saved version, the base first. */
  scenarios: { scenario: PlanScenario; result: Pick<PlanResult, "statements" | "funding"> }[];
  sensitivities: PlanSensitivity[];
  /** The bridge from the locked reference to this plan, when there is one on the current engine. */
  reference: { name: string; version: number; result: Pick<PlanResult, "statements" | "funding">; bridges: { measure: string; bridge: Bridge }[] } | null;
  generatedAt: string;
};

function client(): BlobServiceClient | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  try {
    return BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
}

export function resultHash(inputs: PlanInputs, scenario: PlanScenario | null): string {
  return inputHash(`${PLAN_ENGINE_VERSION}|${operatingEngineOf(inputs)}`, { inputs, drivers: scenario?.drivers ?? {} });
}

/** The stored result for these inputs and scenario, or a fresh one, stored for next time. */
export async function planResult(planId: string, inputs: PlanInputs, scenario: PlanScenario | null, savedHash: string): Promise<{ hash: string; result: PlanResult }> {
  const hash = resultHash(inputs, scenario);
  const svc = client();
  const blob = svc?.getContainerClient(PLAN_CONTAINER).getBlockBlobClient(`${planId}/results/${hash}.json`);
  if (blob) {
    try {
      const stored = JSON.parse((await blob.downloadToBuffer()).toString("utf8")) as PlanResult & { resultHash?: string };
      if (stored.engineVersion === PLAN_ENGINE_VERSION && stored.operatingEngineVersion === operatingEngineOf(inputs) && stored.resultHash === hash && stored.inputHash === savedHash) {
        delete stored.resultHash;
        return { hash, result: deepFreeze(stored) };
      }
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode !== 404) console.error("[plan] a stored result could not be read:", (err as Error).name);
    }
  }
  const result = calculatePlan(inputs, scenario ?? undefined, savedHash);
  if (blob) {
    try {
      const container = svc!.getContainerClient(PLAN_CONTAINER);
      await container.createIfNotExists();
      const body = JSON.stringify({ ...result, resultHash: hash });
      await blob.upload(body, Buffer.byteLength(body), {
        blobHTTPHeaders: { blobContentType: "application/json", blobCacheControl: "no-store" },
        conditions: { ifNoneMatch: "*" },
      });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      // 409: stored meanwhile by another request; the same inputs give the same result.
      if (status !== 409) console.error("[plan] a result could not be stored:", (err as Error).name);
    }
  }
  return { hash, result };
}

// A few recent sets, so the tables of one export do not each recalculate.
const recent = new Map<string, { at: number; set: PlanResultSet }>();
const RECENT_MS = 10 * 60_000;
const RECENT_MAX = 8;

/**
 * The result set for a saved version (the latest when none is given) and
 * one of its scenarios (the base when none is given). An unknown scenario is
 * INVALID; an unknown plan or version is NOT_FOUND.
 */
export async function loadResultSet(planId: string, opts: { version?: number; scenarioId?: string } = {}, now = new Date()): Promise<PlanResultSet> {
  const stored = await getPlan(planId, opts.version);
  const { record, inputs } = stored;
  assertCurrentEngine(record, `Version ${record.version}`);
  if (inputHash(PLAN_ENGINE_VERSION, inputs) !== record.inputHash) throw new PlanStoreError("INVALID", "The saved inputs do not match their hash", 409);
  const base = record.scenarios.find((s) => s.kind === "base") ?? null;
  const scenario = opts.scenarioId ? record.scenarios.find((s) => s.id === opts.scenarioId) : base;
  if (!scenario && opts.scenarioId) throw new PlanStoreError("INVALID", "This plan has no such scenario", 400);
  const chosen = scenario && scenario.kind !== "base" ? scenario : null;

  const key = `${planId}:${record.version}:${record.inputHash}:${chosen?.id ?? "base"}`;
  const hit = recent.get(key);
  if (hit && now.getTime() - hit.at < RECENT_MS) return hit.set;

  const { hash, result } = await planResult(planId, inputs, chosen, record.inputHash);
  const reference = await referenceBridge(planId, effectiveInputs(inputs, chosen ?? undefined));
  const set = composeResultSet(record, inputs, chosen, hash, result, reference, now);
  recent.set(key, { at: now.getTime(), set });
  while (recent.size > RECENT_MAX) recent.delete(recent.keys().next().value as string);
  return set;
}

/** The set from a calculated result: the other scenarios and the sensitivities are recalculated beside it. Pure. */
export function composeResultSet(record: PlanRecord, inputs: PlanInputs, chosen: PlanScenario | null, hash: string, result: PlanResult, reference: PlanResultSet["reference"], now: Date): PlanResultSet {
  const scenarios = record.scenarios
    .slice()
    .sort((a, b) => (a.kind === "base" ? -1 : b.kind === "base" ? 1 : 0))
    .map((s) => ({ scenario: s, result: s.id === chosen?.id || (s.kind === "base" && !chosen) ? result : calculatePlan(inputs, s.kind === "base" ? undefined : s, record.inputHash) }));
  const sensitivities = planSensitivities(inputs, chosen ?? undefined, result);
  const { etag: _etag, ...plan } = record; // eslint-disable-line @typescript-eslint/no-unused-vars
  return deepFreeze<PlanResultSet>({ plan, inputs, scenario: chosen, resultHash: hash, result, scenarios, sensitivities, reference, generatedAt: now.toISOString() });
}

async function referenceBridge(planId: string, mine: PlanInputs): Promise<PlanResultSet["reference"]> {
  if (planId === REFERENCE_PLAN_ID) return null;
  let ref;
  try {
    ref = await getPlan(REFERENCE_PLAN_ID);
    if (!ref.record.locked) return null;
    assertCurrentEngine(ref.record, "The reference");
  } catch {
    return null;
  }
  // The reference is a legacy-mode plan; a commercial-mode plan is never bridged to it (BP-02 FR-78).
  if (!sameMode(ref.inputs, mine)) return null;
  const result = calculatePlan(ref.inputs, undefined, ref.record.inputHash);
  const bridges = BRIDGE_MEASURES.map((id) => ({ measure: id, bridge: varianceBridge(ref.inputs, mine, MEASURES.find((m) => m.id === id)!) }));
  return { name: ref.record.name, version: ref.record.version, result, bridges };
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}
