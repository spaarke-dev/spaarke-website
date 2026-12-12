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

/** What a share request carries. Outputs are recomputed on the server, never taken from the browser. */
export type Snapshot<I> = {
  schemaVersion: 1;
  engineVersion: string;
  engine: EngineId;
  audience?: Audience;
  inputs: I;
  createdAt: string;
};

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
