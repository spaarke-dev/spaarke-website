/**
 * Parity with the private v06 reference package. Skipped unless
 * PLAN_REFERENCE_PACKAGE names the folder holding inputs.json and
 * expected.json (spaarke-research/2026-12-business-planning-lab/reference).
 * Nothing from the package is in git; failures name a figure id, not a value.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { network } from "@/lib/scenario/investor";
import { fixture } from "@/lib/scenario/test-fixture";
import { calculatePlan } from "./engine";
import { expensesSchedule } from "./expenses";
import { aggregateProvider } from "./network";
import { parseReference, referenceFigures, referencePlan, tolerance, type ExpectedFigure } from "./reference";
import { validatePlanInputs, validateScenarios } from "./validate";

const root = process.env.PLAN_REFERENCE_PACKAGE;
const skip = !root ? "PLAN_REFERENCE_PACKAGE is not set" : !existsSync(join(root, "expected.json")) ? "reference package not found" : false;
const read = (f: string) => JSON.parse(readFileSync(join(root!, f), "utf8"));

test("every reference figure matches the legacy definitions", { skip }, () => {
  const ref = parseReference(read("inputs.json"));
  const expected: ExpectedFigure[] = read("expected.json").figures;
  const got = referenceFigures(ref);
  const off = expected.filter((f) => !(f.id in got) || Math.abs(got[f.id] - f.value) > tolerance(f)).map((f) => f.id);
  assert.deepStrictEqual(off, [], `figures off: ${off.join(", ")}`);
  assert.ok(expected.length >= 60);
});

test("the reference plan reproduces the legacy monthly operating figures and raise", { skip }, () => {
  const ref = parseReference(read("inputs.json"));
  const plan = referencePlan(ref);
  const inputs = validatePlanInputs(plan.inputs);
  validateScenarios(plan.scenarios, inputs.operating.drivers);
  const n = network(ref.inputs);
  const op = aggregateProvider.calculate(inputs);
  const central = expensesSchedule(inputs, { drivers: inputs.operating.drivers, operating: op.months }).lines[0].values;
  op.months.forEach((m, i) => {
    assert.equal(m.revenue, n.rows[i].revenue);
    assert.equal(central[i], n.rows[i].central);
  });
  assert.equal(inputs.centralBudget.mode, "legacy-aggregate");
  assert.equal(inputs.financing.events[0].proceeds, n.raise);
  assert.equal(inputs.legacyEstimate, ref.legacyEstimate);
});

test("the reference plan's funding measures are the reference figures", { skip }, () => {
  const ref = parseReference(read("inputs.json"));
  const expected = new Map((read("expected.json").figures as ExpectedFigure[]).map((f) => [f.id, f]));
  const plan = referencePlan(ref);
  const r = calculatePlan(validatePlanInputs(plan.inputs), undefined, "reference");
  const want = (id: string, got: number) => {
    const f = expected.get(id)!;
    assert.ok(Math.abs(got - f.value) <= tolerance(f), id);
  };
  want("base.raise", r.funding.requirement24);
  want("base.raise60", r.funding.requirement60);
  want("base.peak60", r.funding.peakDeficit);
  want("base.troughMonth", r.funding.troughMonth);
  const phased = calculatePlan(validatePlanInputs(plan.inputs), plan.scenarios[1], "reference");
  want("phased.raise", phased.funding.requirement24);
  want("phased.raise60", phased.funding.requirement60);
  want("phased.troughMonth", phased.funding.troughMonth);
  assert.deepStrictEqual(r.checks.filter((c) => c.status === "fail"), []);
});

// Always run: the package checks, on the synthetic fixture.
const synthetic = { id: "v06-reference", engineVersion: "investor-v4", version: "2026-12-10", phased: { activationRamp: 4 }, legacyEstimate: 100, inputs: fixture };

test("a reference package is checked before use", () => {
  const ok = parseReference(synthetic);
  assert.equal(ok.id, "v06-reference");
  assert.throws(() => parseReference({ ...synthetic, id: "other" }), /reference\.id/);
  assert.throws(() => parseReference({ ...synthetic, engineVersion: "investor-v3" }), /engineVersion/);
  assert.throws(() => parseReference({ ...synthetic, phased: { nope: 1 } }), /reference\.phased\.nope/);
  assert.throws(() => parseReference({ ...synthetic, phased: { activationRamp: 0 } }), /reference\.phased/);
  assert.throws(() => parseReference({ ...synthetic, inputs: { ...fixture, launches1: -1 } }), /reference\.inputs/);
  assert.throws(() => parseReference({ ...synthetic, legacyEstimate: Number.NaN }), /legacyEstimate/);
});

test("figures cover the annual table and the funding figures; tolerance follows the source's rounding", () => {
  const f = referenceFigures(parseReference(synthetic));
  assert.equal(Object.keys(f).length, 55 + 14);
  assert.ok(Object.values(f).every(Number.isFinite));
  assert.equal(tolerance({ id: "x", value: 1, decimals: 9 }), 1e-6);
  assert.equal(tolerance({ id: "x", value: 1, decimals: 3 }), 0.0005);
});
