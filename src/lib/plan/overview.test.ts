import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePlan } from "./engine";
import { overview, yearLabels } from "./overview";
import { planFixture } from "./test-fixture";
import type { PlanInputs } from "./types";

const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
const close = (x: number, y: number) => assert.ok(Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)), `${x} vs ${y}`);

test("the overview reads year 5, the 24-month central budget and planned financing from the result", () => {
  const p = plan();
  const r = calculatePlan(p, undefined, "h");
  const o = overview(p, r);
  const y = r.statements.years;
  assert.equal(o.year5Revenue, y[4].values["pl.revenue.external"]);
  assert.equal(o.year5Ebitda, y[4].values["pl.ebitda"]);
  const months = r.statements.months.slice(0, 24);
  close(o.central24, months.reduce((s, m) => s + m.values["pl.central.payroll"] + m.values["pl.central.burden"] + m.values["pl.central.nonpayroll"] + m.values["pl.central.growth"] + m.values["pl.central.adjustment"] + m.values["pl.central.aggregate"], 0));
  assert.deepStrictEqual(o.financing, { included: 1000, proposed: true, events: 1 });
  assert.equal(o.annual.length, 5);
  assert.equal(o.annual[2].closingCash, r.statements.months[35].values["bs.cash"]);
  assert.deepStrictEqual(o.failedChecks, []);
});

test("a shortfall names its first month and what the funding lacks", () => {
  const p = plan((q) => (q.financing.events = []));
  const o = overview(p, calculatePlan(p, undefined, "h"));
  assert.ok(o.shortfall);
  assert.equal(o.shortfall!.year, Math.ceil(o.shortfall!.firstMonth / 12));
  assert.ok(o.shortfall!.restoreZero > 0);
  assert.equal(o.financing.events, 0);
  const rich = plan((q) => (q.financing.events[0].proceeds = 1e7));
  assert.equal(overview(rich, calculatePlan(rich, undefined, "h")).shortfall, null);
});

test("excluded events are not planned financing, and committed ones are not called proposed", () => {
  const p = plan((q) => {
    q.financing.events[0].status = "committed";
    q.financing.events.push({ ...q.financing.events[0], id: "x", included: false, status: "proposed" });
  });
  assert.deepStrictEqual(overview(p, calculatePlan(p, undefined, "h")).financing, { included: 1000, proposed: false, events: 1 });
});

test("year labels are plan years until a fiscal start is set", () => {
  assert.deepStrictEqual(yearLabels(null), ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"]);
  assert.deepStrictEqual(yearLabels("2027-01"), ["FY2027", "FY2028", "FY2029", "FY2030", "FY2031"]);
  assert.deepStrictEqual(yearLabels("2027-07").slice(0, 2), ["FY2028", "FY2029"]);
});
