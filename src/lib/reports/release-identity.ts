/**
 * What a surface needs to know about the release it shows (BP-03 contract L4,
 * task 063): its ids, its approval date, and which exhibits it pins for that
 * surface. Pure and figure-free: no storage, no node imports, so the lab's
 * browser code can read it. The server-only loader is `released.ts`.
 */
import { CONSUMERS, type Surface } from "./dependencies";
import type { Variant } from "./types";

/** One pinned exhibit, as a key: `<exhibitId>@<version>@<variant>`. */
export const pinKey = (exhibitId: string, version: number, variant: Variant): string => `${exhibitId}@${version}@${variant}`;

/** The manifest fields this module reads (a `Release` from releases.ts satisfies it). */
export type ManifestLike = {
  releaseId: string;
  snapshotId: string;
  approvedAt: string;
  exhibits: readonly { exhibitId: string; version: number; variant: Variant; consumer: string }[];
};

/** The surface a consumer id belongs to: from the dependency index, else the id's prefix (`our-pitch.x`). */
function surfaceOf(consumer: string): string {
  return CONSUMERS.find((c) => c.consumerId === consumer)?.surface ?? consumer.split(".")[0];
}

/** The exhibits a release pins for one surface, as `pinKey`s. */
export function pinnedFor(release: ManifestLike, surface: Surface): string[] {
  return [...new Set(release.exhibits.filter((e) => surfaceOf(e.consumer) === surface).map((e) => pinKey(e.exhibitId, e.version, e.variant)))];
}

/**
 * Whether a surface may render an exhibit from the release: only when the
 * manifest pins it for that surface at this exact id, version and variant.
 * Anything else is pending release, never a live figure.
 */
export function isPinned(release: ManifestLike, surface: Surface, exhibitId: string, version: number, variant: Variant): boolean {
  return pinnedFor(release, surface).includes(pinKey(exhibitId, version, variant));
}

/** The approval date, yyyy-mm-dd. */
export const approvalDay = (approvedAt: string): string => approvedAt.slice(0, 10);

/** The identity fields an exhibit footer prints for a released snapshot. */
export function releasedIdentity(release: Pick<ManifestLike, "releaseId" | "snapshotId" | "approvedAt">): { scenarioLabel: string; snapshotId: string; asOf: string } {
  const day = approvalDay(release.approvedAt);
  return { scenarioLabel: `Release ${release.releaseId}, approved ${day}`, snapshotId: release.snapshotId, asOf: day };
}

/**
 * What the lab receives about the investor release: ids, the approval date,
 * the exhibits pinned for the lab and the released snapshot's inputs (the
 * scenario the lab opens on). No outputs: the lab calculates live.
 */
export type LabRelease = {
  releaseId: string;
  snapshotId: string;
  approvedAt: string;
  pinned: string[];
  inputs: Record<string, number>;
};

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** True when the scenario in front is the released one: every input key equal, none missing on either side. */
export function isReleasedScenario(value: Readonly<Record<string, unknown>>, released: Pick<LabRelease, "inputs">): boolean {
  const keys = new Set([...Object.keys(value), ...Object.keys(released.inputs)]);
  for (const k of keys) if (!(k in value) || !(k in released.inputs) || !same(value[k], released.inputs[k])) return false;
  return true;
}
