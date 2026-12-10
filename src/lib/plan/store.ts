import { randomBytes } from "node:crypto";
import type { TableTransactionEntityResponse } from "@azure/data-tables";
import { audit } from "@/lib/market/audit";
import { getTable, statusOf } from "@/lib/market/tables";
import { packJson, unpackJson } from "@/lib/scenario/store";
import { inputHash } from "./hash";
import { PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, type PlanInputs, type PlanRecord, type PlanScenario, type PlanStatus, type Seed } from "./types";
import { validatePlanInputs, validateScenarios, PlanInputError } from "./validate";

/**
 * The plan store (BP-01 FR-51, FR-59; task 043).
 *
 *   MaPlans  partition: plan:<planId>
 *     row head        name, latest and approved version, the latest status, locked; its ETag guards every save
 *     row v:<000001>  one saved version: status, seed, engine versions, input hash, scenarios, inputs
 *
 * Every save writes a new version row and moves the head in one table
 * transaction, so a save made from an older version fails as a CONFLICT
 * instead of overwriting. Versions are never rewritten, except their status
 * (task 059). The locked reference (`reference`, task 042) refuses saves.
 * Results are stored by input hash in private blobs from task 048.
 *
 * Inputs hold salaries and plan figures: they are never logged, and audit
 * entries carry only versions, statuses and hashes.
 */

export const REFERENCE_PLAN_ID = "reference";
const PLAN_ID_RE = /^(reference|[0-9a-f]{12})$/;
const MAX_VERSION = 999_999;

export type PlanStoreErrorCode = "INVALID" | "CONFLICT" | "NOT_FOUND" | "LOCKED" | "UNAVAILABLE" | "NO_SOURCE";

export class PlanStoreError extends Error {
  constructor(
    readonly code: PlanStoreErrorCode,
    message: string,
    readonly status: number,
    readonly latestVersion?: number,
  ) {
    super(message);
    this.name = "PlanStoreError";
  }
}

type HeadEntity = {
  partitionKey: string;
  rowKey: "head";
  name: string;
  latestVersion: number;
  /** 0 when no version is approved. */
  approvedVersion: number;
  latestStatus: PlanStatus;
  locked: boolean;
  seedKind: Seed["kind"];
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
};

type VersionEntity = {
  partitionKey: string;
  rowKey: string;
  version: number;
  /** 0 for the first version. */
  parentVersion: number;
  status: PlanStatus;
  seed: string;
  engineVersion: string;
  operatingEngineVersion: string;
  inputHash: string;
  scenarios: string;
  createdBy: string;
  createdAt: string;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
} & Record<string, unknown>;

export type PlanSummary = {
  planId: string;
  name: string;
  latestVersion: number;
  approvedVersion: number | null;
  status: PlanStatus;
  locked: boolean;
  seedKind: Seed["kind"];
  updatedBy: string;
  updatedAt: string;
};

export type StoredPlan = { record: PlanRecord; inputs: PlanInputs; latestVersion: number; headEtag: string };

const partition = (planId: string) => {
  if (!PLAN_ID_RE.test(planId)) throw new PlanStoreError("NOT_FOUND", "No such plan", 404);
  return `plan:${planId}`;
};
const versionRow = (v: number) => `v:${String(v).padStart(6, "0")}`;

async function table() {
  const t = await getTable("plans");
  if (!t) throw new PlanStoreError("UNAVAILABLE", "Plans are not available right now", 503);
  return t;
}

function cleanName(raw: unknown): string {
  if (typeof raw !== "string") throw new PlanStoreError("INVALID", "A plan needs a name", 400);
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s || s.length > 80 || /[\u0000-\u001f\u007f]/.test(s)) throw new PlanStoreError("INVALID", "A plan name is one line of at most 80 characters", 400);
  return s;
}

/** Inputs and scenarios checked; a readable 400 otherwise. */
function checked(rawInputs: unknown, rawScenarios: unknown): { inputs: PlanInputs; scenarios: PlanScenario[] } {
  try {
    const inputs = validatePlanInputs(rawInputs);
    return { inputs, scenarios: validateScenarios(rawScenarios, inputs.operating.drivers) };
  } catch (err) {
    if (err instanceof PlanInputError) throw new PlanStoreError("INVALID", err.message, 400);
    throw err;
  }
}

function toRecord(planId: string, head: HeadEntity, v: VersionEntity, etag: string): PlanRecord {
  return {
    planId,
    version: v.version,
    parentVersion: v.parentVersion || null,
    name: head.name,
    status: v.status,
    seed: JSON.parse(v.seed) as Seed,
    locked: head.locked,
    engineVersion: v.engineVersion,
    operatingEngineVersion: v.operatingEngineVersion,
    inputHash: v.inputHash,
    scenarios: JSON.parse(v.scenarios) as PlanScenario[],
    createdBy: v.createdBy,
    createdAt: v.createdAt,
    updatedBy: head.updatedBy,
    updatedAt: head.updatedAt,
    ...(v.submittedBy ? { submittedBy: v.submittedBy, submittedAt: v.submittedAt } : {}),
    ...(v.approvedBy ? { approvedBy: v.approvedBy, approvedAt: v.approvedAt } : {}),
    etag,
  };
}

function versionEntity(planId: string, version: number, parentVersion: number, seed: Seed, inputs: PlanInputs, scenarios: PlanScenario[], who: string, at: string): VersionEntity {
  let packed: Record<string, string | number>;
  try {
    packed = packJson("inputs", inputs);
  } catch {
    throw new PlanStoreError("INVALID", "This plan is too large to save", 413);
  }
  return {
    partitionKey: partition(planId),
    rowKey: versionRow(version),
    version,
    parentVersion,
    status: "draft",
    seed: JSON.stringify(seed),
    engineVersion: PLAN_ENGINE_VERSION,
    operatingEngineVersion: PLAN_OPERATING_ENGINE,
    inputHash: inputHash(PLAN_ENGINE_VERSION, inputs),
    scenarios: JSON.stringify(scenarios),
    createdBy: who,
    createdAt: at,
    ...packed,
  };
}

const headEtagOf = (subs: TableTransactionEntityResponse[]) => subs.find((s) => s.rowKey === "head")?.etag ?? "";

function conflict(err: unknown, latestVersion?: number): never {
  const s = statusOf(err);
  if (s === 409 || s === 412 || s === 404) {
    throw new PlanStoreError("CONFLICT", "This plan changed since you opened it. Compare with the latest version, or save yours as a new plan.", 409, latestVersion);
  }
  throw err;
}

/** Every plan, newest change first. */
export async function listPlans(): Promise<PlanSummary[]> {
  const t = await table();
  const out: PlanSummary[] = [];
  for await (const h of t.listEntities<HeadEntity>({ queryOptions: { filter: "RowKey eq 'head'" } })) {
    out.push({
      planId: h.partitionKey.slice("plan:".length),
      name: h.name,
      latestVersion: h.latestVersion,
      approvedVersion: h.approvedVersion || null,
      status: h.latestStatus,
      locked: h.locked,
      seedKind: h.seedKind,
      updatedBy: h.updatedBy,
      updatedAt: h.updatedAt,
    });
  }
  return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

async function readHead(planId: string): Promise<{ head: HeadEntity; etag: string }> {
  const t = await table();
  try {
    const h = await t.getEntity<HeadEntity>(partition(planId), "head");
    return { head: h, etag: h.etag ?? "" };
  } catch (err) {
    if (statusOf(err) === 404) throw new PlanStoreError("NOT_FOUND", "No such plan", 404);
    throw err;
  }
}

/** A plan's latest version, or the version asked for. */
export async function getPlan(planId: string, version?: number): Promise<StoredPlan> {
  const t = await table();
  const { head, etag } = await readHead(planId);
  const v = version ?? head.latestVersion;
  if (!Number.isInteger(v) || v < 1 || v > head.latestVersion) throw new PlanStoreError("NOT_FOUND", "No such version", 404);
  let row: VersionEntity;
  try {
    row = await t.getEntity<VersionEntity>(partition(planId), versionRow(v));
  } catch (err) {
    if (statusOf(err) === 404) throw new PlanStoreError("NOT_FOUND", "No such version", 404);
    throw err;
  }
  const inputs = unpackJson("inputs", row) as PlanInputs | null;
  if (!inputs) throw new PlanStoreError("NOT_FOUND", "That version cannot be read", 404);
  return { record: toRecord(planId, head, row, etag), inputs, latestVersion: head.latestVersion, headEtag: etag };
}

export type NewPlan = { name: unknown; seed: Seed; inputs: unknown; scenarios: unknown };

/**
 * A new plan at version 1. `options.planId` and `options.locked` are for the
 * reference upload only (task 042); routes never pass them.
 */
export async function createPlan(p: NewPlan, who: string, options: { planId?: string; locked?: boolean } = {}, now = new Date()): Promise<StoredPlan> {
  const t = await table();
  const name = cleanName(p.name);
  const { inputs, scenarios } = checked(p.inputs, p.scenarios);
  const planId = options.planId ?? randomBytes(6).toString("hex");
  const at = now.toISOString();
  const head: HeadEntity = {
    partitionKey: partition(planId),
    rowKey: "head",
    name,
    latestVersion: 1,
    approvedVersion: 0,
    latestStatus: "draft",
    locked: options.locked ?? false,
    seedKind: p.seed.kind,
    createdBy: who,
    createdAt: at,
    updatedBy: who,
    updatedAt: at,
  };
  const v = versionEntity(planId, 1, 0, p.seed, inputs, scenarios, who, at);
  let etag = "";
  try {
    const res = await t.submitTransaction([
      ["create", head],
      ["create", v],
    ]);
    etag = headEtagOf(res.subResponses);
  } catch (err) {
    if (statusOf(err) === 409) throw new PlanStoreError("CONFLICT", "That plan already exists", 409);
    throw err;
  }
  await audit({ who, action: "plan.create", entity: "plan", entityId: `${planId}:v1`, after: { version: 1, status: "draft", seed: p.seed.kind, inputHash: v.inputHash } }, now);
  return { record: toRecord(planId, head, v, etag), inputs, latestVersion: 1, headEtag: etag };
}

export type SavePlan = { baseVersion: number; headEtag: string; inputs: unknown; scenarios: unknown; name?: unknown };

/**
 * Save as a new draft version on top of `baseVersion`, which must still be
 * the latest. Saving over an approved version leaves it as it was and starts
 * a new draft whose parent it is.
 */
export async function savePlan(planId: string, s: SavePlan, who: string, now = new Date()): Promise<StoredPlan> {
  const t = await table();
  const { head, etag } = await readHead(planId);
  if (head.locked) throw new PlanStoreError("LOCKED", "The historical reference is locked. Clone it to make a plan.", 403);
  if (!Number.isInteger(s.baseVersion) || s.baseVersion !== head.latestVersion || !s.headEtag || s.headEtag !== etag) {
    throw new PlanStoreError("CONFLICT", "This plan changed since you opened it. Compare with the latest version, or save yours as a new plan.", 409, head.latestVersion);
  }
  if (head.latestVersion >= MAX_VERSION) throw new PlanStoreError("INVALID", "This plan has too many versions; clone it to continue", 400);
  const { inputs, scenarios } = checked(s.inputs, s.scenarios);
  const base = await t.getEntity<VersionEntity>(partition(planId), versionRow(s.baseVersion));
  const version = head.latestVersion + 1;
  const at = now.toISOString();
  const v = versionEntity(planId, version, s.baseVersion, JSON.parse(base.seed) as Seed, inputs, scenarios, who, at);
  const next: HeadEntity = {
    partitionKey: head.partitionKey,
    rowKey: "head",
    approvedVersion: head.approvedVersion,
    locked: head.locked,
    seedKind: head.seedKind,
    createdBy: head.createdBy,
    createdAt: head.createdAt,
    name: s.name === undefined ? head.name : cleanName(s.name),
    latestVersion: version,
    latestStatus: "draft",
    updatedBy: who,
    updatedAt: at,
  };
  let newEtag = "";
  try {
    const res = await t.submitTransaction([
      ["create", v],
      ["update", next, "Replace", { etag }],
    ]);
    newEtag = headEtagOf(res.subResponses);
  } catch (err) {
    conflict(err, head.latestVersion);
  }
  await audit(
    { who, action: "plan.save", entity: "plan", entityId: `${planId}:v${version}`, before: { version: s.baseVersion, inputHash: base.inputHash }, after: { version, status: "draft", inputHash: v.inputHash } },
    now,
  );
  return { record: toRecord(planId, next, v, newEtag), inputs, latestVersion: version, headEtag: newEtag };
}
