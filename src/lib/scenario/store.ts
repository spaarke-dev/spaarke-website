import { randomBytes } from "node:crypto";
import { getTable, statusOf } from "@/lib/market/tables";
import { programType } from "@/lib/engagement/records";
import type { Campaign } from "@/lib/market/campaigns";
import { currentSet, servedInvestorSet } from "@/lib/scenario/assumption-sets";
import { investorEngine, type InvestorInputs } from "@/lib/scenario/investor";
import { investorV5Engine } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { sanitizeSelection, type AxisSet, type Selection } from "@/lib/scenario/axis-options";
import { needsSetFirmTerms, withSetFirmTerms } from "@/lib/scenario/set-refresh";
import { memberEngine, type MemberInputs } from "@/lib/scenario/member";
import type { Audience, EngineId, EngineModule } from "@/lib/scenario/types";
import { packJson as pack, PackTooLarge, unpackJson } from "@/lib/scenario/pack";
import { makeSnapshot, readLineage, type SnapshotLineage } from "@/lib/reports/snapshot";
import { readPrintRecord, type PrintRecord } from "@/lib/reports/print-plan";

/**
 * The scenario store (Engagement Method FR-12, contract C4, task 008).
 *
 *   MaScenarios  partition: <program>:<engagement>
 *     row work:<contactId>:<engine>   the participant's private working copy, saved as they edit, ETag concurrency
 *     row snap:<id>                   a scenario shared with the engagement's colleagues; never changed once written
 *                                     (BP-03 L2: also carries snapshotId, lifecycle, parentId, hashes, set and as-of)
 *                                     kind "print" (BP-03 task 051): a printed analysis, the author's own, with the
 *                                     print's mode, exhibit versions and renderer version; not listed as shared
 *     row named:<contactId>:<engine>:<id>   one of up to five named scenarios the participant keeps (FR-41)
 *
 * <engine> is investor, investor-v5 or member. investor-v5 rows are written
 * beside the investor-v4 ones by scripts/convert-scenarios-v5.mts (BP-02 task
 * 081); a converted shared scenario carries `convertedFrom`, the v4 id.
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

export type StoreErrorCode = "NO_SET" | "INVALID" | "CONFLICT" | "UNAVAILABLE" | "LIMIT" | "NOT_FOUND";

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

type Inputs = InvestorInputs | InvestorV5Inputs | MemberInputs;

function engineModule(engine: EngineId): EngineModule<Inputs, unknown> {
  const mod = engine === "investor" ? investorEngine : engine === "investor-v5" ? investorV5Engine : memberEngine;
  return mod as unknown as EngineModule<Inputs, unknown>;
}

// ----- JSON in table properties (lib/scenario/pack.ts) -----

export { unpackJson };

/** As pack.ts, with a too-large value refused as this store's 413. */
export function packJson(name: string, value: unknown): Record<string, string | number> {
  try {
    return pack(name, value);
  } catch (err) {
    if (err instanceof PackTooLarge) throw new StoreError("INVALID", "That scenario is too large to save", 413);
    throw err;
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

/** The current set, whose inputs are the baseline every scenario is merged over. */
async function baselineSet(programSlug: string, e: ScenarioEngine) {
  const set = await currentSet<Inputs>(programSlug, e.engine, e.audience);
  if (!set) throw new StoreError("NO_SET", "The model's assumptions are not published yet", 409);
  return set;
}

/** The current set's inputs, the baseline every scenario is merged over. */
async function baselineFor(programSlug: string, e: ScenarioEngine): Promise<Inputs> {
  return (await baselineSet(programSlug, e)).inputs;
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
  /**
   * investor-v5: the scenario bar's selections saved with the inputs (BP-03
   * T7, task 034), kept only where they name an option investors may choose.
   * Absent on copies saved before the bar; the lab then infers them.
   */
  selection?: Selection;
  /**
   * investor-v5: the assumption set the copy now follows. `firmTermsFrom` is
   * set when the copy was saved under another set and has just taken this
   * set's firm terms (the lab says so); null for a copy saved before sets were recorded.
   */
  setVersion?: string;
  firmTermsFrom?: string | null;
};

/** The selections to store with a v5 working copy (an explicit "none" included), or nothing for other engines or no object. */
function storedSelection(e: ScenarioEngine, raw: unknown, set: AxisSet): Selection | undefined {
  if (e.engine !== "investor-v5" || !raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  return sanitizeSelection(raw, set, "investor");
}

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
  const set = await baselineSet(owner.programSlug, e);
  const baseline = set.inputs;
  const current = engineModule(e.engine).ENGINE_VERSION;
  let inputs: Inputs;
  try {
    inputs = checked(e, unpackJson("inputs", row), baseline, row.engineVersion);
  } catch {
    // An engine version this site no longer reads: start again from the baseline.
    console.warn(`[scenario] a working copy from ${row.engineVersion} could not be opened`);
    return null;
  }
  let selection: Selection | undefined;
  try {
    selection = typeof row.selection === "string" ? storedSelection(e, JSON.parse(row.selection), set as unknown as AxisSet) : undefined;
  } catch {
    selection = undefined;
  }
  // A newer assumption set: the copy takes its firm terms (Ralph, 2026-12-14).
  let refresh: { firmTermsFrom: string | null } | undefined;
  if (e.engine === "investor-v5" && needsSetFirmTerms(row.setVersion, set.version)) {
    inputs = withSetFirmTerms(inputs as Record<string, unknown>, baseline as Record<string, unknown>) as Inputs;
    refresh = { firmTermsFrom: typeof row.setVersion === "string" ? row.setVersion : null };
  }
  return {
    inputs,
    engineVersion: current,
    migrated: row.engineVersion !== current,
    updatedAt: row.updatedAt,
    etag: row.etag ?? "",
    ...(selection ? { selection } : {}),
    ...(e.engine === "investor-v5" ? { setVersion: set.version } : {}),
    ...(refresh ?? {}),
  };
}

/**
 * Save the working copy. `etag` is the one the browser last saw, or null for
 * a first save; a copy changed meanwhile (on another device) is a CONFLICT.
 * `rawSelection` (investor-v5, optional) is the scenario bar's selections;
 * an unknown or hidden option is dropped, never an error.
 */
export async function saveWork(
  owner: ScenarioOwner,
  e: ScenarioEngine,
  raw: unknown,
  etag: string | null,
  now = new Date(),
  rawSelection?: unknown,
): Promise<{ etag: string; updatedAt: string; inputs: Inputs }> {
  const t = await table();
  const set = await baselineSet(owner.programSlug, e);
  const inputs = checked(e, raw, set.inputs);
  const selection = storedSelection(e, rawSelection, set as unknown as AxisSet);
  const updatedAt = now.toISOString();
  const entity = {
    partitionKey: partition(owner),
    rowKey: workRow(owner.contactId, e.engine),
    engine: e.engine,
    engineVersion: engineModule(e.engine).ENGINE_VERSION,
    updatedAt,
    ...(e.engine === "investor-v5" ? { setVersion: set.version } : {}),
    ...packJson("inputs", inputs),
    ...(selection ? { selection: JSON.stringify(selection) } : {}),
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
  /** The named scenario it was shared from, if any (FR-41). */
  title?: string;
  visibility: "engagement";
  createdAt: string;
  /** BP-03 L2 lineage; rows shared before it read as exploratory with no parent. */
  lineage: SnapshotLineage;
};

type SnapEntity = {
  partitionKey: string;
  rowKey: string;
  engine: string;
  audience?: string;
  engineVersion: string;
  authorId: string;
  authorName: string;
  title?: string;
  visibility: "engagement";
  createdAt: string;
  /** BP-03 L2 fields, written since task 002; absent on older rows. */
  snapshotId?: string;
  lifecycle?: string;
  parentId?: string;
  inputHash?: string;
  outputHash?: string;
  setId?: string;
  modelVersion?: string;
  asOf?: string;
  /** "print" for a stored Print Analysis (task 051); absent on a shared scenario. */
  kind?: string;
};

const SNAP_ID_RE = /^[0-9]{13}[0-9a-f]{8}$/;

/** Newest first in key order: the time counts down. */
function snapId(now: Date): string {
  return `${String(9_999_999_999_999 - now.getTime()).padStart(13, "0")}${randomBytes(4).toString("hex")}`;
}

/** How a snapshot is written: shared with the engagement (the default) or kept as the author's printed analysis. */
export type ShareOptions = {
  /** A stored Print Analysis (task 051): private to its author and not listed as shared. */
  kind?: "print";
  /** investor-v5: the scenario bar's selections, kept where they name an option investors may choose. */
  selection?: unknown;
  /** The print's mode, pinned exhibit versions and renderer version. */
  print?: PrintRecord;
};

/**
 * Share a scenario with the engagement, or store a printed analysis
 * (`opts.kind` "print"). Outputs are calculated here and the record is built
 * by makeSnapshot (L2), so its hashes are the snapshot module's.
 *
 * Shared snapshots are write-once: the row id is new on every call and the
 * row is written with createEntity, which refuses a row that already exists.
 * No path updates, upserts or deletes a `snap:` row, so a later snapshot (a
 * fork included) can never overwrite its parent's row. The store test checks
 * this.
 */
export async function shareScenario(
  owner: ScenarioOwner,
  e: ScenarioEngine,
  raw: unknown,
  now = new Date(),
  rawTitle?: unknown,
  opts: ShareOptions = {},
): Promise<SharedScenario> {
  const title = rawTitle === undefined || rawTitle === null ? undefined : cleanName(rawTitle);
  const print = opts.kind === "print";
  if (print && !opts.print) throw new StoreError("INVALID", "A printed analysis needs its print record", 400);
  const t = await table();
  const set = await baselineSet(owner.programSlug, e);
  const inputs = checked(e, raw, set.inputs);
  const selection = print ? storedSelection(e, opts.selection, set as unknown as AxisSet) : undefined;
  const mod = engineModule(e.engine);
  const outputs = mod.calculate(inputs);
  const id = snapId(now);
  const setId = typeof set.version === "string" && set.version ? set.version : undefined;
  const modelVersion = typeof set.modelVersion === "string" && set.modelVersion ? set.modelVersion : undefined;
  // The L2 record: an exploratory root, owned by the participant inside their engagement.
  const snap = makeSnapshot(
    { engine: e.engine, engineVersion: mod.ENGINE_VERSION, audience: e.audience, inputs, outputs },
    {
      snapshotId: id,
      parentId: null,
      lifecycle: "exploratory",
      owner: owner.contactId,
      tenant: { program: owner.programSlug, engagement: owner.engagementId },
      ...(setId ? { setId } : {}),
      ...(modelVersion ? { modelVersion } : {}),
      ...(title ? { label: title } : {}),
    },
    now,
  );
  const lineage: SnapshotLineage = {
    snapshotId: snap.snapshotId,
    parentId: snap.parentId,
    lifecycle: snap.lifecycle,
    inputHash: snap.inputHash,
    outputHash: snap.outputHash,
    setId: snap.setId ?? null,
    modelVersion: snap.modelVersion ?? null,
    asOf: snap.asOf,
  };
  const entity: SnapEntity & Record<string, unknown> = {
    partitionKey: partition(owner),
    rowKey: `snap:${id}`,
    engine: e.engine,
    ...(e.audience ? { audience: e.audience } : {}),
    engineVersion: snap.engineVersion,
    authorId: owner.contactId,
    authorName: owner.authorName.slice(0, 120),
    ...(title ? { title } : {}),
    visibility: "engagement",
    createdAt: snap.createdAt,
    snapshotId: snap.snapshotId,
    lifecycle: snap.lifecycle,
    inputHash: snap.inputHash,
    outputHash: snap.outputHash,
    ...(lineage.setId ? { setId: lineage.setId } : {}),
    ...(lineage.modelVersion ? { modelVersion: lineage.modelVersion } : {}),
    asOf: snap.asOf,
    ...(print ? { kind: "print", print: JSON.stringify(opts.print) } : {}),
    ...(selection ? { selection: JSON.stringify(selection) } : {}),
    ...packJson("inputs", snap.inputs),
    ...packJson("outputs", snap.outputs),
  };
  await t.createEntity(entity);
  return {
    id,
    engine: e.engine,
    audience: e.audience,
    engineVersion: snap.engineVersion,
    inputs: snap.inputs,
    outputs: snap.outputs,
    openInputs: snap.inputs,
    olderEngine: false,
    author: { contactId: owner.contactId, name: entity.authorName },
    title,
    visibility: "engagement",
    createdAt: entity.createdAt,
    lineage,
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
    // A printed analysis is its author's own, not a shared scenario (task 051).
    if (row.kind === "print") continue;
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
      ...(typeof row.title === "string" && row.title ? { title: row.title } : {}),
      visibility: "engagement",
      createdAt: row.createdAt,
      lineage: { ...readLineage(row), snapshotId: id },
    });
    if (out.length >= max) break;
  }
  return out;
}

// ----- Printed analyses (BP-03 task 051) -----

/** A stored Print Analysis as the print page reads it: the snapshot as written, never reopened over today's set. */
export type PrintSnapshot = {
  snapshotId: string;
  engine: EngineId;
  engineVersion: string;
  inputs: unknown;
  inputHash: string;
  outputHash: string;
  asOf: string;
  setId: string | null;
  modelVersion: string | null;
  /** The scenario bar's selections at print time, if any. */
  selection: Selection | null;
  print: PrintRecord;
  authorName: string;
};

/**
 * The participant's own printed analysis, or null when the id is unknown,
 * another engagement's (the partition), another participant's (the author),
 * another engine's, not a print, or unreadable. Read only: nothing here
 * writes a snap: row.
 */
export async function getPrintSnapshot(owner: ScenarioOwner, e: ScenarioEngine, id: string): Promise<PrintSnapshot | null> {
  if (!SNAP_ID_RE.test(id)) return null;
  const t = await table();
  let row: SnapEntity & Record<string, unknown>;
  try {
    row = await t.getEntity<SnapEntity & Record<string, unknown>>(partition(owner), `snap:${id}`);
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
  if (row.kind !== "print" || row.authorId !== owner.contactId || row.engine !== e.engine) return null;
  if (e.audience && row.audience !== e.audience) return null;
  let print: PrintRecord | null = null;
  let selection: Selection | null = null;
  try {
    print = typeof row.print === "string" ? readPrintRecord(JSON.parse(row.print)) : null;
    const rawSel = typeof row.selection === "string" ? (JSON.parse(row.selection) as Record<string, unknown>) : null;
    if (rawSel && typeof rawSel === "object") {
      const pick = (k: string) => (typeof rawSel[k] === "string" ? (rawSel[k] as string) : null);
      selection = { profile: pick("profile"), scenario: pick("scenario"), investment: pick("investment") };
    }
  } catch {
    return null;
  }
  const lineage = readLineage(row);
  if (!print || !lineage.inputHash || !lineage.outputHash) return null;
  return {
    snapshotId: id,
    engine: e.engine,
    engineVersion: row.engineVersion,
    inputs: unpackJson("inputs", row),
    inputHash: lineage.inputHash,
    outputHash: lineage.outputHash,
    asOf: lineage.asOf ?? row.createdAt,
    setId: lineage.setId,
    modelVersion: lineage.modelVersion,
    selection,
    print,
    authorName: row.authorName,
  };
}

/** Parse the `engine` a request names: it must be the program's own. Null otherwise (the route answers 404). */
/**
 * The engine a participant's request names, when it is the one their program
 * is served; null otherwise. An investor program is served investor-v5 only
 * once its v5 set is approved (BP-02 FR-80): before that only "investor"
 * passes, after it only "investor-v5", so a crafted request never reaches an
 * unapproved set. Member programs are unchanged.
 */
export async function requestedEngine(campaign: Pick<Campaign, "kind" | "slug">, value: unknown): Promise<ScenarioEngine | null> {
  const own = engineForProgram(campaign);
  if (!own) return null;
  if (own.engine === "investor") {
    if (value !== "investor" && value !== "investor-v5") return null;
    const served = await servedInvestorSet(campaign.slug).catch(() => null);
    const engine = served?.engine ?? "investor";
    return value === engine ? { engine } : null;
  }
  return value === own.engine ? own : null;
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

// ----- Named scenarios (FR-41, task 032) -----

/**
 * Up to five named scenarios a participant keeps beside the working copy,
 * private to them like it, under their own row prefix. Opening one loads it
 * into the working copy; saving writes the lab's current inputs back. The
 * name is the participant's own words: never logged.
 */
export const NAMED_MAX = 5;
export const NAME_MAX = 60;
const NAMED_ID_RE = /^[0-9a-f]{8}$/;

export type NamedScenario = {
  id: string;
  name: string;
  /** Opened over today's baseline; null when its version can no longer be read. */
  inputs: Inputs | null;
  olderEngine: boolean;
  createdAt: string;
  updatedAt: string;
};

function namedPrefix(contactId: string, engine: EngineId): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(contactId)) throw new StoreError("INVALID", "Invalid participant", 400);
  return `named:${contactId}:${engine}:`;
}

function namedRow(contactId: string, engine: EngineId, id: string): string {
  if (!NAMED_ID_RE.test(id)) throw new StoreError("NOT_FOUND", "That scenario was not found", 404);
  return namedPrefix(contactId, engine) + id;
}

/** A scenario name: one line, trimmed, 1 to 60 characters. */
export function cleanName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "";
  if (!name) throw new StoreError("INVALID", "Give the scenario a name", 400);
  if (name.length > NAME_MAX) throw new StoreError("INVALID", `Keep the name to ${NAME_MAX} characters`, 400);
  return name;
}

type NamedEntity = { partitionKey: string; rowKey: string; name: string; engineVersion: string; createdAt: string; updatedAt: string };

/** The participant's named scenarios for this engine, oldest first. */
export async function listNamed(owner: ScenarioOwner, e: ScenarioEngine): Promise<NamedScenario[]> {
  const t = await table();
  const prefix = namedPrefix(owner.contactId, e.engine);
  const baseline = await currentSet<Inputs>(owner.programSlug, e.engine, e.audience).then((s) => s?.inputs ?? null);
  const current = engineModule(e.engine).ENGINE_VERSION;
  const out: NamedScenario[] = [];
  for await (const row of t.listEntities<NamedEntity & Record<string, unknown>>({
    queryOptions: { filter: `PartitionKey eq '${partition(owner)}' and RowKey gt '${prefix}' and RowKey lt '${prefix.slice(0, -1)};'` },
  })) {
    const id = row.rowKey.slice(prefix.length);
    if (!NAMED_ID_RE.test(id)) continue;
    let inputs: Inputs | null = null;
    if (baseline) {
      try {
        inputs = checked(e, unpackJson("inputs", row), baseline, row.engineVersion);
      } catch {
        inputs = null;
      }
    }
    out.push({ id, name: row.name, inputs, olderEngine: row.engineVersion !== current, createdAt: row.createdAt, updatedAt: row.updatedAt });
  }
  return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Save the inputs under a new name; at most five. */
export async function createNamed(owner: ScenarioOwner, e: ScenarioEngine, rawName: unknown, raw: unknown, now = new Date()): Promise<NamedScenario> {
  const name = cleanName(rawName);
  const t = await table();
  const inputs = checked(e, raw, await baselineFor(owner.programSlug, e));
  const prefix = namedPrefix(owner.contactId, e.engine);
  let count = 0;
  for await (const row of t.listEntities<{ rowKey: string }>({
    queryOptions: { filter: `PartitionKey eq '${partition(owner)}' and RowKey gt '${prefix}' and RowKey lt '${prefix.slice(0, -1)};'`, select: ["RowKey"] },
  })) {
    if (NAMED_ID_RE.test(row.rowKey.slice(prefix.length))) count += 1;
  }
  if (count >= NAMED_MAX) throw new StoreError("LIMIT", `You can keep ${NAMED_MAX} named scenarios. Delete one to save another.`, 409);
  const id = randomBytes(4).toString("hex");
  const at = now.toISOString();
  await t.createEntity({
    partitionKey: partition(owner),
    rowKey: namedRow(owner.contactId, e.engine, id),
    name,
    engine: e.engine,
    engineVersion: engineModule(e.engine).ENGINE_VERSION,
    createdAt: at,
    updatedAt: at,
    ...packJson("inputs", inputs),
  });
  return { id, name, inputs, olderEngine: false, createdAt: at, updatedAt: at };
}

/** Rename a named scenario, or save new inputs into it, or both. */
export async function updateNamed(owner: ScenarioOwner, e: ScenarioEngine, id: string, change: { name?: unknown; inputs?: unknown }, now = new Date()): Promise<{ updatedAt: string }> {
  const t = await table();
  const rowKey = namedRow(owner.contactId, e.engine, id);
  const updatedAt = now.toISOString();
  const patch: Record<string, unknown> = { partitionKey: partition(owner), rowKey, updatedAt };
  if (change.name !== undefined) patch.name = cleanName(change.name);
  if (change.inputs !== undefined) {
    Object.assign(patch, { engineVersion: engineModule(e.engine).ENGINE_VERSION }, packJson("inputs", checked(e, change.inputs, await baselineFor(owner.programSlug, e))));
  }
  try {
    // Merge with "*": only an existing row of the participant's own is changed.
    await t.updateEntity(patch as { partitionKey: string; rowKey: string }, "Merge", { etag: "*" });
  } catch (err) {
    if (statusOf(err) === 404) throw new StoreError("NOT_FOUND", "That scenario was not found", 404);
    throw err;
  }
  return { updatedAt };
}

export async function deleteNamed(owner: ScenarioOwner, e: ScenarioEngine, id: string): Promise<void> {
  const t = await table();
  try {
    await t.deleteEntity(partition(owner), namedRow(owner.contactId, e.engine, id));
  } catch (err) {
    if (statusOf(err) !== 404) throw err;
  }
}
