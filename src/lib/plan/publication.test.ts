/**
 * Controlled investor publication (task 060): only allowlisted fields pass,
 * publishing is locked, and nothing outside the admin plan area reads plans.
 * Synthetic fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { calculatePlan } from "./engine";
import { ALLOWED_ASSUMPTIONS, ALLOWED_METRICS, assertAllowlisted, buildPublication, publish, PUBLICATION_LOCKED, PublicationError } from "./publication";
import { planFixture } from "./test-fixture";
import { seedFromV5Set } from "./seed";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { commercialAggregates } from "./commercial";
import type { PlanInputsV2 } from "./types";
import type { ApprovedPublication } from "./types";

const record = { planId: "0123456789ab", version: 4, status: "approved" as const, engineVersion: "plan-v1" };
const inputs = structuredClone(planFixture);
inputs.policies.revenueBasis = "gross";
const result = calculatePlan(inputs, undefined, "h");
const pub = buildPublication(record, inputs, result, new Date("2026-12-10T00:00:00Z"));

const V5_AGGREGATES = ["feeVsBaseline", "feeEscalation", "fullScopeMargin", "deliveryCostChange"];
const V4_KEYS = ["discount", "feeDecline", "initialMargin", "costDecline"];

const refused = (p: unknown, what: RegExp) =>
  assert.throws(
    () => assertAllowlisted(p as ApprovedPublication),
    (e: unknown) => e instanceof PublicationError && e.code === "NOT_ALLOWED" && what.test(e.message),
  );

test("a publication holds exactly the allowlisted metrics and assumptions, from the result", () => {
  assert.deepStrictEqual(Object.keys(pub.allowedMetrics), ALLOWED_METRICS.map((m) => m.id));
  // A legacy plan publishes the v4 fee and margin keys, never the v5 aggregates.
  assert.deepStrictEqual(Object.keys(pub.allowedAssumptions), ALLOWED_ASSUMPTIONS.map((a) => a.id).filter((id) => !V5_AGGREGATES.includes(id)));
  assert.equal(pub.allowedMetrics["revenue.y5"], result.statements.years[4].values["pl.revenue.external"]);
  assert.equal(pub.allowedMetrics["requirement.m24"], result.funding.requirement24);
  assert.equal(pub.allowedAssumptions["launches.y3"], inputs.operating.drivers.launches3);
  assert.equal(pub.allowedAssumptions.revenueBasis, "gross");
  assert.equal(pub.planVersion, 4);
  assert.ok(pub.disclosures.some((d) => /not forecasts or guarantees/.test(d)));
  assert.ok(pub.disclosures.every((d) => !/\d{3,}/.test(d)), "no figures in the disclosures");
});

test("no non-allowlisted field passes", () => {
  refused({ ...pub, centralBudget: inputs.centralBudget }, /Field "centralBudget"/);
  refused({ ...pub, allowedMetrics: { ...pub.allowedMetrics, "cash.m14": 1 } }, /Metric "cash.m14"/);
  refused({ ...pub, allowedMetrics: { ...pub.allowedMetrics, "payroll.y1": 1 } }, /Metric "payroll.y1"/);
  refused({ ...pub, allowedAssumptions: { ...pub.allowedAssumptions, burdenPct: 18 } }, /Assumption "burdenPct"/);
  refused({ ...pub, allowedAssumptions: { ...pub.allowedAssumptions, revenueBasis: "x".repeat(41) } }, /value of assumption "revenueBasis"/);
  refused({ ...pub, allowedMetrics: { ...pub.allowedMetrics, "revenue.y1": Number.NaN } }, /non-numeric value/);
  refused({ ...pub, disclosures: [{ note: "x" }] }, /disclosure/);
  const { disclosures: _d, ...missing } = pub; // eslint-disable-line @typescript-eslint/no-unused-vars
  refused(missing, /allowlist/);
});

test("names, compensation, cost structure and financing terms never appear", () => {
  const text = JSON.stringify(pub);
  for (const r of inputs.centralBudget.roles) assert.ok(!text.includes(r.title) && !text.includes(r.id), `role ${r.id}`);
  for (const e of inputs.centralBudget.expenses) assert.ok(!text.includes(e.label), `expense ${e.id}`);
  for (const f of inputs.financing.events) assert.ok(!text.includes(f.label), `financing ${f.id}`);
  for (const word of ["salary", "burden", "payroll", "opening", "debt", "cash.", "partner"]) assert.ok(!text.toLowerCase().includes(word), word);
});

test("only an approved version is published, and publishing is locked", () => {
  for (const status of ["draft", "under-review", "superseded"] as const) {
    assert.throws(() => buildPublication({ ...record, status }, inputs, result), (e: unknown) => e instanceof PublicationError && e.code === "NOT_APPROVED");
  }
  assert.equal(PUBLICATION_LOCKED, true);
  assert.throws(() => publish(pub), (e: unknown) => e instanceof PublicationError && e.code === "LOCKED");
});

/** Every source file under src, as a repo-relative path with forward slashes. */
function sources(dir: string, out: string[] = []): string[] {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, d.name);
    if (d.isDirectory()) sources(p, out);
    else if (/\.(ts|tsx|mts)$/.test(d.name)) out.push(relative(process.cwd(), p).split(sep).join("/"));
  }
  return out;
}

test("no investor route or component reads plans, except through Business Plan access", () => {
  // 2026-12-12: the investor Business Plan page (behind the contact's grant) and the workspace's access check.
  const allowed = [
    /^src\/lib\/plan\//,
    /^src\/app\/admin\/plan\//,
    /^src\/app\/api\/admin\/plan\//,
    /^src\/components\/plan\//,
    /^src\/app\/investor\/plan\/page\.tsx$/,
    /^src\/components\/engagement\/investor-workspace\.ts$/,
    // 2026-12-13 (BP-03 tasks 060, 062): report releases reuse the plan approver rule (canApprove, cleanNote) and
    // read no plans; the release admin pages are staff-only.
    /^src\/lib\/reports\/(releases|release-admin)(\.test)?\.ts$/,
    // 2026-12-13 (Update Pitch Deck): staged deck versions reuse the plan approver rule (canApprove) to publish and
    // roll back, and read no plans; the deck page and route are staff-only.
    /^src\/lib\/reports\/deck-versions\.ts$/,
    /^src\/lib\/reports\/deck\.test\.ts$/,
    // The L6 reconciliation test (task 015) compares the plan with the lab; tests run on the server.
    /^src\/lib\/reports\/reconcile\.test\.ts$/,
    /^src\/app\/admin\/reports\//,
    // 2026-12-15 (financial model workbook): the campaign page and its model route reuse the plan approver rule
    // (canApprove) to publish a set, and read no plans; both are staff-only.
    /^src\/app\/admin\/campaigns\/\[slug\]\/page\.tsx$/,
    /^src\/app\/api\/admin\/campaigns\/\[slug\]\/model\/route\.ts$/,
  ];
  const readsPlans = /from\s+["'](@\/lib\/plan|@\/components\/plan)[/"']|getTable\(\s*["']plans["']\s*\)|["']private-plans["']/;
  const files = sources(join(process.cwd(), "src"));
  const readers = files.filter((f) => readsPlans.test(readFileSync(f, "utf8")));
  assert.ok(readers.includes("src/app/admin/plan/[planId]/page.tsx") && readers.includes("src/app/api/admin/plan/route.ts"), "the scan finds the admin plan routes");
  assert.deepStrictEqual(
    readers.filter((f) => !allowed.some((a) => a.test(f))),
    [],
  );
});

test("a commercial plan publishes the v5 aggregates in place of the v4 fee and margin keys", () => {
  const c = seedFromV5Set({ inputs: syntheticV5, presets: [], reference: undefined, defaultPreset: undefined }).inputs as PlanInputsV2;
  c.policies.revenueBasis = "gross";
  const r = calculatePlan(c, undefined, "h");
  const p = buildPublication(record, c, r, new Date("2026-12-10T00:00:00Z"));
  const agg = commercialAggregates(c);
  for (const k of V4_KEYS) assert.ok(!(k in p.allowedAssumptions), `no v4 key ${k}`);
  for (const k of V5_AGGREGATES) {
    const v = agg[k as keyof typeof agg];
    if (v === null) assert.ok(!(k in p.allowedAssumptions), `${k} left out when undefined`);
    else assert.equal(p.allowedAssumptions[k], v, `${k} equals the aggregate`);
  }
  assert.equal(p.allowedMetrics["revenue.y5"], r.statements.years[4].values["pl.revenue.external"]);
  // Ratios only: nothing that reads as a price, a cost line or a seed amount.
  for (const k of Object.keys(p.allowedAssumptions)) assert.ok(!/price|cost(Personnel|Technology|Other)|seed|baseline$/i.test(k) || k === "feeVsBaseline", `key ${k}`);
  assert.ok(p.disclosures.some((d) => /full scope in its first contract year/.test(d)));
  assert.ok(p.disclosures.every((d) => !/\d{3,}/.test(d)), "no figures in the disclosures");
  assert.throws(() => publish(p), (e: unknown) => e instanceof PublicationError && e.code === "LOCKED");
  assert.equal(PUBLICATION_LOCKED, true);
});
