/**
 * SERVER-ONLY. Never import this module from a client component; the
 * import-graph test (src/components/scenario/import-graph.test.ts) enforces it.
 *
 * The released result an audience is served (BP-03 contract L4, task 063):
 * the audience's current release, the snapshot it pins (stored write-once at
 * `<program>/snapshots/<snapshotId>.json` by release-admin.ts) and the engine
 * result of that snapshot, verified before anything renders.
 *
 * - No release published for the audience (or storage not configured): null.
 *   The surface keeps its pre-release behavior, which it states as such.
 * - A release exists but its snapshot is missing, was calculated by another
 *   engine or engine version, does not match the release's output hash, or
 *   does not reproduce its stored hashes: an explicit error state. The caller
 *   shows that the release cannot be read; it never swaps in another figure
 *   source (a snapshot is never recalculated on a newer engine silently,
 *   commercial-v2 C1).
 *
 * Ids, hashes and reasons only: no figure is logged or put in a reason.
 */
import { cachedFor, CAMPAIGN_TTL_MS } from "@/lib/ttl-cache";
import { readStoredSnapshot } from "./release-admin";
import { blobReleaseStore, currentRelease, type Release, type ReleaseStore } from "./releases";
import { verifySnapshot } from "./snapshot";
import type { Audience } from "./types";
import { calculate as calculateV5, INVESTOR_V5_ENGINE_VERSION, type InvestorV5Inputs, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";

/** The stored snapshot record a release pins, as release-admin stores it. */
export type ReleasedSnapshot = {
  snapshotId: string;
  engine: string;
  engineVersion: string;
  inputHash: string;
  outputHash: string;
  inputs: InvestorV5Inputs;
  setId?: string;
  modelVersion?: string;
  label?: string;
};

export type Released<O = InvestorV5Outputs> =
  | { ok: true; release: Release; snapshot: ReleasedSnapshot; result: O }
  /** A release is published but cannot be served as released. `release` is null when even the pointer could not be read. */
  | { ok: false; release: Release | null; reason: string };

/** Storage and engine, injectable for tests. The engine defaults to investor-v5, the engine release 1 pins. */
export type ReleasedDeps<O = InvestorV5Outputs> = {
  store?: ReleaseStore | null;
  engine?: string;
  engineVersion?: string;
  calculate?: (inputs: InvestorV5Inputs) => O;
};

const fail = (release: Release | null, reason: string) => ({ ok: false as const, release, reason });

/**
 * The audience's released result, or null when no release is published for
 * it. See the module note for the error state.
 */
export async function releasedResult<O = InvestorV5Outputs>(program: string, audience: Audience, deps: ReleasedDeps<O> = {}): Promise<Released<O> | null> {
  const store = deps.store === undefined ? blobReleaseStore() : deps.store;
  if (!store) return null;
  const engine = deps.engine ?? "investor-v5";
  const engineVersion = deps.engineVersion ?? INVESTOR_V5_ENGINE_VERSION;
  const calculate = deps.calculate ?? (calculateV5 as unknown as (inputs: InvestorV5Inputs) => O);

  let release: Release | null;
  try {
    release = await currentRelease({ store }, program, audience);
  } catch {
    return fail(null, `The ${audience} release could not be read`);
  }
  if (!release) return null;

  let stored: Record<string, unknown> | null;
  try {
    stored = await readStoredSnapshot({ store }, program, release.snapshotId);
  } catch {
    return fail(release, `The snapshot of release ${release.releaseId} could not be read`);
  }
  if (!stored) return fail(release, `Release ${release.releaseId} pins snapshot ${release.snapshotId}, which is not stored`);
  const s = stored as unknown as ReleasedSnapshot;
  if (s.snapshotId !== release.snapshotId) return fail(release, `The stored snapshot is not ${release.snapshotId}`);
  if (s.engine !== engine) return fail(release, `Snapshot ${s.snapshotId} was calculated by ${String(s.engine)}, not ${engine}`);
  if (s.engineVersion !== engineVersion) {
    return fail(release, `Snapshot ${s.snapshotId} was calculated on engine ${String(s.engineVersion)}; this site runs ${engineVersion}. Release it again as a new snapshot.`);
  }
  if (s.outputHash !== release.outputHash) return fail(release, `Snapshot ${s.snapshotId} does not carry the output hash release ${release.releaseId} pins`);

  let result: O | undefined;
  let verified = false;
  try {
    // One calculation: verifySnapshot hashes what `recompute` returns, and that result is the one served.
    verified = verifySnapshot(s, (inputs) => (result = calculate(inputs)));
  } catch {
    return fail(release, `Snapshot ${s.snapshotId} could not be recalculated`);
  }
  if (!verified || result === undefined) return fail(release, `Snapshot ${s.snapshotId} does not reproduce its stored hashes`);
  return { ok: true, release, snapshot: s, result };
}

/**
 * The release a campaign's investors are served, as releasedResult reads it, kept briefly (ttl-cache.ts) so
 * Our Pitch and the Scenario Lab do not read and check the snapshot on every visit. Publishing or rolling back
 * on this instance drops it; other instances follow within a minute.
 */
export function servedRelease(program: string, audience: Audience): Promise<Released | null> {
  return cachedFor(`release:${program}:${audience}`, CAMPAIGN_TTL_MS, () => releasedResult(program, audience));
}
