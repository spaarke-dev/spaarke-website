/**
 * The plan store against Table Storage (Azurite locally). Skipped unless
 * STORAGE_ACCOUNT_CONNECTION is set. Each run uses its own table suffix and
 * drops its tables afterwards.
 */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { planFixture, scenarioFixtures } from "./test-fixture";
import type { Seed } from "./types";

const skip = process.env.STORAGE_ACCOUNT_CONNECTION ? false : "STORAGE_ACCOUNT_CONNECTION is not set";
if (!skip) process.env.MA_TABLE_SUFFIX = `Pt${randomBytes(3).toString("hex")}`;

const load = async () => ({
  store: await import("./store"),
  seeding: await import("./seeding"),
  tables: await import("@/lib/market/tables"),
  audit: await import("@/lib/market/audit"),
});

const seed: Seed = { kind: "assumption-set", program: "test-program", version: "2026-12-10a" };
const who = "planner@example.test";

after(async () => {
  if (skip) return;
  const { tables } = await load();
  for (const key of ["plans", "audit"] as const) await (await tables.getTable(key))?.deleteTable();
});

test("create, save, read back and list", { skip }, async () => {
  const { store } = await load();
  const v1 = await store.createPlan({ name: "  Five-year   plan ", seed, inputs: planFixture, scenarios: scenarioFixtures }, who);
  assert.equal(v1.record.version, 1);
  assert.equal(v1.record.name, "Five-year plan");
  assert.equal(v1.record.status, "draft");
  assert.match(v1.record.inputHash, /^[0-9a-f]{64}$/);

  const changed = structuredClone(planFixture);
  changed.centralBudget.burdenPct = 25;
  const v2 = await store.savePlan(v1.record.planId, { baseVersion: 1, headEtag: v1.headEtag, inputs: changed, scenarios: scenarioFixtures }, who);
  assert.equal(v2.record.version, 2);
  assert.equal(v2.record.parentVersion, 1);
  assert.deepStrictEqual(v2.record.seed, seed);
  assert.notEqual(v2.record.inputHash, v1.record.inputHash);

  const first = await store.getPlan(v1.record.planId, 1);
  assert.equal(first.inputs.centralBudget.burdenPct, planFixture.centralBudget.burdenPct, "version 1 is unchanged");
  const latest = await store.getPlan(v1.record.planId);
  assert.equal(latest.record.version, 2);
  assert.equal(latest.inputs.centralBudget.burdenPct, 25);

  const list = await store.listPlans();
  const row = list.find((p) => p.planId === v1.record.planId);
  assert.equal(row?.latestVersion, 2);
  assert.equal(row?.approvedVersion, null);
});

test("a stale save is a conflict naming the latest version", { skip }, async () => {
  const { store } = await load();
  const v1 = await store.createPlan({ name: "Conflict", seed, inputs: planFixture, scenarios: scenarioFixtures }, who);
  await store.savePlan(v1.record.planId, { baseVersion: 1, headEtag: v1.headEtag, inputs: planFixture, scenarios: scenarioFixtures }, who);
  await assert.rejects(
    store.savePlan(v1.record.planId, { baseVersion: 1, headEtag: v1.headEtag, inputs: planFixture, scenarios: scenarioFixtures }, who),
    (e: unknown) => e instanceof store.PlanStoreError && e.code === "CONFLICT" && e.status === 409 && e.latestVersion === 2,
  );
  const latest = await store.getPlan(v1.record.planId);
  // Right version, old ETag: still a conflict.
  await assert.rejects(
    store.savePlan(v1.record.planId, { baseVersion: 2, headEtag: v1.headEtag, inputs: planFixture, scenarios: scenarioFixtures }, who),
    (e: unknown) => e instanceof store.PlanStoreError && e.code === "CONFLICT",
  );
  const v3 = await store.savePlan(v1.record.planId, { baseVersion: 2, headEtag: latest.headEtag, inputs: planFixture, scenarios: scenarioFixtures }, who);
  assert.equal(v3.record.version, 3);
});

test("invalid inputs are refused and nothing is written", { skip }, async () => {
  const { store } = await load();
  const v1 = await store.createPlan({ name: "Invalid", seed, inputs: planFixture, scenarios: scenarioFixtures }, who);
  const bad = structuredClone(planFixture);
  bad.operating.deliverySplit.other = 0;
  await assert.rejects(
    store.savePlan(v1.record.planId, { baseVersion: 1, headEtag: v1.headEtag, inputs: bad, scenarios: scenarioFixtures }, who),
    (e: unknown) => e instanceof store.PlanStoreError && e.code === "INVALID" && /deliverySplit/.test(e.message),
  );
  assert.equal((await store.getPlan(v1.record.planId)).record.version, 1);
  await assert.rejects(store.createPlan({ name: "", seed, inputs: planFixture, scenarios: scenarioFixtures }, who), /name/);
  await assert.rejects(store.getPlan("not-a-plan"), (e: unknown) => e instanceof store.PlanStoreError && e.status === 404);
  await assert.rejects(store.getPlan(v1.record.planId, 9), (e: unknown) => e instanceof store.PlanStoreError && e.status === 404);
});

test("the reference is locked; plans clone from it and from each other", { skip }, async () => {
  const { store, seeding } = await load();
  await assert.rejects(seeding.seedPlan({ kind: "reference" }), (e: unknown) => e instanceof store.PlanStoreError && e.code === "NO_SOURCE");
  const ref = await store.createPlan(
    { name: "Historical reference", seed: { kind: "reference", id: "reference", version: "v06" }, inputs: planFixture, scenarios: scenarioFixtures },
    who,
    { planId: store.REFERENCE_PLAN_ID, locked: true },
  );
  assert.equal(ref.record.locked, true);
  await assert.rejects(
    store.savePlan(store.REFERENCE_PLAN_ID, { baseVersion: 1, headEtag: ref.headEtag, inputs: planFixture, scenarios: scenarioFixtures }, who),
    (e: unknown) => e instanceof store.PlanStoreError && e.code === "LOCKED" && e.status === 403,
  );
  await assert.rejects(
    store.createPlan({ name: "Again", seed, inputs: planFixture, scenarios: scenarioFixtures }, who, { planId: store.REFERENCE_PLAN_ID, locked: true }),
    (e: unknown) => e instanceof store.PlanStoreError && e.code === "CONFLICT",
  );

  const fromRef = await seeding.seedPlan(seeding.parseSource({ kind: "reference" }));
  assert.deepStrictEqual(fromRef.seed, { kind: "reference", id: "reference", version: "1" });
  const plan = await store.createPlan({ name: "From the reference", ...fromRef }, who);
  assert.equal(plan.record.locked, false);

  const fromPlan = await seeding.seedPlan(seeding.parseSource({ kind: "plan", planId: plan.record.planId, version: 1 }));
  assert.deepStrictEqual(fromPlan.seed, { kind: "plan", planId: plan.record.planId, version: 1 });
  assert.deepStrictEqual(fromPlan.inputs, planFixture);
  await assert.rejects(seeding.seedPlan({ kind: "assumption-set", program: "no-such-program" }), (e: unknown) => e instanceof store.PlanStoreError && e.code === "NO_SOURCE");
  assert.throws(() => seeding.parseSource({ kind: "assumption-set", program: "Bad Program" }), /Start from/);
});

test("audit entries carry versions and hashes, never figures", { skip }, async () => {
  const { store, audit } = await load();
  const v1 = await store.createPlan({ name: "Audited", seed, inputs: planFixture, scenarios: scenarioFixtures }, who);
  const entries = (await audit.listAudit(new Date().toISOString().slice(0, 7))).filter((e) => e.entityId.startsWith(v1.record.planId));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].action, "plan.create");
  const fields = entries[0].changes.map((c) => c.field).sort();
  assert.deepStrictEqual(fields, ["inputHash", "seed", "status", "version"]);
  const text = JSON.stringify(entries);
  for (const r of planFixture.centralBudget.roles) assert.ok(!text.includes(r.title));
});

test("submit, return, approve and supersede move only the latest version, guarded by the head ETag", { skip }, async () => {
  const { store, audit } = await load();
  const v1 = await store.createPlan({ name: "Reviewed", seed, inputs: planFixture, scenarios: scenarioFixtures }, who);
  const id = v1.record.planId;
  const act = (action: "submit" | "approve" | "reject", s: { record: { version: number }; headEtag: string }, note?: string) =>
    store.reviewPlan(id, { action, version: s.record.version, headEtag: s.headEtag, note }, who);

  await assert.rejects(act("approve", v1), (e: { code?: string }) => e.code === "STATE", "a draft is not approved");
  await assert.rejects(act("submit", { record: { version: 1 }, headEtag: "W/\"stale\"" }), (e: { code?: string }) => e.code === "CONFLICT");
  const sub = await act("submit", v1, "Raise a bridge in month 10.");
  assert.equal(sub.record.status, "under-review");
  assert.equal(sub.record.submittedBy, who);
  assert.equal(sub.record.correctivePlan, "Raise a bridge in month 10.");
  await assert.rejects(act("submit", sub), (e: { code?: string }) => e.code === "STATE");
  await assert.rejects(act("reject", sub), (e: { code?: string }) => e.code === "INVALID", "a return needs a reason");

  const back = await act("reject", sub, "Opening balances need the audited figures.");
  assert.equal(back.record.status, "draft");
  assert.equal(back.record.rejectionReason, "Opening balances need the audited figures.");
  const again = await act("submit", back);
  assert.equal(again.record.rejectedBy, undefined, "a new submission clears the return");
  assert.equal(again.record.correctivePlan, undefined);
  const ok1 = await act("approve", again);
  assert.equal(ok1.record.status, "approved");
  assert.equal(ok1.approvedVersion, 1);

  // A new version over the approved one, submitted, saved over (withdrawn), submitted and approved.
  const changed = structuredClone(planFixture);
  changed.centralBudget.burdenPct = 25;
  const v2 = await store.savePlan(id, { baseVersion: 1, headEtag: ok1.headEtag, inputs: changed, scenarios: scenarioFixtures }, who);
  assert.equal((await store.getPlan(id, 1)).record.status, "approved", "saving over an approved version leaves it approved");
  const sub2 = await act("submit", v2);
  changed.centralBudget.burdenPct = 26;
  const v3 = await store.savePlan(id, { baseVersion: 2, headEtag: sub2.headEtag, inputs: changed, scenarios: scenarioFixtures }, who);
  assert.equal((await store.getPlan(id, 2)).record.status, "draft", "saving over a version under review withdraws it");
  const ok3 = await act("approve", await act("submit", v3));
  assert.equal(ok3.approvedVersion, 3);
  assert.equal((await store.getPlan(id, 1)).record.status, "superseded");
  const row = (await store.listPlans()).find((p) => p.planId === id);
  assert.equal(row?.approvedVersion, 3);
  assert.equal(row?.status, "approved");

  const entries = (await audit.listAudit(new Date().toISOString().slice(0, 7))).filter((e) => e.entityId.startsWith(id));
  const actions = entries.map((e) => e.action);
  for (const a of ["plan.submit", "plan.reject", "plan.approve", "plan.supersede", "plan.save"]) assert.ok(actions.includes(a), a);
  const text = JSON.stringify(entries);
  assert.ok(!text.includes("bridge") && !text.includes("audited figures"), "notes never reach the audit log");
  for (const e of entries.filter((x) => x.action !== "plan.create" && x.action !== "plan.save")) {
    const fields = e.changes.map((c) => c.field);
    for (const f of fields) assert.ok(["version", "status", "inputHash", "correctivePlan", "reason"].includes(f), `${e.action}: ${f}`);
    for (const f of ["version", "status", "inputHash"]) assert.ok(fields.includes(f), `${e.action} records ${f}`);
  }
});
