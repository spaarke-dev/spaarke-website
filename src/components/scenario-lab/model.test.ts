import { test } from "node:test";
import assert from "node:assert/strict";
import { capital, maturity, portfolio, workflow, TARGET_FIRMS } from "./model";
import { defaults, fieldValue, scenarios, snap, type ScenarioId } from "./scenarios";

const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const shown = (id: ScenarioId, v = defaults()[id]) =>
  scenarios.find((s) => s.id === id)!.metrics(v).map((m) => m.value);

// The acceptance tests from the scenario lab handoff (README, 2026-12-08).

test("portfolio defaults: 45 firms, $108.00M, $32.40M, 0.64%", () => {
  assert.deepEqual(shown("portfolio"), ["45", "$108.00M", "$32.40M", "0.64%"]);
  assert.equal(TARGET_FIRMS, 7072);
});

test("portfolio with no firms gives no revenue or profit", () => {
  const r = portfolio({ small: 0, mid: 0, large: 0, smallFee: 0.8, midFee: 2.3, largeFee: 5, margin: 30 });
  assert.equal(r.revenue, 0);
  assert.equal(r.grossProfit, 0);
  assert.equal(r.penetration, 0);
});

test("capital defaults: $575,000, $425,000, 18.5%, 8.5 months", () => {
  assert.deepEqual(shown("capital"), ["$575,000", "$425,000", "18.5%", "8.5 months"]);
});

test("capital with no positive contribution shows Not achieved", () => {
  const v = { fee: 0.5, margin: 5, capital: 300, overhead: 150 };
  assert.equal(capital(v).paybackMonths, null);
  assert.equal(shown("capital", v)[3], "Not achieved");
  assert.equal(capital({ fee: 1, margin: 15, capital: 300, overhead: 150 }).paybackMonths, null);
});

test("workflow defaults: $180,000, $75,000, $105,000, 58.3%", () => {
  assert.deepEqual(shown("workflow"), ["$180,000", "$75,000", "$105,000", "58.3%"]);
});

test("workflow savings can be negative", () => {
  const v = { volume: 20000, before: 2, after: 4, labor: 45, tech: 0.75 };
  const r = workflow(v);
  assert.ok(r.savings < 0);
  assert.equal(shown("workflow", v)[2], "-$45,000");
});

test("maturity defaults: about $2.12M fee, $1.32M cost, $0.80M profit, 37.9%", () => {
  assert.deepEqual(shown("maturity"), ["$2.12M", "$1.32M", "$0.80M", "37.9%"]);
});

test("maturity with no reductions keeps year five equal to year one", () => {
  const r = maturity({ fee: 2.3, margin: 20, feeDecline: 0, costDecline: 0 });
  close(r.fee, 2.3e6);
  close(r.cost, 2.3e6 * 0.8);
  close(r.margin, 20);
});

test("maturity margin narrows when cost falls more slowly than fees", () => {
  const r = maturity({ fee: 2.3, margin: 20, feeDecline: 8, costDecline: 2 });
  assert.ok(r.margin < 20);
});

test("every default sits on its slider's bounds and step", () => {
  for (const s of scenarios) {
    for (const field of s.fields) {
      assert.equal(snap(field, field.initial), field.initial, `${s.id}.${field.key}`);
    }
  }
});

test("snap rounds float drift and clamps to bounds", () => {
  const fee = scenarios[0].fields.find((x) => x.key === "smallFee")!;
  assert.equal(snap(fee, 0.30000000000000004), 0.3);
  assert.equal(snap(fee, 99), 3);
  assert.equal(snap(fee, -1), 0.1);
  assert.equal(snap(fee, Number.NaN), 0.8);
});

test("slider values read as the reader expects", () => {
  assert.equal(fieldValue("millions", 2.3), "$2.3M");
  assert.equal(fieldValue("millions", 5), "$5.0M");
  assert.equal(fieldValue("thousands", 300), "$300K");
  assert.equal(fieldValue("dollars", 45), "$45");
  assert.equal(fieldValue("cents", 0.75), "$0.75");
  assert.equal(fieldValue("percent", 2.5), "2.5%");
  assert.equal(fieldValue("minutes", 12), "12 min");
  assert.equal(fieldValue("count", 20000), "20,000");
});
