import { test } from "node:test";
import assert from "node:assert/strict";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import {
  createRelease,
  currentRelease,
  memoryReleaseStore,
  pointerBlobName,
  publishRelease,
  readPointer,
  releaseBlobName,
  ReleaseError,
  rollback,
  type ReleaseDeps,
  type ReleaseDraft,
} from "./releases";

const PROGRAM = "synthetic-program";
const approver: Principal = { userId: "approver1", userDetails: "approver@example.test", identityProvider: "aad", roles: ["admin", "investor"] };
const other: Principal = { userId: "other1", userDetails: "other@example.test", identityProvider: "aad", roles: ["admin", "investor"] };
const APPROVERS = "aad:approver1";

function deps(): ReleaseDeps & { store: ReturnType<typeof memoryReleaseStore> } {
  let t = Date.UTC(2026, 11, 13, 9);
  return { store: memoryReleaseStore(), isApprover: (p) => canApprove(p, APPROVERS), now: () => new Date((t += 60_000)) };
}

const draft = (releaseId: string, over: Partial<ReleaseDraft> = {}): ReleaseDraft => ({
  releaseId,
  audience: "investor",
  snapshotId: `snap-${releaseId}`,
  outputHash: "a".repeat(64),
  exhibits: [{ exhibitId: "network.annual-revenue", version: 1, variant: "exhibit", rendererVersion: "r1", consumer: "our-pitch.network-annual-revenue" }],
  rationale: "Synthetic release for the tests.",
  changedParameters: ["launches3"],
  ...over,
});

test("create stores the manifest once with approval fields; publishing is separate", async () => {
  const d = deps();
  const r = await createRelease(d, PROGRAM, draft("r1"), approver);
  assert.equal(r.approvedBy, "approver@example.test");
  assert.ok(r.approvedAt);
  assert.equal(r.supersedes, undefined);
  assert.equal(r.publishedAt, undefined);
  assert.deepEqual(d.store.names(), [releaseBlobName(PROGRAM, "investor", "r1")]);
  assert.equal(await currentRelease(d, PROGRAM, "investor"), null);
});

test("an existing release id is refused, same body or not, and the stored manifest is unchanged", async () => {
  const d = deps();
  await createRelease(d, PROGRAM, draft("r1"), approver);
  const before = (await d.store.get(releaseBlobName(PROGRAM, "investor", "r1")))!;
  await assert.rejects(createRelease(d, PROGRAM, draft("r1"), approver), ReleaseError);
  await assert.rejects(createRelease(d, PROGRAM, draft("r1", { rationale: "Changed." }), approver), /cannot change/);
  assert.deepEqual(await d.store.get(releaseBlobName(PROGRAM, "investor", "r1")), before);
});

test("publish moves the pointer; the next release supersedes the current one", async () => {
  const d = deps();
  await createRelease(d, PROGRAM, draft("r1"), approver);
  await publishRelease(d, PROGRAM, "investor", "r1", approver);
  const cur1 = await currentRelease(d, PROGRAM, "investor");
  assert.equal(cur1?.releaseId, "r1");
  assert.ok(cur1?.publishedAt);

  const r2 = await createRelease(d, PROGRAM, draft("r2"), approver);
  assert.equal(r2.supersedes, "r1");
  await publishRelease(d, PROGRAM, "investor", "r2", approver);
  assert.equal((await currentRelease(d, PROGRAM, "investor"))?.releaseId, "r2");
  // Other audiences keep their own pointer.
  assert.equal(await readPointer(d, PROGRAM, "investor-plan"), null);
});

test("rollback restores the prior release and keeps an append-only history", async () => {
  const d = deps();
  await createRelease(d, PROGRAM, draft("r1"), approver);
  await publishRelease(d, PROGRAM, "investor", "r1", approver);
  await createRelease(d, PROGRAM, draft("r2"), approver);
  await publishRelease(d, PROGRAM, "investor", "r2", approver);

  const p = await rollback(d, PROGRAM, "investor", approver);
  assert.equal(p.releaseId, "r1");
  assert.equal((await currentRelease(d, PROGRAM, "investor"))?.releaseId, "r1");
  assert.deepEqual(
    p.history.map((h) => [h.action, h.from, h.releaseId]),
    [
      ["publish", null, "r1"],
      ["publish", "r1", "r2"],
      ["rollback", "r2", "r1"],
    ],
  );
  // The rolled-back release is still stored, and r1 supersedes nothing, so a second rollback is refused.
  assert.ok(await d.store.get(releaseBlobName(PROGRAM, "investor", "r2")));
  await assert.rejects(rollback(d, PROGRAM, "investor", approver), /supersedes nothing/);
});

test("released manifests are never rewritten by publish, rollback or later releases", async () => {
  const d = deps();
  await createRelease(d, PROGRAM, draft("r1"), approver);
  const snap = async () => Promise.all(["r1", "r2"].map(async (id) => (await d.store.get(releaseBlobName(PROGRAM, "investor", id)))?.body ?? null));
  await publishRelease(d, PROGRAM, "investor", "r1", approver);
  const r1Body = (await snap())[0];
  await createRelease(d, PROGRAM, draft("r2"), approver);
  const after = await snap();
  await publishRelease(d, PROGRAM, "investor", "r2", approver);
  await rollback(d, PROGRAM, "investor", approver);
  await publishRelease(d, PROGRAM, "investor", "r2", approver);
  assert.deepEqual(await snap(), after);
  assert.equal(after[0], r1Body);
  assert.equal(JSON.parse(r1Body!).publishedAt, undefined);
});

test("a non-approver cannot approve, publish or roll back; signed out is refused", async () => {
  const d = deps();
  await assert.rejects(createRelease(d, PROGRAM, draft("r1"), other), /Only an approver may approve/);
  await assert.rejects(createRelease(d, PROGRAM, draft("r1"), null), /Only an approver/);
  await createRelease(d, PROGRAM, draft("r1"), approver);
  await assert.rejects(publishRelease(d, PROGRAM, "investor", "r1", other), /Only an approver may publish/);
  await publishRelease(d, PROGRAM, "investor", "r1", approver);
  await assert.rejects(rollback(d, PROGRAM, "investor", other), /Only an approver may roll back/);
  // The default rule fails closed when PLAN_APPROVERS is unset.
  const saved = process.env.PLAN_APPROVERS;
  delete process.env.PLAN_APPROVERS;
  try {
    await assert.rejects(createRelease({ store: memoryReleaseStore() }, PROGRAM, draft("r9"), approver), /Only an approver/);
  } finally {
    if (saved !== undefined) process.env.PLAN_APPROVERS = saved;
  }
});

test("a pointer written by someone else in between is not overwritten", async () => {
  const d = deps();
  await createRelease(d, PROGRAM, draft("r1"), approver);
  await createRelease(d, PROGRAM, draft("r2"), approver);
  const name = pointerBlobName(PROGRAM, "investor");
  const realGet = d.store.get.bind(d.store);
  let raced = false;
  d.store.get = async (n) => {
    const s = await realGet(n);
    if (n === name && !raced) {
      raced = true;
      await d.store.put(name, JSON.stringify({ releaseId: "r2", publishedAt: "x", history: [] }), s?.etag ?? null);
    }
    return s;
  };
  await assert.rejects(publishRelease(d, PROGRAM, "investor", "r1", approver), /pointer changed/);
});

test("invalid drafts and unknown releases are refused", async () => {
  const d = deps();
  await assert.rejects(createRelease(d, PROGRAM, draft("R 1"), approver), /releaseId/);
  await assert.rejects(createRelease(d, PROGRAM, draft("r1", { outputHash: "nope" }), approver), /outputHash/);
  await assert.rejects(createRelease(d, PROGRAM, draft("r1", { exhibits: [] }), approver), /at least one exhibit/);
  await assert.rejects(createRelease(d, PROGRAM, draft("r1", { rationale: " " }), approver), /rationale/);
  await assert.rejects(createRelease(d, PROGRAM, draft("r1", { supersedes: "r0" }), approver), /does not exist/);
  await assert.rejects(createRelease(d, "../x", draft("r1"), approver), /Invalid program/);
  await assert.rejects(publishRelease(d, PROGRAM, "investor", "r7", approver), /does not exist/);
  await assert.rejects(rollback(d, PROGRAM, "investor", approver), /Nothing is published/);
});
