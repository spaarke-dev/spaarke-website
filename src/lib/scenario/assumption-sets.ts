import { BlobServiceClient } from "@azure/storage-blob";
import { INVESTOR_CONTAINER } from "@/lib/market/investor-files";
import { INVESTOR_ENGINE_VERSION, INVESTOR_KEYS, investorEngine, type InvestorInputs } from "@/lib/scenario/investor";
import { MEMBER_ENGINE_VERSION, memberEngine, type MemberInputs } from "@/lib/scenario/member";
import type { Audience, EngineId } from "@/lib/scenario/types";

/**
 * Approved assumption sets (Engagement Method FR-11, contract C4, task 008).
 *
 * The figures behind the labs never live in this repository. Each set is a
 * JSON blob in the private container, written by
 * `scripts/engagement-upload.mjs <program> assumptions <file>`, which checks
 * it with the engine first:
 *
 *   private-investor/<program>/assumptions/<set>/<version>.json
 *   private-investor/<program>/assumptions/<set>/current.json   { "version": "<version>" }
 *
 * `<set>` is `investor`, `investor-dilution` (staff only, never shown to a
 * participant) or `member-law` / `member-corporate` (one set per audience).
 * A set is read again at most every five minutes, as the slides are. A set
 * written for another engine version does not load: upload it again for the
 * current engine. Figures are never logged.
 */

export type SetEngine = EngineId | "investor-dilution";
export type SetStatus = "unreconciled" | "reconciled";

/** Same shape as the lab's InvestorReference (components/scenario/investor/Results.tsx). */
export type ReferenceTables = {
  roles: [role: string, team: string, year1: number, year2: number][];
  indirect: [expense: string, year1: number, year2: number][];
};
export type SetPreset = { id: string; label: string; inputs: Partial<InvestorInputs> };

export type AssumptionSet<I> = {
  engine: SetEngine;
  engineVersion: string;
  version: string;
  status: SetStatus;
  /** Member sets only. */
  audience?: Audience;
  /** Investor sets only. */
  activationCase?: "immediate" | "phased";
  disclosure?: string;
  presets?: SetPreset[];
  reference?: ReferenceTables;
  inputs: I;
};

export const DILUTION_ENGINE_VERSION = "investor-v4";
const VERSION_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]{0,20}$/;
const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const TEXT_MAX = 2_000;

export class SetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SetError";
  }
}

/** The folder a set lives in. */
export function setFolder(engine: SetEngine, audience?: Audience): string {
  if (engine === "member") {
    if (audience !== "law" && audience !== "corporate") throw new SetError("A member set needs an audience: law or corporate");
    return `member-${audience}`;
  }
  return engine;
}

export function currentEngineVersion(engine: SetEngine): string {
  return engine === "investor" ? INVESTOR_ENGINE_VERSION : engine === "member" ? MEMBER_ENGINE_VERSION : DILUTION_ENGINE_VERSION;
}

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function text(v: unknown, field: string): string | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length > TEXT_MAX) throw new SetError(`${field} must be text under ${TEXT_MAX} characters`);
  return v.trim() || undefined;
}

function presetsOf(raw: unknown, baseline: InvestorInputs): SetPreset[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw) || raw.length > 12) throw new SetError("presets must be a list of at most 12");
  const ids = new Set<string>();
  return raw.map((p, i) => {
    if (!isRecord(p) || typeof p.id !== "string" || !ID_RE.test(p.id) || ids.has(p.id)) throw new SetError(`preset ${i + 1} needs a unique id`);
    ids.add(p.id);
    const label = text(p.label, `preset ${p.id} label`);
    if (!label || label.length > 80) throw new SetError(`preset ${p.id} needs a short label`);
    if (!isRecord(p.inputs)) throw new SetError(`preset ${p.id} needs inputs`);
    const inputs: Partial<InvestorInputs> = {};
    for (const [k, v] of Object.entries(p.inputs)) {
      if (!(INVESTOR_KEYS as readonly string[]).includes(k) || !isNumber(v)) throw new SetError(`preset ${p.id}: unknown or invalid ${k}`);
      inputs[k as keyof InvestorInputs] = v;
    }
    try {
      investorEngine.validate({ ...baseline, ...inputs });
    } catch (err) {
      throw new SetError(`preset ${p.id}: ${(err as Error).message}`);
    }
    return { id: p.id, label, inputs };
  });
}

function referenceOf(raw: unknown): ReferenceTables | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw) || !Array.isArray(raw.roles) || !Array.isArray(raw.indirect)) throw new SetError("reference needs roles and indirect lists");
  const roles = raw.roles.map((r, i) => {
    if (!Array.isArray(r) || r.length !== 4 || typeof r[0] !== "string" || typeof r[1] !== "string" || !isNumber(r[2]) || !isNumber(r[3])) {
      throw new SetError(`reference role ${i + 1} must be [role, team, year1, year2]`);
    }
    return [r[0].slice(0, 120), r[1].slice(0, 120), r[2], r[3]] as [string, string, number, number];
  });
  const indirect = raw.indirect.map((r, i) => {
    if (!Array.isArray(r) || r.length !== 3 || typeof r[0] !== "string" || !isNumber(r[1]) || !isNumber(r[2])) {
      throw new SetError(`reference line ${i + 1} must be [expense, year1, year2]`);
    }
    return [r[0].slice(0, 120), r[1], r[2]] as [string, number, number];
  });
  if (roles.length > 100 || indirect.length > 100) throw new SetError("reference lists are capped at 100 rows");
  return { roles, indirect };
}

/**
 * Pure: a set read from storage or a file, checked against the engine.
 * Throws a SetError naming what is wrong (never a figure).
 */
export async function parseAssumptionSet(raw: unknown, engine: SetEngine, audience?: Audience): Promise<AssumptionSet<unknown>> {
  if (!isRecord(raw)) throw new SetError("The set must be a JSON object");
  if (raw.engine !== engine) throw new SetError(`The set is for engine "${String(raw.engine)}", not "${engine}"`);
  const want = currentEngineVersion(engine);
  if (raw.engineVersion !== want) throw new SetError(`The set is for engine version "${String(raw.engineVersion)}"; this site runs "${want}"`);
  if (typeof raw.version !== "string" || !VERSION_RE.test(raw.version)) throw new SetError('version must look like "2026-12-08" or "2026-12-08b"');
  if (raw.status !== "unreconciled" && raw.status !== "reconciled") throw new SetError('status must be "unreconciled" or "reconciled"');
  const base = { engine, engineVersion: want, version: raw.version, status: raw.status } as const;

  if (engine === "member") {
    if (raw.audience !== audience) throw new SetError(`The set's audience must be "${String(audience)}"`);
    for (const f of ["activationCase", "disclosure", "presets", "reference"]) if (raw[f] !== undefined) throw new SetError(`${f} is for investor sets only`);
    const inputs = raw.inputs as MemberInputs;
    if (!isRecord(inputs) || inputs.kind !== audience) throw new SetError(`inputs.kind must be "${String(audience)}"`);
    try {
      memberEngine.validate(inputs);
    } catch (err) {
      throw new SetError(`inputs: ${(err as Error).message}`);
    }
    return { ...base, audience, inputs };
  }

  if (raw.audience !== undefined) throw new SetError("audience is for member sets only");
  if (engine === "investor-dilution") {
    for (const f of ["activationCase", "disclosure", "presets", "reference"]) if (raw[f] !== undefined) throw new SetError(`${f} is not used by the dilution set`);
    const { validateDilution } = await import("@/lib/scenario/investor-dilution");
    try {
      validateDilution(raw.inputs as never);
    } catch (err) {
      throw new SetError(`inputs: ${(err as Error).message}`);
    }
    return { ...base, inputs: raw.inputs };
  }

  const inputs = raw.inputs as InvestorInputs;
  if (!isRecord(inputs)) throw new SetError("inputs must be an object");
  const extra = Object.keys(inputs).filter((k) => !(INVESTOR_KEYS as readonly string[]).includes(k));
  if (extra.length) throw new SetError(`inputs has unknown fields: ${extra.join(", ")}`);
  try {
    investorEngine.validate(inputs);
  } catch (err) {
    throw new SetError(`inputs: ${(err as Error).message}`);
  }
  if (raw.activationCase !== undefined && raw.activationCase !== "immediate" && raw.activationCase !== "phased") {
    throw new SetError('activationCase must be "immediate" or "phased"');
  }
  return {
    ...base,
    activationCase: raw.activationCase as AssumptionSet<unknown>["activationCase"],
    disclosure: text(raw.disclosure, "disclosure"),
    presets: presetsOf(raw.presets, inputs),
    reference: referenceOf(raw.reference),
    inputs,
  };
}

// ----- Storage -----

function client(): BlobServiceClient | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  try {
    return BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
}

async function readJson(svc: BlobServiceClient, name: string): Promise<unknown> {
  try {
    const buf = await svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(name).downloadToBuffer();
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return null;
  }
}

const cache = new Map<string, { at: number; set: AssumptionSet<unknown> | null }>();
const TTL_MS = 5 * 60_000;

/** Forget cached sets (after an upload in the checks). */
export function clearSetCache(): void {
  cache.clear();
}

/**
 * The program's current set for an engine (and audience, for member sets),
 * or null when none is uploaded or the stored one does not pass the engine.
 */
export async function currentSet<I>(programSlug: string, engine: SetEngine, audience?: Audience, now = new Date()): Promise<AssumptionSet<I> | null> {
  if (!PROGRAM_RE.test(programSlug)) return null;
  const folder = setFolder(engine, audience);
  const key = `${programSlug}/${folder}`;
  const hit = cache.get(key);
  if (hit && now.getTime() - hit.at < TTL_MS) return hit.set as AssumptionSet<I> | null;
  const svc = client();
  if (!svc) return null;
  let set: AssumptionSet<unknown> | null = null;
  const pointer = (await readJson(svc, `${programSlug}/assumptions/${folder}/current.json`)) as { version?: unknown } | null;
  const version = typeof pointer?.version === "string" && VERSION_RE.test(pointer.version) ? pointer.version : null;
  if (version) {
    try {
      set = await parseAssumptionSet(await readJson(svc, `${programSlug}/assumptions/${folder}/${version}.json`), engine, audience);
    } catch (err) {
      // The reason names a field or a version, never a figure.
      console.error(`[scenario] the ${folder} set for ${programSlug} does not load:`, (err as Error).message);
    }
  }
  cache.set(key, { at: now.getTime(), set });
  return set as AssumptionSet<I> | null;
}

/**
 * Store a set and point current.json at it: for the upload script and the
 * checks. The set is parsed first, so nothing invalid is ever stored.
 */
export async function putAssumptionSet(programSlug: string, raw: unknown, engine: SetEngine, audience?: Audience): Promise<AssumptionSet<unknown>> {
  if (!PROGRAM_RE.test(programSlug)) throw new SetError("Invalid program");
  const set = await parseAssumptionSet(raw, engine, audience);
  const svc = client();
  if (!svc) throw new SetError("Storage is not configured");
  const container = svc.getContainerClient(INVESTOR_CONTAINER);
  await container.createIfNotExists();
  const folder = setFolder(engine, audience);
  const put = async (name: string, value: unknown) => {
    const body = JSON.stringify(value);
    await container.getBlockBlobClient(`${programSlug}/assumptions/${folder}/${name}`).upload(body, Buffer.byteLength(body), {
      blobHTTPHeaders: { blobContentType: "application/json", blobCacheControl: "no-store" },
    });
  };
  await put(`${set.version}.json`, set);
  await put("current.json", { version: set.version });
  cache.delete(`${programSlug}/${folder}`);
  return set;
}
