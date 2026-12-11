import { test } from "node:test";
import assert from "node:assert/strict";
import { central, network } from "@/lib/scenario/investor";
import { fixture } from "@/lib/scenario/test-fixture";
import { expensesSchedule, expenseValues } from "./expenses";
import { aggregateProvider } from "./network";
import { seedFromSet } from "./seed";
import { planFixture } from "./test-fixture";
import { roleSalary, staffing, workforceSchedule } from "./workforce";
import type { PlanInputs, ScheduleResult } from "./types";

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);
const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
const ctx = (p: PlanInputs) => ({ drivers: p.operating.drivers, operating: aggregateProvider.calculate(p).months });
const total = (r: ScheduleResult, account?: string) =>
  Array.from({ length: 60 }, (_, i) => r.lines.filter((l) => !account || l.account === account).reduce((s, l) => s + l.values[i], 0));
const year = (s: number[], y: number) => s.slice(y * 12, y * 12 + 12).reduce((a, b) => a + b, 0);

test("a role costs from its start to its end, rising on each anniversary", () => {
  const s = roleSalary({ id: "r", title: "R", function: "F", startMonth: 7, endMonth: 30, fte: 0.5, baseSalary: 120, annualIncrease: 10 });
  assert.equal(s[5], 0);
  close(s[6], 5);
  close(s[17], 5);
  close(s[18], 5.5);
  close(s[29], 5.5);
  assert.equal(s[30], 0);
});

test("headcount and FTE are counted separately", () => {
  const { headcount, fte } = staffing(planFixture.centralBudget.roles);
  assert.equal(headcount[0], 2);
  assert.equal(fte[0], 2);
  assert.equal(headcount[12], 3);
  assert.equal(fte[12], 2.5);
});

test("payroll burden moves the burden lines and nothing else", () => {
  const a = workforceSchedule(plan());
  const b = workforceSchedule(plan((p) => (p.centralBudget.burdenPct += 10)));
  assert.deepStrictEqual(total(b, "pl.central.payroll"), total(a, "pl.central.payroll"));
  const role = planFixture.centralBudget.roles[0];
  close(total(b, "pl.central.burden")[0] - total(a, "pl.central.burden")[0], (role.baseSalary / 12 + planFixture.centralBudget.roles[1].baseSalary / 12) * 0.1);
  // A role with its own rate keeps it.
  const own = b.lines.find((l) => l.id === "burden-eng-2")!;
  const ownBefore = a.lines.find((l) => l.id === "burden-eng-2")!;
  assert.deepStrictEqual(own.values, ownBefore.values);
  // Nonpayroll lines never carry burden.
  const ea = expensesSchedule(plan(), ctx(plan()));
  const eb = expensesSchedule(plan((p) => (p.centralBudget.burdenPct += 10)), ctx(plan()));
  assert.deepStrictEqual(total(eb, "pl.central.nonpayroll"), total(ea, "pl.central.nonpayroll"));
  assert.ok(a.lines.every((l) => l.paymentLag === 0));
});

test("expense lines: yearly amounts, growth after the last year, monthly values, start and end", () => {
  const annual = expenseValues({ id: "x", label: "X", function: "F", category: "c", startMonth: 1, endMonth: null, amounts: { kind: "annual", byYear: [12, 24] }, growth: 50, paymentLag: 1 });
  close(annual[0], 1);
  close(annual[12], 2);
  close(annual[24], 3);
  close(annual[36], 4.5);
  const monthly = expenseValues({ id: "y", label: "Y", function: "F", category: "c", startMonth: 3, endMonth: 4, amounts: { kind: "monthly", values: Array.from({ length: 60 }, (_, i) => i) }, growth: 0, paymentLag: 0 });
  assert.deepStrictEqual(monthly.slice(0, 6), [0, 0, 2, 3, 0, 0]);
});

test("legacy aggregate mode charges exactly what network() does, capacity switch included", () => {
  for (const capacityMode of [0, 1]) {
    const p = plan((q) => {
      q.centralBudget.mode = "legacy-aggregate";
      q.operating.drivers.capacityMode = capacityMode;
    });
    const r = expensesSchedule(p, ctx(p));
    const n = network(p.operating.drivers);
    assert.equal(r.lines.length, 1);
    r.lines[0].values.forEach((v, i) => assert.equal(v, n.rows[i].central));
    assert.equal(workforceSchedule(p).lines.length, 0);
  }
});

test("stepped capacity follows the capacity policy after month 24, and says it is a sensitivity", () => {
  const p = plan((q) => (q.centralBudget.mode = "stepped-capacity"));
  const r = expensesSchedule(p, ctx(p));
  const n = network({ ...p.operating.drivers, capacityMode: 1 });
  r.lines[0].values.forEach((v, i) => assert.equal(v, n.rows[i].central));
  assert.ok(r.warnings.some((w) => w.code === "budget.capacity-policy"));
});

test("a plan seeded from a set reproduces the legacy central budget in all five years", () => {
  const set = {
    inputs: fixture,
    reference: {
      roles: [
        ["Lead", "Leadership", 200, 200],
        ["Engineer 1", "Engineering", 150, 150],
        ["Engineer 2", "Engineering", 0, 160],
        ["Marketing", "Growth", 50, 60],
      ] as [string, string, number, number][],
      indirect: [
        ["Payroll taxes and benefits", 70, 102],
        ["Cloud and software", 80, 100],
      ] as [string, number, number][],
    },
  };
  const p = seedFromSet(set).inputs;
  const wf = total(workforceSchedule(p));
  const ex = total(expensesSchedule(p, ctx(p)));
  const legacy = central(fixture);
  for (let y = 0; y < 5; y++) close(year(wf, y) + year(ex, y), legacy[y].total, 1e-9);
});

test("the growth line shrinks as real positions are added, never below zero", () => {
  const p = plan();
  const before = expensesSchedule(p, ctx(p)).lines.find((l) => l.id === "unallocated-growth")!;
  const hired = plan((q) =>
    q.centralBudget.roles.push({ id: "eng-3", title: "Engineer 3", function: "Engineering", startMonth: 25, endMonth: null, fte: 1, baseSalary: 60, annualIncrease: 0 }),
  );
  const after = expensesSchedule(hired, ctx(hired)).lines.find((l) => l.id === "unallocated-growth");
  assert.ok(!after || year(after.values, 2) < year(before.values, 2));
  const rich = plan((q) =>
    q.centralBudget.roles.push({ id: "big", title: "Big", function: "Leadership", startMonth: 25, endMonth: null, fte: 1, baseSalary: 100000, annualIncrease: 0 }),
  );
  const none = expensesSchedule(rich, ctx(rich)).lines.find((l) => l.id === "unallocated-growth");
  assert.ok(!none || none.values.every((v) => v >= 0));
});

test("the reference adjustment is its own line", () => {
  const p = plan((q) => (q.centralBudget.referenceAdjustment = [-0.36, 0, 0, 0, 0]));
  const adj = expensesSchedule(p, ctx(p)).lines.find((l) => l.account === "pl.central.adjustment")!;
  close(year(adj.values, 0), -0.36);
  assert.equal(year(adj.values, 1), 0);
});
