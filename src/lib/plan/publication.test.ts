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
import type { ApprovedPublication } from "./types";

const record = { planId: "0123456789ab", version: 4, status: "approved" as const, engineVersion: "plan-v1" };
const inputs = structuredClone(planFixture);
inputs.policies.revenueBasis = "gross";
const result = calculatePlan(inputs, undefined, "h");
const pub = buildPublication(record, inputs, result, new Date("2026-12-10T00:00:00Z"));

const refused = (p: unknown, what: RegExp) =>
  assert.throws(
    () => assertAllowlisted(p as ApprovedPublication),
    (e: unknown) => e instanceof PublicationError && e.code === "NOT_ALLOWED" && what.test(e.message),
  );

test("a publication holds exactly the allowlisted metrics and assumptions, from the result", () => {
  assert.deepStrictEqual(Object.keys(pub.allowedMetrics), ALLOWED_METRICS.map((m) => m.id));
  assert.deepStrictEqual(Object.keys(pub.allowedAssumptions), ALLOWED_ASSUMPTIONS.map((a) => a.id));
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

test("no investor route or component reads plans", () => {
  const allowed = [/^src\/lib\/plan\//, /^src\/app\/admin\/plan\//, /^src\/app\/api\/admin\/plan\//, /^src\/components\/plan\//];
  const readsPlans = /from\s+["'](@\/lib\/plan|@\/components\/plan)[/"']|getTable\(\s*["']plans["']\s*\)|["']private-plans["']/;
  const files = sources(join(process.cwd(), "src"));
  const readers = files.filter((f) => readsPlans.test(readFileSync(f, "utf8")));
  assert.ok(readers.includes("src/app/admin/plan/[planId]/page.tsx") && readers.includes("src/app/api/admin/plan/route.ts"), "the scan finds the admin plan routes");
  assert.deepStrictEqual(
    readers.filter((f) => !allowed.some((a) => a.test(f))),
    [],
  );
});
