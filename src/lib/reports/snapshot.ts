/**
 * Scenario snapshots with lineage and lifecycle (BP-03 contract L2, task 002).
 *
 * A snapshot is an immutable record of one engine run: inputs, outputs, the
 * hashes of both, and where it came from. Re-running a snapshot on the same
 * engine reproduces its output hash; a change of inputs or engine is a new
 * snapshot with the old one as parent, never an edit.
 *
 * Server-side only: hashing uses node:crypto (through commercial/stamp.ts).
 * The registry, types and metrics modules of this library stay free of node
 * imports; only this module hashes.
 */
import { randomBytes, createHash } from "node:crypto";
import { canonicalJson, inputHash as hashInputs } from "@/lib/scenario/commercial/stamp";
import { SNAPSHOT_LIFECYCLES, type Audience, type EngineId, type Snapshot, type SnapshotLifecycle, type SnapshotLineageFields } from "@/lib/scenario/types";

/** A complete snapshot: the request shape plus its outputs and the fields every new record carries. */
export type SnapshotRecord<I, O> = Snapshot<I> & {
  snapshotId: string;
  parentId: string | null;
  lifecycle: SnapshotLifecycle;
  inputHash: string;
  outputHash: string;
  asOf: string;
  outputs: O;
};

/** What the caller knows about a run besides its inputs and outputs. */
export type SnapshotMeta<I> = Omit<SnapshotLineageFields<I>, "inputHash" | "outputHash">;

/** The engine run a snapshot records. */
export type EngineRun<I, O> = {
  engine: EngineId;
  engineVersion: string;
  audience?: Audience;
  inputs: I;
  outputs: O;
};

/** SHA-256 of the canonical JSON of an input object (the stamp.ts hash). */
export const snapshotInputHash = (inputs: unknown): string => hashInputs(inputs);

/** SHA-256 of the canonical JSON of the outputs: equal outputs hash equally whatever the key order. */
export const outputHash = (outputs: unknown): string => createHash("sha256").update(canonicalJson(outputs)).digest("hex");

/** A new snapshot id: 16 hex characters. The store uses its own row ids instead. */
export const newSnapshotId = (): string => randomBytes(8).toString("hex");

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Build an immutable snapshot record from one engine run. */
export function makeSnapshot<I, O>(run: EngineRun<I, O>, meta: SnapshotMeta<I> = {}, now = new Date()): SnapshotRecord<I, O> {
  const inputs = clone(run.inputs);
  const outputs = clone(run.outputs);
  const at = now.toISOString();
  return {
    ...meta,
    schemaVersion: 1,
    engine: run.engine,
    engineVersion: run.engineVersion,
    ...(run.audience ? { audience: run.audience } : {}),
    inputs,
    outputs,
    createdAt: at,
    snapshotId: meta.snapshotId ?? newSnapshotId(),
    parentId: meta.parentId ?? null,
    lifecycle: meta.lifecycle ?? "exploratory",
    inputHash: snapshotInputHash(inputs),
    outputHash: outputHash(outputs),
    asOf: meta.asOf ?? at,
  };
}

/**
 * Re-run a snapshot and compare. True when the stored inputs still hash to
 * the stored input hash and the recomputed outputs hash to the stored output
 * hash. `recompute` must be the engine of `s.engineVersion`: a snapshot is
 * never checked against a newer engine silently (commercial-v2 C1).
 */
export function verifySnapshot<I, O>(s: Pick<SnapshotRecord<I, O>, "inputs" | "inputHash" | "outputHash">, recompute: (inputs: I) => O): boolean {
  if (snapshotInputHash(s.inputs) !== s.inputHash) return false;
  return outputHash(recompute(clone(s.inputs))) === s.outputHash;
}

/**
 * Fork a snapshot: a new exploratory record with the parent's inputs and the
 * overrides over them, recalculated with `calculate`. The parent is read,
 * never changed, and the fork can never take the parent's id.
 */
export function forkSnapshot<I extends object, O>(
  parent: SnapshotRecord<I, unknown>,
  overrides: Partial<I>,
  meta: Omit<SnapshotMeta<I>, "parentId" | "lifecycle" | "overrides" | "approval"> & { engineVersion?: string },
  calculate: (inputs: I) => O,
  now = new Date(),
): SnapshotRecord<I, O> {
  const { engineVersion, ...rest } = meta;
  if (rest.snapshotId !== undefined && rest.snapshotId === parent.snapshotId) throw new Error("A fork cannot take its parent's snapshot id");
  const inputs = { ...clone(parent.inputs), ...clone(overrides) } as I;
  const fork = makeSnapshot(
    { engine: parent.engine, engineVersion: engineVersion ?? parent.engineVersion, audience: parent.audience, inputs, outputs: calculate(clone(inputs)) },
    {
      owner: parent.owner,
      tenant: parent.tenant,
      schema: parent.schema,
      modelVersion: parent.modelVersion,
      setId: parent.setId,
      axes: parent.axes,
      ...rest,
      parentId: parent.snapshotId,
      lifecycle: "exploratory",
      overrides: clone(overrides),
    },
    now,
  );
  assertNotParent(fork.snapshotId, parent.snapshotId);
  return fork;
}

/** Guard for every write of a fork: it may never land on its parent's record. */
export function assertNotParent(snapshotId: string, parentId: string | null | undefined): void {
  if (parentId && snapshotId === parentId) throw new Error("A fork cannot write its parent's snapshot");
}

/** The lineage of any stored snapshot, old or new, with the defaults for rows written before L2. */
export type SnapshotLineage = {
  snapshotId: string | null;
  parentId: string | null;
  lifecycle: SnapshotLifecycle;
  inputHash: string | null;
  outputHash: string | null;
  setId: string | null;
  modelVersion: string | null;
  asOf: string | null;
};

const str = (x: unknown): string | null => (typeof x === "string" && x ? x : null);

/**
 * Read lineage from a stored snapshot or table row. Rows from before L2 have
 * none of these fields: they read as exploratory with no parent, and an
 * unknown lifecycle value reads as exploratory too.
 */
export function readLineage(row: unknown): SnapshotLineage {
  const r = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
  const lifecycle = (SNAPSHOT_LIFECYCLES as readonly string[]).includes(r.lifecycle as string) ? (r.lifecycle as SnapshotLifecycle) : "exploratory";
  return {
    snapshotId: str(r.snapshotId),
    parentId: str(r.parentId),
    lifecycle,
    inputHash: str(r.inputHash),
    outputHash: str(r.outputHash),
    setId: str(r.setId),
    modelVersion: str(r.modelVersion),
    asOf: str(r.asOf) ?? str(r.createdAt),
  };
}
