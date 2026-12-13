/**
 * Shared scenario types (contract C4, projects/engagement-method/notes/contracts.md).
 *
 * The engines are pure: no I/O, no default figures. Approved assumption sets
 * come from private storage through the host (task 008); tests use synthetic
 * fixtures. All money is USD thousands unless a field says otherwise.
 */

/** "investor-v5" is the commercial-v2 investor model (BP-02); its rows sit beside the investor-v4 rows. */
export type EngineId = "investor" | "investor-v5" | "member";
export type Audience = "law" | "corporate";

export type EngineModule<I, O> = {
  /** "investor-v4", "mlo-v3". */
  ENGINE_VERSION: string;
  /** Throws an Error with a readable message. */
  validate(inputs: I): void;
  /** Pure; every view's outputs the server stores. */
  calculate(inputs: I): O;
  /** Merges a stored scenario over the current baseline and validates it; throws on an unknown version. */
  migrate(fromVersion: string, inputs: unknown, baseline: I): I;
};

/**
 * Snapshot lifecycle states (BP-03 contract L2). Old rows without a state
 * read as exploratory with no parent.
 */
export const SNAPSHOT_LIFECYCLES = ["approved-canonical", "exploratory", "business-case", "operating-plan", "actual"] as const;
export type SnapshotLifecycle = (typeof SNAPSHOT_LIFECYCLES)[number];

/** A pinned axis of a scenario (profile, scenario or investment case) and its version. */
export type SnapshotAxisRef = { id: string; version: string };
export type SnapshotAxes = { profile?: SnapshotAxisRef; scenario?: SnapshotAxisRef; investment?: SnapshotAxisRef };

/**
 * The L2 lineage and lifecycle fields (BP-03 contract L2). All optional, so
 * every snapshot written before them stays a valid `Snapshot`.
 */
export type SnapshotLineageFields<I> = {
  snapshotId?: string;
  /** The snapshot this one was forked from; absent or null for a root. */
  parentId?: string | null;
  /** The contact (or staff identity) that created it. */
  owner?: string;
  /** The program and engagement it belongs to. */
  tenant?: { program: string; engagement?: string };
  lifecycle?: SnapshotLifecycle;
  label?: string;
  /** Output schema, for example "commercial-v2". */
  schema?: string;
  /** The model's release as people read it, for example "05.01". */
  modelVersion?: string;
  /** The assumption set (its version) the inputs were merged over. */
  setId?: string;
  axes?: SnapshotAxes;
  /** Inputs changed relative to the parent or the set. */
  overrides?: Partial<I>;
  /** SHA-256 of the canonical JSON of the inputs. */
  inputHash?: string;
  /** SHA-256 of the canonical JSON of the outputs. */
  outputHash?: string;
  /** When the outputs were calculated. */
  asOf?: string;
  /** From when an operating plan or business case applies. */
  effectiveDate?: string;
  approval?: { by: string; at: string };
  disclosures?: string[];
};

/** What a share request carries. Outputs are recomputed on the server, never taken from the browser. */
export type Snapshot<I> = {
  schemaVersion: 1;
  engineVersion: string;
  engine: EngineId;
  audience?: Audience;
  inputs: I;
  createdAt: string;
} & SnapshotLineageFields<I>;

export function snapshot<I>(engine: EngineId, engineVersion: string, inputs: I, audience?: Audience): Snapshot<I> {
  return {
    schemaVersion: 1,
    engineVersion,
    engine,
    ...(audience ? { audience } : {}),
    inputs: JSON.parse(JSON.stringify(inputs)) as I,
    createdAt: new Date().toISOString(),
  };
}

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/**
 * Numeric fields of `stored` that the baseline also has, over the baseline.
 * Unknown keys and non-numbers are dropped; missing keys keep the baseline value.
 */
export function mergeNumbers<T extends Record<string, number>>(stored: unknown, baseline: T): T {
  const out = { ...baseline };
  if (!isRecord(stored)) return out;
  for (const key of Object.keys(baseline)) {
    const v = stored[key];
    if (typeof v === "number" && Number.isFinite(v)) (out as Record<string, number>)[key] = v;
  }
  return out;
}

/**
 * A validated preview of an assistant's proposed change (contract C5, Phase 3).
 * Rejects unknown fields and non-numbers; nothing is applied until the user confirms.
 */
export function previewPatch<T extends Record<string, number>>(current: T, patch: unknown, validate: (a: T) => void): T {
  if (!isRecord(patch)) throw new Error("Expected an object of assumptions");
  const next = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (!Object.prototype.hasOwnProperty.call(current, key) || typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`Unknown or invalid assumption: ${key}`);
    }
    (next as Record<string, number>)[key] = value;
  }
  validate(next);
  return next;
}
