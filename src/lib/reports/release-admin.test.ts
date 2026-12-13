import { test } from "node:test";
import assert from "node:assert/strict";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { CONSUMERS } from "./dependencies";
import {
  approveProposal,
  buildManifest,
  consumersFor,
  diffSummary,
  knownReleaseIds,
  newReleaseId,
  readStoredSnapshot,
  RELEASE_ONE_AUDIENCES,
  snapshotBlobName,
  stageProposal,
  type SnapshotRef,
} from "./release-admin";
import { currentRelease, memoryReleaseStore, publishRelease, readPointer, ReleaseError, type ReleaseDeps } from "./releases";

// Synthetic ids and hashes only: no figures.
const PROGRAM = "synthetic-program";
const approver: Principal = { userId: "approver1", userDetails: "approver@example.test", identityProvider: "aad", roles: ["admin", "investor"] };
const other: Principal = { userId: "other1", userDetails: "other@example.test", identityProvider: "aad", roles: ["admin", "investor"] };

function deps(): ReleaseDeps & { store: ReturnType<typeof memoryReleaseStore> } {
  let t = Date.UTC(2026, 11, 13, 9);
  return { store: memoryReleaseStore(), isApprover: (p) => canApprove(p, "aad:approver1"), now: () => new Date((t += 60_000)) };
}

const snap = (id: string, inputs: Record<string, unknown>, h = "a"): SnapshotRef & Record<string, unknown> => ({
  snapshotId: id,
  inputHash: h.repeat(64),
  outputHash: h.repeat(64),
  inputs,
  lifecycle: "approved-canonical",
});

test("the manifest lists every consumer of the audience, and only those", () => {
  for (const audience of RELEASE_ONE_AUDIENCES) {
    const m = buildManifest(audience, "1");
    const expected = CONSUMERS.filter((c) => c.audience === audience);
    assert.ok(expected.length > 0, `${audience} has consumers`);
    assert.deepEqual(
      m.map((e) => e.consumer),
      expected.map((c) => c.consumerId),
    );
    m.forEach((e, i) => {
      assert.equal(e.exhibitId, expected[i].exhibitId);
      assert.equal(e.variant, expected[i].variant);
      assert.equal(e.rendererVersion, "1");
      assert.ok(Number.isInteger(e.version) && e.version >= 1);
    });
  }
  assert.deepEqual(consumersFor("public"), []);
});

test("an unregistered exhibit in the consumer list is refused", () => {
  assert.throws(() => buildManifest("investor", "1", [{ consumerId: "x.y", surface: "lab", exhibitId: "no.such-exhibit", variant: "card", audience: "investor" }]), ReleaseError);
});

test("staging a first release marks everything new and writes nothing", () => {
  const d = deps();
  const p = stageProposal({ audience: "investor", snapshot: snap("s1", { launches3: 1 }), current: null, rendererVersion: "1" });
  assert.equal(p.diff.firstRelease, true);
  assert.equal(p.supersedes, null);
  assert.deepEqual(
    p.affected.consumers.map((c) => c.consumerId),
    consumersFor("investor").map((c) => c.consumerId),
  );
  assert.equal("inputs" in p.snapshot, false);
  assert.deepEqual(d.store.names(), []);
});

test("staging against a current release diffs the inputs and lists the affected consumers", async () => {
  const d = deps();
  const first = stageProposal({ audience: "investor", snapshot: snap("s1", { launches3: 1, other: 2 }), current: null, rendererVersion: "1" });
  await approveProposal(d, PROGRAM, first, snap("s1", { launches3: 1, other: 2 }), "investor-r1", "First release.", approver);
  await publishRelease(d, PROGRAM, "investor", "investor-r1", approver);
  const before = d.store.names();

  const cur = await currentRelease(d, PROGRAM, "investor");
  assert.ok(cur);
  const stored = await readStoredSnapshot(d, PROGRAM, cur.snapshotId);
  const next = stageProposal({ audience: "investor", snapshot: snap("s2", { launches3: 3, other: 2 }, "b"), current: { release: cur, inputs: stored?.inputs ?? null }, rendererVersion: "1" });
  assert.deepEqual(next.diff.changedParameters, ["launches3"]);
  assert.equal(next.supersedes, "investor-r1");
  assert.ok(next.affected.exhibits.includes("network.annual-revenue"));
  assert.deepEqual(
    next.affected.consumers.map((c) => c.consumerId),
    consumersFor("investor").filter((c) => next.affected.exhibits.includes(c.exhibitId)).map((c) => c.consumerId),
  );
  // Staging is read-only.
  assert.deepEqual(d.store.names(), before);

  const unrelated = stageProposal({ audience: "investor", snapshot: snap("s3", { launches3: 1, other: 9 }, "c"), current: { release: cur, inputs: stored?.inputs ?? null }, rendererVersion: "1" });
  assert.deepEqual(unrelated.diff.changedParameters, ["other"]);
  assert.deepEqual(unrelated.affected.consumers, []);
});

test("a missing baseline snapshot is reported, and every consumer counts as affected", () => {
  const release = { releaseId: "investor-r0", audience: "investor" as const, snapshotId: "gone", outputHash: "a".repeat(64), exhibits: [], approvedBy: "x", approvedAt: "2026-12-13T00:00:00.000Z", rationale: "r", changedParameters: [] };
  const p = stageProposal({ audience: "investor", snapshot: snap("s2", { a: 1 }, "b"), current: { release, inputs: null }, rendererVersion: "1" });
  assert.equal(p.diff.baselineMissing, true);
  assert.equal(p.affected.consumers.length, consumersFor("investor").length);
});

test("a non-approver is refused and nothing is written", async () => {
  const d = deps();
  const p = stageProposal({ audience: "investor", snapshot: snap("s1", { a: 1 }), current: null, rendererVersion: "1" });
  for (const who of [other, null]) {
    await assert.rejects(approveProposal(d, PROGRAM, p, snap("s1", { a: 1 }), "investor-r1", "Rationale.", who), /Only an approver/);
  }
  assert.deepEqual(d.store.names(), []);
  assert.equal(await readPointer(d, PROGRAM, "investor"), null);
});

test("a bad draft or a changed snapshot writes nothing", async () => {
  const d = deps();
  const p = stageProposal({ audience: "investor", snapshot: snap("s1", { a: 1 }), current: null, rendererVersion: "1" });
  await assert.rejects(approveProposal(d, PROGRAM, p, snap("s1", { a: 1 }), "investor-r1", "   ", approver), /rationale/);
  await assert.rejects(approveProposal(d, PROGRAM, p, snap("s1", { a: 2 }, "b"), "investor-r1", "Rationale.", approver), /no longer matches/);
  assert.deepEqual(d.store.names(), []);
});

test("approve stores the snapshot once and the manifest, without publishing; both audiences share the snapshot", async () => {
  const d = deps();
  const record = snap("s1", { a: 1 });
  const inv = stageProposal({ audience: "investor", snapshot: record, current: null, rendererVersion: "1" });
  const r = await approveProposal(d, PROGRAM, inv, record, "investor-r1", "First release.", approver);
  assert.equal(r.approvedBy, "approver@example.test");
  assert.equal(r.exhibits.length, consumersFor("investor").length);
  assert.equal(await readPointer(d, PROGRAM, "investor"), null);

  const plan = stageProposal({ audience: "investor-plan", snapshot: record, current: null, rendererVersion: "1" });
  await approveProposal(d, PROGRAM, plan, record, "investor-plan-r1", "First release.", approver);
  assert.deepEqual(
    d.store.names().filter((n) => n.includes("/snapshots/")),
    [snapshotBlobName(PROGRAM, "s1")],
  );
  // A different record under the same id is refused.
  const clash = stageProposal({ audience: "investor", snapshot: snap("s1", { a: 2 }, "b"), current: null, rendererVersion: "1" });
  await assert.rejects(approveProposal(d, PROGRAM, clash, snap("s1", { a: 2 }, "b"), "investor-r2", "Again.", approver), /different snapshot/);
});

test("ids, summaries and the known-release list", () => {
  assert.equal(newReleaseId("investor-plan", new Date(Date.UTC(2026, 11, 13, 9, 5, 7))), "investor-plan-20261213-090507");
  assert.deepEqual(
    knownReleaseIds(
      [
        { releaseId: "r1", from: null },
        { releaseId: "r2", from: "r1" },
        { releaseId: "r1", from: "r2" },
      ],
      ["r1"],
    ),
    ["r1", "r2"],
  );
  const d = diffSummary({ outputHash: "a".repeat(64), inputs: {} }, [], null);
  assert.equal(d.firstRelease, true);
  assert.doesNotMatch(d.text, /\u2014/);
});
