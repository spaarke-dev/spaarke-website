/**
 * Engine 05.13: the transformation can start during onboarding. Synthetic
 * figures only: none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0505_KEYS, V5_0513_DEFAULTS } from "./commercial/types";
import { pathFactor } from "./commercial/costs";
import { calculate, levers, network, upgradeTo0513, validateTransformationLead as validate } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic levers and signings by size (not Spaarke's figures). */
const LEVERS: Partial<InvestorV5Numbers> = { leverMode: 1, operatingSavings: 15, capabilityPremium: 5, capabilityCostShare: 40, transformationReduction: 30, transformationMonths: 10, ongoingEfficiency: 6, deliveryFloor: 60 };
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...LEVERS,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  firmSizes: { small: { comparableBaseline: 1800 }, large: { comparableBaseline: 4600 } },
  signSmall1: 2,
  signSmall2: 3,
  signMedium1: 1,
  signMedium2: 2,
  signMedium3: 3,
  signLarge2: 1,
  signLarge4: 2,
  onboardSmall: 3,
  onboardMedium: 5,
  onboardLarge: 8,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 6,
};

test("05.13 upgrade: a record without transformationLead gets 0, and 0 reproduces the transformation from go-live", () => {
  const old = Object.fromEntries(Object.entries(PLAN).filter(([k]) => k !== "transformationLead"));
  assert.equal((upgradeTo0513(old) as InvestorV5Inputs).transformationLead, 0);
  assert.equal(V5_0513_DEFAULTS.transformationLead, 0);
  assert.deepEqual(network({ ...PLAN, transformationLead: 0 }).rows, network(PLAN).rows);
});

test("the path's clock starts lead months before go-live", () => {
  const p = { reduction: 30, months: 10, ongoing: 6 };
  for (const m of [0, 3, 9, 10, 25]) close(pathFactor({ ...p, lead: 4 }, m), pathFactor(p, m + 4));
  close(pathFactor({ ...p, lead: 10 }, 0), 0.7);
});

test("a lead lowers delivery cost and raises margin and cash, and leaves revenue alone", () => {
  const lead = { ...PLAN, transformationLead: 3, firmSizes: { small: { comparableBaseline: 1800, transformationLead: 3 }, large: { comparableBaseline: 4600, transformationLead: 8 } } };
  const before = network(PLAN);
  const after = network(lead);
  after.annual.forEach((y, i) => {
    close(y.revenue, before.annual[i].revenue);
    assert.ok(y.delivery <= before.annual[i].delivery + 1e-9, `Year ${i + 1}`);
  });
  assert.ok(after.annual[0].delivery < before.annual[0].delivery);
  assert.ok(after.funding.peak60 < before.funding.peak60);
  const m = calculate(lead).maturity;
  const m0 = calculate(PLAN).maturity;
  assert.ok(m[0].margin! > m0[0].margin!);
});

test("the lead can be at most the months from signing to go-live, per size", () => {
  validate({ ...PLAN, transformationLead: 5, firmSizes: { small: { comparableBaseline: 1800, transformationLead: 3 }, large: { comparableBaseline: 4600 } } });
  assert.throws(() => validate({ ...PLAN, transformationLead: 6, firmSizes: { small: { comparableBaseline: 1800, transformationLead: 0 }, large: { comparableBaseline: 4600 } } }), /Medium firms: the transformation can start at most 5 months/);
  // Small inherits the base lead unless it sets its own.
  assert.throws(() => validate({ ...PLAN, transformationLead: 4 }), /Small firms: the transformation can start at most 3 months/);
  assert.throws(() => validate({ ...PLAN, launchDelay: 0, launchDriver: 0, transformationLead: 1 }), /at most 0 months/);
});

test("the levers report the transformation as complete lead months sooner", () => {
  const l = levers({ ...PLAN, transformationLead: 4 })!;
  const l0 = levers(PLAN)!;
  assert.ok(l.inception.costExisting < l0.inception.costExisting);
  close(l.afterTransformation.costExisting, l0.afterTransformation.costExisting, 1e-6);
});

test("the lead is unused when the levers are off", () => {
  assert.ok(inactiveInputs({ ...PLAN, leverMode: 0 }).has("transformationLead"));
  assert.ok(!inactiveInputs(PLAN).has("transformationLead"));
});
