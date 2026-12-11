/**
 * Funding view (task 054): the reserve is a target, never spend, and the
 * sensitivities run from a result without its schedules (what the Lab
 * holds). Synthetic fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePlan } from "./engine";
import { planSensitivities } from "./sensitivities";
import { planFixture } from "./test-fixture";

test("raising the reserve changes the requirement and the gap, never cash or the statements", () => {
  const low = structuredClone(planFixture);
  low.reserve = { kind: "percent-of-peak", pct: 5 };
  const high = structuredClone(planFixture);
  high.reserve = { kind: "percent-of-peak", pct: 40 };
  const a = calculatePlan(low, undefined, "t");
  const b = calculatePlan(high, undefined, "t");
  assert.deepEqual(a.funding.cashAfterFunding, b.funding.cashAfterFunding);
  assert.deepEqual(
    a.statements.months.map((m) => m.values["pl.netIncome"]),
    b.statements.months.map((m) => m.values["pl.netIncome"]),
  );
  assert.ok(b.funding.reserveTarget > a.funding.reserveTarget);
  assert.ok(b.funding.requirement24 > a.funding.requirement24);
  assert.equal(b.funding.restoreReserve, Math.max(0, b.funding.reserveTarget - b.funding.troughCash));
});

test("sensitivities run from a result without schedules, as deltas from it", () => {
  const full = calculatePlan(planFixture, undefined, "t");
  const { schedules: _s, ...view } = full; // eslint-disable-line @typescript-eslint/no-unused-vars
  const rows = planSensitivities(planFixture, undefined, view);
  assert.equal(rows.length, 7);
  for (const r of rows) {
    assert.ok(r.result, r.label);
    assert.equal(r.result.delta24, r.result.requirement24 - full.funding.requirement24);
  }
  assert.ok(rows.find((r) => r.label.startsWith("Launch delay"))!.result!.delta24 !== 0);
});
