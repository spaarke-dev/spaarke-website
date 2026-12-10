import { test } from "node:test";
import assert from "node:assert/strict";
import { central, network } from "@/lib/scenario/investor";
import { fixture } from "@/lib/scenario/test-fixture";
import { deliverySplitFrom, seedFromSet } from "./seed";
import { validatePlanInputs, validateScenarios } from "./validate";

// Invented tables in the reference's shape: [role, team, Y1, Y2] and [expense, Y1, Y2].
const reference = {
  roles: [
    ["Lead", "Leadership", 200, 200],
    ["Engineer 1", "Engineering", 150, 150],
    ["Engineer 2", "Engineering", 0, 160],
    ["Analyst", "Finance", 100, 110],
    ["Marketing", "Growth", 50, 60],
  ] as [string, string, number, number][],
  indirect: [
    ["Payroll taxes and benefits", 90, 124],
    ["Cloud and software", 80, 100],
    ["Travel", 20, 30],
  ] as [string, number, number][],
};
const set = {
  inputs: fixture,
  reference,
  presets: [
    { id: "conservative", label: "Conservative", inputs: { launchDelay: 3 } },
    { id: "accelerated", label: "Accelerated", inputs: { launches2: 6 } },
  ],
};

test("the seed validates, with its scenarios", () => {
  const s = seedFromSet(set);
  assert.deepStrictEqual(validatePlanInputs(s.inputs), s.inputs);
  const scenarios = validateScenarios(s.scenarios, s.inputs.operating.drivers);
  assert.deepStrictEqual(
    scenarios.map((x) => [x.id, x.label, x.kind]),
    [
      ["base", "Standard", "base"],
      ["conservative", "Conservative", "downside"],
      ["accelerated", "Accelerated", "accelerated"],
    ],
  );
});

test("positions become roles, marketing an expense, payroll burden a rate", () => {
  const b = seedFromSet(set).inputs.centralBudget;
  assert.equal(b.mode, "detailed");
  assert.deepStrictEqual(
    b.roles.map((r) => [r.title, r.startMonth, r.baseSalary]),
    [
      ["Lead", 1, 200],
      ["Engineer 1", 1, 150],
      ["Engineer 2", 13, 160],
      ["Analyst", 1, 100],
    ],
  );
  assert.ok(Math.abs(b.roles[3].annualIncrease - 10) < 1e-9);
  assert.ok(Math.abs(b.burdenPct - 20) < 1e-9);
  assert.deepStrictEqual(b.expenses.map((e) => e.label), ["Marketing", "Cloud and software", "Travel"]);
  assert.ok(!b.expenses.some((e) => /payroll/i.test(e.label)));
});

test("the adjustment line makes Years 1 and 2 equal the legacy central budget", () => {
  const b = seedFromSet(set).inputs.centralBudget;
  const legacy = central(fixture);
  const salary = [450, 620];
  const expenses = [150, 190];
  for (const y of [0, 1]) {
    const seeded = salary[y] * (1 + b.burdenPct / 100) + expenses[y] + b.referenceAdjustment[y];
    assert.ok(Math.abs(seeded - legacy[y].total) < 1e-9, `year ${y + 1}`);
  }
  assert.deepStrictEqual(b.referenceAdjustment.slice(2), [0, 0, 0]);
  assert.equal(b.unallocatedGrowth, fixture.centralGrowth);
});

test("without reference tables the plan starts on the legacy aggregate", () => {
  const s = seedFromSet({ inputs: fixture });
  assert.equal(s.inputs.centralBudget.mode, "legacy-aggregate");
  assert.ok(s.warnings.some((w) => w.code === "seed.no-reference"));
});

test("the delivery split follows the labor and technology shares", () => {
  const d = deliverySplitFrom(fixture);
  const delivery = 100 - fixture.initialMargin;
  assert.ok(Math.abs(d.personnel - (fixture.directLaborShare / delivery) * 100) < 1e-9);
  assert.ok(Math.abs(d.personnel + d.technology + d.other - 100) < 1e-9);
});

test("seeding leaves tax and opening balances for finance, and proposes the initial equity", () => {
  const s = seedFromSet(set);
  assert.equal(s.inputs.openingBalances, null);
  assert.equal(s.inputs.tax.enabled, false);
  assert.equal(s.inputs.tax.reviewed, false);
  const [equity, ...rest] = s.inputs.financing.events;
  assert.equal(rest.length, 0);
  assert.deepStrictEqual(
    { month: equity.month, instrument: equity.instrument, status: equity.status, included: equity.included, proceeds: equity.proceeds },
    { month: 1, instrument: "equity", status: "proposed", included: true, proceeds: network(set.inputs).raise },
  );
  assert.ok(s.warnings.some((w) => w.code === "seed.opening-balances"));
  assert.ok(s.warnings.some((w) => w.code === "seed.financing"));
});
