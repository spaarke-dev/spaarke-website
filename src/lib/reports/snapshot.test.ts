import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { calculate, INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { Snapshot } from "@/lib/scenario/types";
import { assertNotParent, forkSnapshot, makeSnapshot, outputHash, readLineage, snapshotInputHash, verifySnapshot } from "./snapshot";

const run = () => ({ engine: "investor-v5" as const, engineVersion: INVESTOR_V5_ENGINE_VERSION, inputs: syntheticV5, outputs: calculate(syntheticV5) });

const deepFreeze = <T>(x: T): T => {
  if (x && typeof x === "object") {
    for (const v of Object.values(x)) deepFreeze(v);
    Object.freeze(x);
  }
  return x;
};

test("hashes are stable across key order", () => {
  const a = { b: 2, a: { y: [1, 2, { q: 1, p: 2 }], x: "s" } };
  const b = { a: { x: "s", y: [1, 2, { p: 2, q: 1 }] }, b: 2 };
  assert.equal(outputHash(a), outputHash(b));
  assert.equal(snapshotInputHash(a), snapshotInputHash(b));
  assert.notEqual(outputHash(a), outputHash({ ...b, b: 3 }));
  assert.match(outputHash(a), /^[0-9a-f]{64}$/);
});

test("calculating the synthetic scenario twice gives the same output hash", () => {
  assert.equal(outputHash(calculate(syntheticV5)), outputHash(calculate({ ...syntheticV5 })));
});

test("makeSnapshot records hashes, lifecycle and meta", () => {
  const now = new Date("2026-01-02T03:04:05.000Z");
  const s = makeSnapshot(run(), { owner: "c1", tenant: { program: "p", engagement: "e" }, setId: "set-1", modelVersion: "01.01", label: "Synthetic", schema: "commercial-v2" }, now);
  assert.equal(s.lifecycle, "exploratory");
  assert.equal(s.parentId, null);
  assert.match(s.snapshotId, /^[0-9a-f]{16}$/);
  assert.equal(s.asOf, now.toISOString());
  assert.equal(s.inputHash, snapshotInputHash(syntheticV5));
  assert.equal(s.outputHash, outputHash(calculate(syntheticV5)));
  assert.equal(s.setId, "set-1");
  // The record is a valid Snapshot of the request shape.
  const asRequest: Snapshot<InvestorV5Inputs> = s;
  assert.equal(asRequest.schemaVersion, 1);
});

test("re-reading a snapshot reproduces its output hash", () => {
  const s = makeSnapshot(run());
  const stored = JSON.parse(JSON.stringify(s)) as typeof s;
  assert.equal(verifySnapshot(stored, calculate), true);
  assert.equal(verifySnapshot({ ...stored, outputHash: outputHash({}) }, calculate), false);
  assert.equal(verifySnapshot({ ...stored, inputs: { ...stored.inputs, priceAdjustment: stored.inputs.priceAdjustment + 1 } }, calculate), false);
});

test("a fork sets its parent, is exploratory and does not change the parent", () => {
  const parent = deepFreeze(makeSnapshot(run(), { lifecycle: "approved-canonical", setId: "set-1", approval: { by: "staff", at: "2026-01-01" } }));
  const before = JSON.stringify(parent);
  const fork = forkSnapshot(parent, { priceAdjustment: syntheticV5.priceAdjustment + 1 }, { owner: "c2" }, calculate);
  assert.equal(JSON.stringify(parent), before);
  assert.equal(fork.parentId, parent.snapshotId);
  assert.notEqual(fork.snapshotId, parent.snapshotId);
  assert.equal(fork.lifecycle, "exploratory");
  assert.equal(fork.approval, undefined);
  assert.equal(fork.setId, "set-1");
  assert.deepEqual(fork.overrides, { priceAdjustment: syntheticV5.priceAdjustment + 1 });
  assert.equal(fork.inputs.priceAdjustment, syntheticV5.priceAdjustment + 1);
  assert.notEqual(fork.inputHash, parent.inputHash);
  assert.equal(verifySnapshot(fork, calculate), true);
});

test("a fork can never take or write its parent's id", () => {
  const parent = makeSnapshot(run());
  assert.throws(() => forkSnapshot(parent, {}, { snapshotId: parent.snapshotId }, calculate), /parent/);
  assert.throws(() => assertNotParent("a", "a"), /parent/);
  assert.doesNotThrow(() => assertNotParent("a", null));
  assert.doesNotThrow(() => assertNotParent("a", "b"));
});

test("an old-shape snapshot reads as exploratory with no parent", () => {
  const old: Snapshot<InvestorV5Inputs> = { schemaVersion: 1, engineVersion: INVESTOR_V5_ENGINE_VERSION, engine: "investor-v5", inputs: syntheticV5, createdAt: "2026-01-01T00:00:00.000Z" };
  const l = readLineage(old);
  assert.deepEqual(l, { snapshotId: null, parentId: null, lifecycle: "exploratory", inputHash: null, outputHash: null, setId: null, modelVersion: null, asOf: "2026-01-01T00:00:00.000Z" });
  // An old table row (no L2 columns) and an unknown lifecycle value read the same way.
  const oldRow = { partitionKey: "p:e", rowKey: "snap:x", engine: "investor", engineVersion: "investor-v4", authorId: "c", authorName: "n", visibility: "engagement", createdAt: "2026-01-01T00:00:00.000Z" };
  assert.equal(readLineage(oldRow).lifecycle, "exploratory");
  assert.equal(readLineage(oldRow).parentId, null);
  assert.equal(readLineage({ lifecycle: "something-else" }).lifecycle, "exploratory");
  assert.equal(readLineage(null).lifecycle, "exploratory");
  assert.equal(readLineage({ lifecycle: "operating-plan", parentId: "abc" }).parentId, "abc");
});

test("store: shared snapshot rows are write-once, so a fork cannot overwrite its parent", () => {
  // The store needs Azure Table Storage, so this checks its source: every
  // write that names a snap: row is a createEntity (which refuses an existing
  // row), with a fresh id, and nothing updates, upserts or deletes one.
  const src = readFileSync(join(process.cwd(), "src/lib/scenario/store.ts"), "utf8");
  const share = src.slice(src.indexOf("export async function shareScenario"), src.indexOf("export async function listShared"));
  assert.match(share, /const id = snapId\(now\)/);
  assert.match(share, /rowKey: `snap:\$\{id\}`/);
  assert.match(share, /await t\.createEntity\(entity\)/);
  assert.doesNotMatch(share, /updateEntity|upsertEntity|deleteEntity/);
  // Only shareScenario writes a snap: row; the one reader (a stored print, task 051) only gets it.
  assert.equal((src.match(/`snap:\$\{/g) ?? []).length, 2, "shareScenario writes a snap: row key and getPrintSnapshot reads one");
  const read = src.slice(src.indexOf("export async function getPrintSnapshot"), src.indexOf("export async function requestedEngine"));
  assert.match(read, /t\.getEntity/);
  assert.doesNotMatch(read, /createEntity|updateEntity|upsertEntity|deleteEntity/);
  assert.match(share, /lifecycle: "exploratory"/);
  assert.match(share, /parentId: null/);
  assert.match(share, /makeSnapshot\(/);
});

test("store: a printed analysis is its author's own and never listed as shared (task 051)", () => {
  const src = readFileSync(join(process.cwd(), "src/lib/scenario/store.ts"), "utf8");
  const list = src.slice(src.indexOf("export async function listShared"), src.indexOf("// ----- Printed analyses"));
  assert.match(list, /row\.kind === "print"\) continue/);
  const read = src.slice(src.indexOf("export async function getPrintSnapshot"), src.indexOf("export async function requestedEngine"));
  assert.match(read, /partition\(owner\)/, "read inside the participant's own engagement");
  assert.match(read, /row\.authorId !== owner\.contactId/, "and only the author's own print");
  assert.match(read, /row\.kind !== "print"/);
});
