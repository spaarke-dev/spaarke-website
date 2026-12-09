import { randomBytes } from "node:crypto";
import { getTable, statusOf } from "@/lib/market/tables";
import { programType } from "@/lib/engagement/records";
import type { Campaign } from "@/lib/market/campaigns";
import { currentSet } from "@/lib/scenario/assumption-sets";
import { investorEngine, type InvestorInputs } from "@/lib/scenario/investor";
import { memberEngine, type MemberInputs } from "@/lib/scenario/member";
import type { Audience, EngineId, EngineModule } from "@/lib/scenario/types";

/**
 * The scenario store (Engagement Method FR-12, contract C4, task 008).
 *
 *   MaScenarios  partition: <program>:<engagement>
 *     row work:<contactId>:<engine>   the participant's private working copy, saved as they edit, ETag concurrency
 *     row snap:<id>                   a scenario shared with the engagement's colleagues; never changed once written
 *
 * The browser sends inputs only. They are merged over the program's current
 * assumption set and checked by the engine (`migrate`), and a shared
 * scenario's outputs are calculated here, never taken from the browser. A
 * scenario saved under an older engine version opens through `migrate`; the
 * stored row is left as it was. Inputs and outputs are never logged.
 */

export type ScenarioEngine = { engine: EngineId; audience?: Audience };

/** The lab a program's participants use: investor for a raise; the MLO lab, by audience, for members and corporate clients. */
export function engineForProgram(campaign: Pick<Campaign, "kind">): ScenarioEngine | null {
  switch (programType(campaign)) {
    case "investor":
      return { engine: "investor" };
    case "member":
      return { engine: "member", audience: "law" };
    case "corporate":
      return { engine: "member", audience: "corporate" };
    default:
      return null;
  }
}

/** Who is saving: the participant, inside their own engagement. */
export type ScenarioOwner = { programSlug: string; engagementId: string; contactId: string; authorName: string };

export type StoreErrorCode = "NO_SET" | "INVALID" | "CONFLICT" | "UNAVAILABLE";

export class StoreError extends Error {
  constructor(
    readonly code: StoreErrorCode,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "StoreError";
  }
}

type Inputs = InvestorInputs | MemberInputs;

function engineModule(engine: EngineId): EngineModule<Inputs, unknown> {
  return (engine === "investor" ? investorEngine : memberEngine) as unknown as EngineModule<Inputs, unknown>;
}

// ----- JSON in table properties -----

/** Azure Table string properties hold 32K UTF-16 characters; longer JSON goes in numbered parts. */
const PART = 30_000;
const MAX_PARTS = 24;

function packJson(name: string, value: unknown): Record<string, string | number> {
  const s = JSON.stringify(value);
  const parts = Math.ceil(s.length / PART) || 1;
  if (parts > MAX_PARTS) throw new StoreError("INVALID", "That scenario is too large to save", 413);
  const out: Record<string, string | number> = { [`${name}Parts`]: parts };
  for (let i = 0; i < parts; i++) out[`${name}${i}`] = s.slice(i * PART, (i + 1) * PART);
  return out;
}

function unpackJson(name: string, e: Record<string, unknown>): unknown {
  const parts = typeof e[`${name}Parts`] === "number" ? (e[`${name}Parts`] as number) : 0;
  let s = "";
  for (let i = 0; i < parts; i++) s += typeof e[`${name}${i}`] === "string" ? (e[`${name}${i}`] as string) : "";
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

function partition(o: Pick<ScenarioOwner, "programSlug" | "engagementId">): string {
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(o.programSlug) || !/^[0-9a-f]{12}$/.test(o.engagementId)) throw new StoreError("INVALID", "Invalid engagement", 400);
  return `${o.programSlug}:${o.engagementId}`;
}

function workRow(contactId: string, engine: EngineId): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(contactId)) throw new StoreError("INVALID", "Invalid participant", 400);
  return `work:${contactId}:${engine}`;
}

async function table() {
  const t = await getTable("scenarios");
  if (!t) throw new StoreError("UNAVAILABLE", "Saving is not available right now", 503);
  return t;
}

/** The current set's inputs, the baseline every scenario is merged over. */
async function baselineFor(programSlug: string, e: ScenarioEngine): Promise<Inputs> {
  const set = await currentSet<Inputs>(programSlug, e.engine, e.audience);
  if (!set) throw new StoreError("NO_SET", "The model's assumptions are not published yet", 409);
  return set.inputs;
}

/** Inputs from the browser, merged over the baseline and checked; a readable error otherwise. */
function checked(e: ScenarioEngine, raw: unknown, baseline: Inputs, fromVersion?: string): Inputs {
  const mod = engineModule(e.engine);
  try {
    return mod.migrate(fromVersion ?? mod.ENGINE_VERSION, raw, baseline);
  } catch (err) {
    throw new StoreError("INVALID", (err as Error).message, 400);
  }
}

// ----- The working copy -----

export type WorkingCopy = {
  inputs: Inputs;
  engineVersion: string;
  /** True when it was saved under an older engine and opened through migrate. */
  migrated: boolean;
  updatedAt: string;
  etag: string;
};

type WorkEntity = { partitionKey: string; rowKey: string; engine: string; engineVersion: string; updatedAt: string };

/** The participant's working copy, or null before their first save. */
export async function getWork(owner: ScenarioOwner, e: ScenarioEngine): Promise<WorkingCopy | null> {
  const t = await table();
  let row: WorkEntity & Record<string, unknown> & { etag?: string };
  try {
    row = await t.getEntity<WorkEntity & Record<string, unknown>>(partition(owner), workRow(owner.contactId, e.engine));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
  const baseline = await baselineFor(owner.programSlug, e);
  const current = engineModule(e.engine).ENGINE_VERSION;
  let inputs: Inputs;
  try {
    inputs = checked(e, unpackJson("inputs", row), baseline, row.engineVersion);
  } catch {
    // An engine version this site no longer reads: start again from the baseline.
    console.warn(`[scenario] a working copy from ${row.engineVersion} could not be opened`);
    return null;
  }
  return { inputs, engineVersion: current, migrated: row.engineVersion !== current, updatedAt: row.updatedAt, etag: row.etag ?? "" };
}

/**
 * Save the working copy. `etag` is the one the browser last saw, or null for
 * a first save; a copy changed meanwhile (on another device) is a CONFLICT.
 */
export async function saveWork(owner: ScenarioOwner, e: ScenarioEngine, raw: unknown, etag: string | null, now = new Date()): Promise<{ etag: string; updatedAt: string; inputs: Inputs }> {
  const t = await table();
  const inputs = checked(e, raw, await baselineFor(owner.programSlug, e));
  const updatedAt = now.toISOString();
  const entity = {
    partitionKey: partition(owner),
    rowKey: workRow(owner.contactId, e.engine),
    engine: e.engine,
    engineVersion: engineModule(e.engine).ENGINE_VERSION,
    updatedAt,
    ...packJson("inputs", inputs),
  };
  try {
    const res = etag ? await t.updateEntity(entity, "Replace", { etag }) : await t.createEntity(entity);
    return { etag: res.etag ?? "", updatedAt, inputs };
  } catch (err) {
    const s = statusOf(err);
    if (s === 409 || s === 412) throw new StoreError("CONFLICT", "This scenario changed on another device. Reload to see the latest.", 409);
    if (s === 404) throw new StoreError("CONFLICT", "This scenario was removed. Reload to start again.", 409);
    throw err;
  }
}

// ----- Shared scenarios -----

export type SharedScenario = {
  id: string;
  engine: EngineId;
  audience?: Audience;
  engineVersion: string;
  /** As stored, never rewritten. */
  inputs: unknown;
  outputs: unknown;
  /** The stored inputs opened over today's baseline, for loading into the lab; null when its version can no longer be read. */
  openInputs: Inputs | null;
  /** Saved under an engine older than this site's. */
  olderEngine: boolean;
  author: { contactId: string; name: string };
  visibility: "engagement";
  createdAt: string;
};

type SnapEntity = {
  partitionKey: string;
  rowKey: string;
  engine: string;
  audience?: string;
  engineVersion: string;
  authorId: string;
  authorName: string;
  visibility: "engagement";
  createdAt: string;
};

const SNAP_ID_RE = /^[0-9]{13}[0-9a-f]{8}$/;

/** Newest first in key order: the time counts down. */
function snapId(now: Date): string {
  return `${String(9_999_999_999_999 - now.getTime()).padStart(13, "0")}${randomBytes(4).toString("hex")}`;
}

/** Share a scenario with the engagement. Outputs are calculated here. */
export async function shareScenario(owner: ScenarioOwner, e: ScenarioEngine, raw: unknown, now = new Date()): Promise<SharedScenario> {
  const t = await table();
  const inputs = checked(e, raw, await baselineFor(owner.programSlug, e));
  const mod = engineModule(e.engine);
  const outputs = mod.calculate(inputs);
  const id = snapId(now);
  const entity: SnapEntity & Record<string, unknown> = {
    partitionKey: partition(owner),
    rowKey: `snap:${id}`,
    engine: e.engine,
    ...(e.audience ? { audience: e.audience } : {}),
    engineVersion: mod.ENGINE_VERSION,
    authorId: owner.contactId,
    authorName: owner.authorName.slice(0, 120),
    visibility: "engagement",
    createdAt: now.toISOString(),
    ...packJson("inputs", inputs),
    ...packJson("outputs", outputs),
  };
  await t.createEntity(entity);
  return {
    id,
    engine: e.engine,
    audience: e.audience,
    engineVersion: mod.ENGINE_VERSION,
    inputs,
    outputs,
    openInputs: inputs,
    olderEngine: false,
    author: { contactId: owner.contactId, name: entity.authorName },
    visibility: "engagement",
    createdAt: entity.createdAt,
  };
}

/** The engagement's shared scenarios for this engine, newest first. */
export async function listShared(owner: Pick<ScenarioOwner, "programSlug" | "engagementId">, e: ScenarioEngine, max = 50): Promise<SharedScenario[]> {
  const t = await table();
  const pk = partition(owner);
  const baseline = await currentSet<Inputs>(owner.programSlug, e.engine, e.audience).then((s) => s?.inputs ?? null);
  const current = engineModule(e.engine).ENGINE_VERSION;
  const out: SharedScenario[] = [];
  for await (const row of t.listEntities<SnapEntity & Record<string, unknown>>({
    queryOptions: { filter: `PartitionKey eq '${pk}' and RowKey ge 'snap:' and RowKey lt 'snap;' and engine eq '${e.engine}'` },
  })) {
    const id = row.rowKey.slice(5);
    if (!SNAP_ID_RE.test(id)) continue;
    if (e.audience && row.audience !== e.audience) continue;
    const inputs = unpackJson("inputs", row);
    let openInputs: Inputs | null = null;
    if (baseline) {
      try {
        openInputs = checked(e, inputs, baseline, row.engineVersion);
      } catch {
        openInputs = null;
      }
    }
    out.push({
      id,
      engine: e.engine,
      audience: e.audience,
      engineVersion: row.engineVersion,
      inputs,
      outputs: unpackJson("outputs", row),
      openInputs,
      olderEngine: row.engineVersion !== current,
      author: { contactId: row.authorId, name: row.authorName },
      visibility: "engagement",
      createdAt: row.createdAt,
    });
    if (out.length >= max) break;
  }
  return out;
}

/** Parse the `engine` a request names: it must be the program's own. Null otherwise (the route answers 404). */
export function requestedEngine(campaign: Pick<Campaign, "kind">, value: unknown): ScenarioEngine | null {
  const own = engineForProgram(campaign);
  return own && value === own.engine ? own : null;
}

// ----- Held changes (FR-40, task 031) -----

/**
 * A change the assistant modeled, held for 24 hours so "Open this in the
 * Scenario Lab" can bring it in as unsaved changes. The link carries only the
 * id; the values stay here, under the participant's own row prefix, and
 * another participant's id opens nothing.
 *
 *     row held:<contactId>:<id>   the changed assumptions only (a patch)
 */
export const HELD_HOURS = 24;
const HELD_ID_RE = /^[0-9a-f]{16}$/;

function heldRow(contactId: string, id: string): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(contactId) || !HELD_ID_RE.test(id)) throw new StoreError("INVALID", "Invalid change", 400);
  return `held:${contactId}:${id}`;
}

/** Hold a patch for the participant; returns the id for the link. */
export async function holdChange(owner: ScenarioOwner, e: ScenarioEngine, patch: Record<string, number>, now = new Date()): Promise<string> {
  const t = await table();
  const id = randomBytes(8).toString("hex");
  await t.createEntity({
    partitionKey: partition(owner),
    rowKey: heldRow(owner.contactId, id),
    engine: e.engine,
    engineVersion: engineModule(e.engine).ENGINE_VERSION,
    createdAt: now.toISOString(),
    ...packJson("patch", patch),
  });
  return id;
}

/** The participant's held patch, or null when it is unknown, theirs no longer, another engine's or over 24 hours old. */
export async function heldChange(owner: ScenarioOwner, e: ScenarioEngine, id: string, now = new Date()): Promise<Record<string, number> | null> {
  if (!HELD_ID_RE.test(id)) return null;
  const t = await table();
  let row: Record<string, unknown>;
  try {
    row = await t.getEntity<Record<string, unknown>>(partition(owner), heldRow(owner.contactId, id));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
  const created = Date.parse(String(row.createdAt ?? ""));
  if (row.engine !== e.engine || row.engineVersion !== engineModule(e.engine).ENGINE_VERSION) return null;
  if (!Number.isFinite(created) || now.getTime() - created > HELD_HOURS * 3_600_000) return null;
  const patch = unpackJson("patch", row);
  if (!patch || typeof patch !== "object") return null;
  return Object.fromEntries(Object.entries(patch as Record<string, unknown>).filter(([, v]) => typeof v === "number" && Number.isFinite(v))) as Record<string, number>;
}

// ----- Lab use, for the staff dashboard (FR-42) -----

export type ScenarioUse = {
  /** Participants with a working copy, and how many of them changed it since `since`. */
  workingCopies: number;
  changedSince: number;
  /** Scenarios shared with the engagement, and how many since `since`. */
  shared: number;
  sharedSince: number;
};

/** Counts only: reads no inputs or outputs, just each row's kind and date. */
export async function scenarioUse(o: Pick<ScenarioOwner, "programSlug" | "engagementId">, since: string): Promise<ScenarioUse> {
  const t = await table();
  const use: ScenarioUse = { workingCopies: 0, changedSince: 0, shared: 0, sharedSince: 0 };
  for await (const row of t.listEntities<{ rowKey: string; updatedAt?: string; createdAt?: string }>({
    queryOptions: { filter: `PartitionKey eq '${partition(o)}'`, select: ["RowKey", "updatedAt", "createdAt"] },
  })) {
    if (row.rowKey.startsWith("work:")) {
      use.workingCopies += 1;
      if ((row.updatedAt ?? "") >= since) use.changedSince += 1;
    } else if (row.rowKey.startsWith("snap:")) {
      use.shared += 1;
      if ((row.createdAt ?? "") >= since) use.sharedSince += 1;
    }
  }
  return use;
}
