import { test } from "node:test";
import assert from "node:assert/strict";
import { planFixture, scenarioFixtures } from "./test-fixture";
import { openingGap, validatePlanInputs, validateScenarios, PlanInputError } from "./validate";
import type { PlanInputsV1 as PlanInputs } from "./types";

const clone = (): PlanInputs => structuredClone(planFixture);
const refused = (mutate: (p: PlanInputs & Record<string, unknown>) => void, path: RegExp) => {
  const p = clone() as PlanInputs & Record<string, unknown>;
  mutate(p);
  assert.throws(() => validatePlanInputs(p), (e: unknown) => e instanceof PlanInputError && path.test(e.path), String(path));
};

test("the fixture validates and comes back equal", () => {
  assert.deepStrictEqual(validatePlanInputs(clone()), planFixture);
});

test("unknown fields are dropped", () => {
  const p = clone() as PlanInputs & { extra?: number };
  p.extra = 1;
  (p.centralBudget.roles[0] as unknown as Record<string, unknown>).name = "someone";
  const out = validatePlanInputs(p) as PlanInputs & { extra?: number };
  assert.equal(out.extra, undefined);
  assert.equal((out.centralBudget.roles[0] as unknown as Record<string, unknown>).name, undefined);
});

test("each group refuses what it should, naming the field", () => {
  refused((p) => (p.schemaVersion = 3 as 1), /^schemaVersion$/);
  refused((p) => (p.fiscalStart = "2027-13"), /^fiscalStart$/);
  refused((p) => (p.operating.drivers.launches1 = -1), /^operating\.drivers/);
  refused((p) => (p.operating.drivers.activationRamp = 0), /^operating\.drivers$/);
  refused((p) => (p.operating.deliverySplit.other = 10), /deliverySplit$/);
  refused((p) => (p.operating.launches = { mode: "monthly", months: [0] }), /launches\.months\[0\]/);
  refused((p) => (p.operating.cohortOverrides = [{ cohort: 1 }, { cohort: 1 }]), /cohortOverrides\[1\]\.cohort/);
  refused((p) => (p.operating.cohortOverrides = [{ cohort: 999 }]), /^operating\.cohortOverrides$/);
  refused((p) => ((p.operating.launches = { mode: "monthly", months: [10] }), (p.operating.cohortOverrides = [{ cohort: 1, stopMonth: 5 }])), /^operating\.cohortOverrides$/);
  refused((p) => (p.centralBudget.roles[1].id = p.centralBudget.roles[0].id), /roles\[1\]\.id/);
  refused((p) => (p.centralBudget.roles[0].fte = 1.5), /roles\[0\]\.fte/);
  refused((p) => (p.centralBudget.roles[0].endMonth = 0), /roles\[0\]\.endMonth/);
  refused((p) => (p.centralBudget.burdenPct = 101), /burdenPct/);
  refused((p) => (p.centralBudget.expenses[0].amounts = { kind: "annual", byYear: [] }), /byYear/);
  refused((p) => (p.centralBudget.referenceAdjustment = [0, 0]), /referenceAdjustment/);
  refused((p) => (p.launchCosts.categories.setup = 0), /launchCosts\.categories/);
  refused((p) => (p.capex.events = [{ id: "x", label: "Laptops", month: 5, amount: 10, inServiceMonth: 4, lifeMonths: 36 }]), /inServiceMonth/);
  refused((p) => (p.tax.paymentMonths = [4, 4]), /tax\.paymentMonths/);
  refused((p) => ((p.tax.enabled = true), (p.tax.paymentMonths = [])), /tax\.paymentMonths/);
  refused((p) => (p.financing.events[0].issuanceCosts = 5000), /issuanceCosts/);
  refused((p) => (p.financing.events[0].ratePct = 5), /financing\.events\[0\]$/);
  refused((p) => (p.reserve = { kind: "fixed", amount: -1 }), /reserve\.amount/);
  refused((p) => (p.policies.revenueBasis = "maybe" as "gross"), /revenueBasis/);
});

test("debt repayments cannot exceed the draw or come first", () => {
  const debt = { id: "loan", label: "Loan", month: 6, instrument: "debt" as const, proceeds: 100, issuanceCosts: 1, status: "proposed" as const, included: true, ratePct: 8 };
  refused((p) => (p.financing.events = [{ ...debt, repayments: [{ month: 12, amount: 101 }] }]), /repayments$/);
  refused((p) => (p.financing.events = [{ ...debt, repayments: [{ month: 6, amount: 10 }] }]), /repayments\[0\]\.month/);
  const ok = clone();
  ok.financing.events = [{ ...debt, repayments: [{ month: 12, amount: 50 }] }];
  assert.equal(validatePlanInputs(ok).financing.events[0].interestLag, 0);
});

test("opening balances must tie", () => {
  const zero = { cash: 0, ar: 0, otherWC: 0, fixedGross: 0, accumDep: 0, otherAssets: 0, ap: 0, taxPayable: 0, interestPayable: 0, debt: 0, otherLiabilities: 0, paidIn: 0, retained: 0 };
  const tied = { ...zero, cash: 500, paidIn: 700, retained: -200 };
  assert.equal(openingGap(tied), 0);
  const p = clone();
  p.openingBalances = tied;
  assert.deepStrictEqual(validatePlanInputs(p).openingBalances, tied);
  refused((q) => (q.openingBalances = { ...tied, cash: 501 }), /^openingBalances$/);
  refused((q) => (q.openingBalances = { ...zero, accumDep: 5 }), /accumDep/);
});

test("scenarios need one base and valid driver patches", () => {
  assert.equal(validateScenarios(scenarioFixtures, planFixture.operating.drivers).length, 2);
  assert.throws(() => validateScenarios([], planFixture.operating.drivers), /exactly one base/);
  assert.throws(() => validateScenarios([...scenarioFixtures, { id: "x", label: "X", kind: "custom", drivers: { nope: 1 } }], planFixture.operating.drivers), /not an assumption/);
  assert.throws(() => validateScenarios([...scenarioFixtures, { id: "y", label: "Y", kind: "custom", drivers: { activationRamp: 0 } }], planFixture.operating.drivers), /scenarios\[2\]/);
});
