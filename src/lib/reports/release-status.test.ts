import { test } from "node:test";
import assert from "node:assert/strict";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { publishSnapshot, type SnapshotRef } from "./release-admin";
import { isOlderRelease, pinnedSnapshot, publishGate, releaseStatus, versionText, type LiveModel } from "./release-status";
import { currentRelease, memoryReleaseStore, readPointer, ReleaseError, type ReleaseDeps } from "./releases";

// Synthetic versions, ids and hashes only: no figures.
const live: LiveModel = { version: "2026-12-20", modelVersion: "09.02", caseLabel: "Synthetic Case" };
const release = { releaseId: "investor-20261201-090000", approvedBy: "approver@example.test", approvedAt: "2026-12-01T09:00:00.000Z" };
const fmt = (iso: string) => iso.slice(0, 10);

test("the version reads as the model release with the set version", () => {
  assert.equal(versionText(live), "09.02 (set 2026-12-20)");
  assert.equal(versionText({ version: "2026-12-20" }), "2026-12-20");
});

test("the set behind a snapshot comes from the stored record, or from a served-set id", () => {
  assert.deepEqual(pinnedSnapshot("set-2026-12-20-0123456789ab", null), { version: "2026-12-20", modelVersion: null, fromServedSet: true });
  assert.deepEqual(pinnedSnapshot("set-2026-12-20-0123456789ab", { setId: "2026-12-20", modelVersion: "09.02" }), { version: "2026-12-20", modelVersion: "09.02", fromServedSet: true });
  assert.deepEqual(pinnedSnapshot("shared-abc", { setId: "2026-12-20" }), { version: "2026-12-20", modelVersion: null, fromServedSet: false });
  assert.deepEqual(pinnedSnapshot("snap-1", null), { version: null, modelVersion: null, fromServedSet: false });
});

test("no release: investors see the live model's default case", () => {
  const s = releaseStatus(null, null, live, fmt);
  assert.equal(s.state, "none");
  assert.equal(s.current, "No release yet: investors see the live model's Synthetic Case (version 09.02 (set 2026-12-20)).");
  assert.equal(s.comparison, "");
  assert.equal(releaseStatus(null, null, null, fmt).state, "none");
});

test("a release of the live version, from the served set, matches", () => {
  const s = releaseStatus(release, { version: "2026-12-20", modelVersion: "09.02", fromServedSet: true }, live, fmt);
  assert.equal(s.state, "matches");
  assert.equal(s.current, "Published: release investor-20261201-090000, model 09.02 (set 2026-12-20), approved by approver@example.test on 2026-12-01.");
  assert.equal(s.comparison, "Matches the live model.");
});

test("a release of an older version is behind and says so plainly", () => {
  const s = releaseStatus(release, { version: "2026-12-10", modelVersion: "09.01", fromServedSet: true }, live, fmt);
  assert.equal(s.state, "behind");
  assert.equal(s.comparison, "The live model is version 09.02 (set 2026-12-20); investors still see version 09.01 (set 2026-12-10). Publish to bring them up to date.");
  assert.equal(releaseStatus(release, { version: null, fromServedSet: false }, live, fmt).state, "behind", "an unrecorded version is behind");
});

test("a release of the live version from another snapshot is not the default case", () => {
  const s = releaseStatus(release, { version: "2026-12-20", fromServedSet: false }, live, fmt);
  assert.equal(s.state, "other");
  assert.match(s.comparison, /not on its Synthetic Case/);
});

test("the one-click publish is for approvers only, and never when it would change nothing", () => {
  assert.deepEqual(publishGate({ approver: false, state: "behind", live, storage: true }), { allowed: false, reason: "Only the approvers named in PLAN_APPROVERS can publish." });
  assert.equal(publishGate({ approver: true, state: "matches", live, storage: true }).reason, "Investors already see the live model.");
  assert.equal(publishGate({ approver: true, state: "none", live: null, storage: true }).allowed, false);
  assert.equal(publishGate({ approver: true, state: "behind", live, storage: false }).allowed, false);
  for (const state of ["none", "behind", "other"] as const) assert.deepEqual(publishGate({ approver: true, state, live, storage: true }), { allowed: true, reason: "" });
});

test("a release approved before the published one is older: publishing it rolls back", () => {
  const newer = { releaseId: "investor-20261210-090000", approvedAt: "2026-12-10T09:00:00.000Z" };
  const older = { releaseId: "investor-20261201-090000", approvedAt: "2026-12-01T09:00:00.000Z" };
  assert.equal(isOlderRelease(older, newer), true);
  assert.equal(isOlderRelease(newer, older), false);
  assert.equal(isOlderRelease(older, null), false, "nothing published: nothing to roll back");
  assert.equal(isOlderRelease(newer, newer), false);
  assert.equal(isOlderRelease({ ...older, approvedAt: "" }, newer), true, "the id stands in for a missing time");
});

// ---------------------------------------------------------------------------
// The one-click publish: stage, approve and publish in one step
// ---------------------------------------------------------------------------

const PROGRAM = "synthetic-program";
const approver: Principal = { userId: "approver1", userDetails: "approver@example.test", identityProvider: "aad", roles: ["admin", "investor"] };
const other: Principal = { userId: "other1", userDetails: "other@example.test", identityProvider: "aad", roles: ["admin", "investor"] };

function deps(): ReleaseDeps & { store: ReturnType<typeof memoryReleaseStore> } {
  let t = Date.UTC(2026, 11, 17, 9);
  return { store: memoryReleaseStore(), isApprover: (p) => canApprove(p, "aad:approver1"), now: () => new Date((t += 60_000)) };
}

const served = (version: string, h: string): SnapshotRef & Record<string, unknown> => ({
  snapshotId: `set-${version}-${h.repeat(12)}`,
  inputHash: h.repeat(64),
  outputHash: h.repeat(64),
  inputs: { syntheticInput: h },
  setId: version,
  lifecycle: "approved-canonical",
});

test("the one-click publish stores, approves as the signed-in approver and publishes the served set", async () => {
  const d = deps();
  const first = await publishSnapshot(d, PROGRAM, { audience: "investor", snapshot: served("2026-12-10", "a"), rendererVersion: "1", releaseId: "investor-20261210-090000", rationale: "Synthetic.", approver });
  assert.equal(first.pointer.releaseId, "investor-20261210-090000");
  assert.equal(first.release.approvedBy, "approver@example.test");
  assert.equal(first.release.supersedes, undefined);
  const cur = await currentRelease(d, PROGRAM, "investor");
  assert.equal(cur?.snapshotId, "set-2026-12-10-aaaaaaaaaaaa");

  const second = await publishSnapshot(d, PROGRAM, { audience: "investor", snapshot: served("2026-12-20", "b"), rendererVersion: "1", releaseId: "investor-20261220-090000", rationale: "Synthetic.", approver });
  assert.equal(second.release.supersedes, "investor-20261210-090000", "the new release supersedes the one it replaces, so rollback works");
  assert.deepEqual(second.release.changedParameters, ["syntheticInput"]);
  const pinned = pinnedSnapshot(second.release.snapshotId, null);
  assert.equal(releaseStatus(second.release, pinned, { version: "2026-12-20", caseLabel: null }, fmt).state, "matches");
  assert.equal(await readPointer(d, PROGRAM, "investor-plan"), null, "the other audience is untouched");
});

test("the one-click publish refuses anyone but an approver, before any write", async () => {
  const d = deps();
  for (const who of [other, null]) {
    await assert.rejects(
      publishSnapshot(d, PROGRAM, { audience: "investor", snapshot: served("2026-12-10", "a"), rendererVersion: "1", releaseId: "investor-20261210-090000", rationale: "Synthetic.", approver: who }),
      ReleaseError,
    );
  }
  assert.deepEqual(d.store.names(), [], "nothing was written");
});
