import { BlobServiceClient } from "@azure/storage-blob";
import { INVESTOR_CONTAINER } from "@/lib/market/investor-files";
import { INVESTOR_ENGINE_VERSION, INVESTOR_KEYS, investorEngine, type InvestorInputs } from "@/lib/scenario/investor";
import { INVESTOR_V5_ENGINE_VERSION, INVESTOR_V5_KEYS, investorV5Engine, upgradeToCurrent, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";
import { V5_MATERIAL_KEYS, type FirmSizeTerms } from "@/lib/scenario/commercial/types";
import { axisOf, type OptionAxis } from "@/lib/scenario/catalog";
import type { AxisOption, SetSegment, SetSegments } from "@/lib/scenario/axis-options";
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
 * participant), `investor-v5` (the commercial-v2 model, BP-02 task 077) or
 * `member-law` / `member-corporate` (one set per audience).
 *
 * An investor-v5 set is served to investors only once Ralph has approved it
 * (status "reconciled", with an approval date and no material input flagged
 * illustrative); until then investors keep the investor-v4 set and staff see
 * the v5 set with illustrative labels.
 * A set is read again at most every five minutes, as the slides are. A set
 * written for another engine version does not load: upload it again for the
 * current engine. Figures are never logged.
 */

export type SetEngine = EngineId | "investor-dilution" | "investor-v5";
export type SetStatus = "unreconciled" | "reconciled";

/** Same shape as the lab's InvestorReference (components/scenario/investor/Results.tsx). */
export type ReferenceTables = {
  roles: [role: string, team: string, year1: number, year2: number][];
  indirect: [expense: string, year1: number, year2: number][];
};
export type SetPreset = {
  id: string;
  label: string;
  inputs: Partial<InvestorInputs> | Partial<InvestorV5Inputs>;
  /** investor-v5 sets: whether investors see this preset (staff see every preset). */
  investors?: boolean;
};

// One option on an axis (BP-03 decision T6); defined in the pure axis-options module.
export type { AxisOption } from "@/lib/scenario/axis-options";

export type AssumptionSet<I> = {
  engine: SetEngine;
  engineVersion: string;
  version: string;
  /**
   * The model's release as people read it (Ralph, 2026-12-12): "05.01", major
   * then minor. Optional; without it the lab shows the version string.
   */
  modelVersion?: string;
  status: SetStatus;
  /** Member sets only. */
  audience?: Audience;
  /** Investor sets only. */
  activationCase?: "immediate" | "phased";
  disclosure?: string;
  presets?: SetPreset[];
  reference?: ReferenceTables;
  /** investor-v5 sets: firm profiles, business scenarios and investment cases (BP-03 T6). */
  profiles?: AxisOption[];
  scenarios?: AxisOption[];
  investmentCases?: AxisOption[];
  /**
   * investor-v5 sets, engine 05.04: the Small and Large firm terms of the firm
   * mix, each a patch of firm profile inputs over the base (Medium) inputs.
   * The parsed set also carries it in `inputs.firmSizes`, so every scenario
   * resolved from the set holds it (resolveInputs copies it too).
   */
  firmSizes?: FirmSizeTerms;
  /** investor-v5 sets: the lab's segments, each a firm mix with a Year 5 revenue target and Firm-MSO count. */
  segments?: SetSegments;
  /** investor-v5 sets: the preset the lab opens on (FR-75). */
  defaultPreset?: string;
  /** investor-v5 sets: material inputs still flagged illustrative; approval waits until none remain (FR-76). */
  illustrative?: string[];
  /** investor-v5 sets: the date Ralph approved the set; required when reconciled. */
  approvedAt?: string;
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
  if (engine === "investor-v5") return INVESTOR_V5_ENGINE_VERSION;
  return engine === "investor" ? INVESTOR_ENGINE_VERSION : engine === "member" ? MEMBER_ENGINE_VERSION : DILUTION_ENGINE_VERSION;
}

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function text(v: unknown, field: string): string | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== "string" || v.length > TEXT_MAX) throw new SetError(`${field} must be text under ${TEXT_MAX} characters`);
  return v.trim() || undefined;
}

function presetsOf(raw: unknown, baseline: InvestorInputs | InvestorV5Inputs, v5 = false): SetPreset[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw) || raw.length > 12) throw new SetError("presets must be a list of at most 12");
  const ids = new Set<string>();
  return raw.map((p, i) => {
    if (!isRecord(p) || typeof p.id !== "string" || !ID_RE.test(p.id) || ids.has(p.id)) throw new SetError(`preset ${i + 1} needs a unique id`);
    ids.add(p.id);
    const label = text(p.label, `preset ${p.id} label`);
    if (!label || label.length > 80) throw new SetError(`preset ${p.id} needs a short label`);
    if (!isRecord(p.inputs)) throw new SetError(`preset ${p.id} needs inputs`);
    const keys: readonly string[] = v5 ? INVESTOR_V5_KEYS : INVESTOR_KEYS;
    const inputs: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(p.inputs)) {
      // Investor-v5 presets may carry their own Small and Large firm terms (Ralph, 2026-12-15): the full
      // terms for that case, which replace the set's when the lab opens the preset. The engine checks them below.
      if (v5 && k === "firmSizes") {
        if (!isRecord(v)) throw new SetError(`preset ${p.id}: firmSizes must be an object with small and large firm terms`);
        inputs[k] = v;
        continue;
      }
      if (!keys.includes(k) || !isNumber(v)) throw new SetError(`preset ${p.id}: unknown or invalid ${k}`);
      inputs[k] = v;
    }
    try {
      if (v5) investorV5Engine.validate({ ...(baseline as InvestorV5Inputs), ...inputs });
      else investorEngine.validate({ ...(baseline as InvestorInputs), ...inputs });
    } catch (err) {
      throw new SetError(`preset ${p.id}: ${(err as Error).message}`);
    }
    if (!v5) {
      if (p.investors !== undefined) throw new SetError(`preset ${p.id}: investors is for investor-v5 sets only`);
      return { id: p.id, label, inputs };
    }
    if (p.investors !== undefined && typeof p.investors !== "boolean") throw new SetError(`preset ${p.id}: investors must be true or false`);
    return { id: p.id, label, inputs, investors: p.investors === true };
  });
}

const AXIS_LISTS = { profiles: "profile", scenarios: "scenario", investmentCases: "investment" } as const satisfies Record<string, OptionAxis>;
type AxisListField = keyof typeof AXIS_LISTS;
const AXIS_LIST_FIELDS = Object.keys(AXIS_LISTS) as AxisListField[];
const OPTION_VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9.-]{0,19}$/;

/**
 * Checks that a patch touches only the inputs its axis owns (BP-03 T6).
 * Throws a SetError naming the first key that is unknown or owned by another
 * axis (or by the base set), never a figure.
 */
export function validateAxisPatch(axis: OptionAxis, patch: unknown): Partial<InvestorV5Inputs> {
  if (!isRecord(patch)) throw new SetError(`The ${axis} patch must be an object`);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    const owner = axisOf(k);
    // A business scenario may carry its case's own Small and Large terms (Ralph, 2026-12-15), the same terms as
    // the matching preset, so the scenario bar and the Builder apply them too. The engine checks them.
    if (k === "firmSizes" && axis === "scenario") {
      if (!isRecord(v)) throw new SetError("firmSizes must be an object with small and large firm terms");
      out[k] = v;
      continue;
    }
    if (k === "firmSizes") throw new SetError(`firmSizes belongs to the set or a business scenario, not the ${axis} axis`);
    if (!owner) throw new SetError(`${k} is not an input`);
    if (owner !== axis) throw new SetError(`${k} belongs to the ${owner} ${owner === "base" ? "set" : "axis"}, not the ${axis} axis`);
    if (!isNumber(v)) throw new SetError(`${k} must be a number`);
    out[k] = v;
  }
  return out as Partial<InvestorV5Inputs>;
}

function axisListOf(field: AxisListField, raw: unknown, baseline: InvestorV5Inputs): AxisOption[] | undefined {
  if (raw === undefined) return undefined;
  const axis = AXIS_LISTS[field];
  if (!Array.isArray(raw) || raw.length > 12) throw new SetError(`${field} must be a list of at most 12`);
  const ids = new Set<string>();
  return raw.map((o, i) => {
    if (!isRecord(o) || typeof o.id !== "string" || !ID_RE.test(o.id) || ids.has(o.id)) throw new SetError(`${field} ${i + 1} needs a unique id`);
    ids.add(o.id);
    const label = text(o.label, `${field} ${o.id} label`);
    if (!label || label.length > 80) throw new SetError(`${field} ${o.id} needs a short label`);
    if (o.version !== undefined && (typeof o.version !== "string" || !OPTION_VERSION_RE.test(o.version))) throw new SetError(`${field} ${o.id}: version must be a short code`);
    if (o.investors !== undefined && typeof o.investors !== "boolean") throw new SetError(`${field} ${o.id}: investors must be true or false`);
    let inputs: Partial<InvestorV5Inputs>;
    try {
      inputs = validateAxisPatch(axis, o.inputs);
      investorV5Engine.validate({ ...baseline, ...inputs });
    } catch (err) {
      throw new SetError(`${field} ${o.id}: ${(err as Error).message}`);
    }
    return { id: o.id, label, ...(o.version ? { version: o.version as string } : {}), inputs, investors: o.investors === true };
  });
}

/** The lab's segments: a ramp of five percents summing to 100, and up to six segments, each on a firm mix the set offers. */
function segmentsOf(raw: unknown, profiles: AxisOption[] | undefined): SetSegments | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) throw new SetError("segments must be an object with ramp and options");
  const ramp = raw.ramp;
  if (!Array.isArray(ramp) || ramp.length !== 5 || ramp.some((p) => !isNumber(p) || p < 0)) throw new SetError("segments.ramp must be five percents, Year 1 to Year 5");
  if (Math.abs((ramp as number[]).reduce((a, b) => a + b, 0) - 100) > 1e-9) throw new SetError("segments.ramp must sum to 100");
  if (!Array.isArray(raw.options) || raw.options.length === 0 || raw.options.length > 6) throw new SetError("segments.options must list one to six segments");
  const ids = new Set<string>();
  const options = raw.options.map((o, i): SetSegment => {
    if (!isRecord(o) || typeof o.id !== "string" || !ID_RE.test(o.id) || ids.has(o.id)) throw new SetError(`segment ${i + 1} needs a unique id`);
    ids.add(o.id);
    const label = text(o.label, `segment ${o.id} label`);
    if (!label || label.length > 40) throw new SetError(`segment ${o.id} needs a short label`);
    if (typeof o.profile !== "string" || !profiles?.some((p) => p.id === o.profile)) throw new SetError(`segment ${o.id}: profile must name one of the set's firm mixes`);
    if (!isNumber(o.revenueTarget5) || o.revenueTarget5 <= 0) throw new SetError(`segment ${o.id}: revenueTarget5 must be a positive amount ($K)`);
    if (!isNumber(o.firms5) || !Number.isInteger(o.firms5) || o.firms5 < 1) throw new SetError(`segment ${o.id}: firms5 must be a whole number of Firm-MSOs`);
    return { id: o.id, label, profile: o.profile, revenueTarget5: o.revenueTarget5, firms5: o.firms5 };
  });
  return { ramp: [...(ramp as number[])], options };
}

// The business scenarios a set offers (its scenarios list, or its presets read as scenarios).
export { scenariosOf } from "@/lib/scenario/axis-options";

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
  if (raw.modelVersion !== undefined && (typeof raw.modelVersion !== "string" || !/^\d{2}\.\d{2}$/.test(raw.modelVersion))) {
    throw new SetError('modelVersion must look like "05.01"');
  }
  const base = { engine, engineVersion: want, version: raw.version, status: raw.status, ...(raw.modelVersion ? { modelVersion: raw.modelVersion as string } : {}) } as const;

  if (engine === "member") {
    if (raw.audience !== audience) throw new SetError(`The set's audience must be "${String(audience)}"`);
    for (const f of ["activationCase", "disclosure", "presets", "reference", ...AXIS_LIST_FIELDS]) if (raw[f] !== undefined) throw new SetError(`${f} is for investor sets only`);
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
  if (engine !== "investor-v5") {
    for (const f of ["defaultPreset", "illustrative", "approvedAt", "segments", ...AXIS_LIST_FIELDS]) if (raw[f] !== undefined) throw new SetError(`${f} is for investor-v5 sets only`);
  }
  if (engine === "investor-v5") return parseV5Set(raw, base);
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

const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

/** An investor-v5 set (FR-76): every input present, presets with investor visibility, approval rules. */
function parseV5Set(raw: Record<string, unknown>, base: Pick<AssumptionSet<unknown>, "engine" | "engineVersion" | "version" | "status" | "modelVersion">): AssumptionSet<unknown> {
  if (raw.activationCase !== undefined) throw new SetError("activationCase is not used by investor-v5 sets; the ramp is an input");
  // Engine 05.03: a set written for 05.02 holds none of the 05.03 keys; they are set
  // to their declared defaults, which reproduce 05.02 (upgradeTo0503). A set with
  // some 05.03 keys and not others is refused below as missing inputs. Engine 05.04
  // does the same for its keys (upgradeTo0504): every cohort Medium, launches from
  // the plan, no revenue target.
  // A stored set is the parsed set, which also carries the firm terms in inputs.firmSizes
  // (see above): read them back from there, and they must agree with the set's own field.
  const rawInputs = isRecord(raw.inputs) ? { ...raw.inputs } : raw.inputs;
  let carried: unknown;
  if (isRecord(rawInputs) && "firmSizes" in rawInputs) {
    carried = rawInputs.firmSizes;
    delete rawInputs.firmSizes;
    if (raw.firmSizes !== undefined && JSON.stringify(carried) !== JSON.stringify(raw.firmSizes)) {
      throw new SetError("inputs.firmSizes differs from the set's firmSizes");
    }
  }
  const numbers = upgradeToCurrent(rawInputs) as InvestorV5Inputs;
  if (!isRecord(numbers)) throw new SetError("inputs must be an object");
  // Engine 05.04: the Small and Large firm terms, from the set's own field; the engine checks them.
  const sizesRaw = raw.firmSizes ?? carried;
  if (sizesRaw !== undefined && !isRecord(sizesRaw)) throw new SetError("firmSizes must be an object with small and large firm terms");
  const firmSizes = sizesRaw as FirmSizeTerms | undefined;
  const inputs: InvestorV5Inputs = firmSizes ? { ...numbers, firmSizes } : numbers;
  const extra = Object.keys(numbers).filter((k) => !(INVESTOR_V5_KEYS as readonly string[]).includes(k));
  if (extra.length) throw new SetError(`inputs has unknown fields: ${extra.join(", ")}`);
  // No silent fallbacks (contract C1): every v5 input is stated.
  const missing = INVESTOR_V5_KEYS.filter((k) => !(k in numbers));
  if (missing.length) throw new SetError(`inputs is missing: ${missing.join(", ")}`);
  try {
    investorV5Engine.validate(inputs);
  } catch (err) {
    throw new SetError(`inputs: ${(err as Error).message}`);
  }
  const presets = presetsOf(raw.presets, inputs, true);
  const axes: Partial<Record<AxisListField, AxisOption[]>> = {};
  for (const field of AXIS_LIST_FIELDS) {
    const list = axisListOf(field, raw[field], inputs);
    if (list) axes[field] = list;
  }
  const segments = segmentsOf(raw.segments, axes.profiles);
  let defaultPreset: string | undefined;
  if (raw.defaultPreset !== undefined) {
    if (typeof raw.defaultPreset !== "string" || !presets?.some((p) => p.id === raw.defaultPreset)) throw new SetError("defaultPreset must name one of the presets");
    defaultPreset = raw.defaultPreset;
  }
  let illustrative: string[] | undefined;
  if (raw.illustrative !== undefined) {
    if (!Array.isArray(raw.illustrative) || raw.illustrative.some((k) => typeof k !== "string" || !(V5_MATERIAL_KEYS as readonly string[]).includes(k))) {
      throw new SetError(`illustrative must list material inputs only: ${V5_MATERIAL_KEYS.join(", ")}`);
    }
    illustrative = [...new Set(raw.illustrative as string[])];
  }
  const approvedAt = raw.approvedAt === undefined ? undefined : typeof raw.approvedAt === "string" && DATE_RE.test(raw.approvedAt) ? raw.approvedAt : null;
  if (approvedAt === null) throw new SetError('approvedAt must look like "2026-12-11"');
  if (base.status === "reconciled") {
    if (illustrative?.length) throw new SetError(`A set cannot be approved while inputs are flagged illustrative: ${illustrative.join(", ")}`);
    if (!approvedAt) throw new SetError("An approved (reconciled) set needs approvedAt");
  } else if (approvedAt) {
    throw new SetError("approvedAt is for reconciled sets only");
  }
  return {
    ...base,
    disclosure: text(raw.disclosure, "disclosure"),
    presets,
    ...axes,
    reference: referenceOf(raw.reference),
    ...(defaultPreset ? { defaultPreset } : {}),
    ...(illustrative ? { illustrative } : {}),
    ...(approvedAt ? { approvedAt } : {}),
    ...(firmSizes ? { firmSizes } : {}),
    ...(segments ? { segments } : {}),
    inputs,
  };
}

/** Whether a v5 set may be served to investors: approved, with nothing flagged illustrative. */
export const isApprovedV5 = (set: AssumptionSet<unknown> | null): boolean =>
  !!set && set.engine === "investor-v5" && set.status === "reconciled" && !!set.approvedAt && !set.illustrative?.length;

/** The presets a viewer sees: staff see all; investors only those marked for them (v5) or all (v4). */
export function presetsFor(set: AssumptionSet<unknown>, viewer: "investor" | "staff"): SetPreset[] {
  const all = set.presets ?? [];
  if (viewer === "staff" || set.engine !== "investor-v5") return all;
  return all.filter((p) => p.investors);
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
 * The investor set a participant is served (FR-76): the v5 set once it is
 * approved, otherwise the investor-v4 set. Staff read either with currentSet.
 */
export async function servedInvestorSet(
  programSlug: string,
  now = new Date(),
): Promise<{ engine: "investor-v5"; set: AssumptionSet<InvestorV5Inputs> } | { engine: "investor"; set: AssumptionSet<InvestorInputs> | null }> {
  const v5 = await currentSet<InvestorV5Inputs>(programSlug, "investor-v5", undefined, now);
  if (v5 && isApprovedV5(v5)) return { engine: "investor-v5", set: v5 };
  return { engine: "investor", set: await currentSet<InvestorInputs>(programSlug, "investor", undefined, now) };
}

/**
 * Store a set and point current.json at it: for the upload script and the
 * checks. The set is parsed first, so nothing invalid is ever stored.
 *
 * A version, once uploaded, never changes (Ralph, 2026-12-11; BP-02 contract
 * fixture 7, historical snapshots are immutable). A changed set, approval
 * included, needs a new version string. Uploading the same set again is
 * allowed and only moves current.json, so a failed upload can be retried.
 */
/** The versions uploaded for a program's set, oldest first by name (the model workbook picks the next free one). */
export async function listSetVersions(programSlug: string, engine: SetEngine, audience?: Audience): Promise<string[]> {
  if (!PROGRAM_RE.test(programSlug)) throw new SetError("Invalid program");
  const svc = client();
  if (!svc) throw new SetError("Storage is not configured");
  const prefix = `${programSlug}/assumptions/${setFolder(engine, audience)}/`;
  const out: string[] = [];
  for await (const b of svc.getContainerClient(INVESTOR_CONTAINER).listBlobsFlat({ prefix })) {
    const v = b.name.slice(prefix.length).replace(/\.json$/, "");
    if (VERSION_RE.test(v)) out.push(v);
  }
  return out.sort();
}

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
  const versionBody = JSON.stringify(set);
  const versionBlob = container.getBlockBlobClient(`${programSlug}/assumptions/${folder}/${set.version}.json`);
  try {
    await versionBlob.upload(versionBody, Buffer.byteLength(versionBody), {
      blobHTTPHeaders: { blobContentType: "application/json", blobCacheControl: "no-store" },
      conditions: { ifNoneMatch: "*" },
    });
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode !== 409) throw err;
    const stored = (await versionBlob.downloadToBuffer()).toString("utf8");
    if (stored !== versionBody) throw new SetError(`Version ${set.version} is already uploaded and cannot change. Give the set a new version, such as ${set.version}b.`);
  }
  await put("current.json", { version: set.version });
  cache.delete(`${programSlug}/${folder}`);
  return set;
}
