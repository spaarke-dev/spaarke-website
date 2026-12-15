import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0508_DEFAULTS, V5_0508_KEYS } from "./commercial/types";
import { pathFactor } from "./commercial/costs";
import { calculate, levers, maturity, upgradeTo0508, validate } from "./investor-v5";
import { builderFields } from "./builder";

/** Synthetic levers (not Spaarke's figures): 15% savings, 5% premium at 40% cost, 30% over 10 months, then 6% a year. */
const LEVERS: Partial<InvestorV5Numbers> = {
  leverMode: 1,
  operatingSavings: 15,
  capabilityPremium: 5,
  capabilityCostShare: 40,
  transformationReduction: 30,
  transformationMonths: 10,
  ongoingEfficiency: 6,
  feeEscalation: 0,
  assuranceCost: 0,
  readinessLag: 7,
  retirementLag: 11,
  resourceFloor: 99999,
};
const A: InvestorV5Inputs = { ...syntheticV5, ...LEVERS };
const B = syntheticV5.comparableBaseline;
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("05.08 defaults: an older record gets each lever key at 0, and the result is unchanged", () => {
  const stripped = Object.fromEntries(Object.entries(syntheticV5).filter(([k]) => !(V5_0508_KEYS as readonly string[]).includes(k)));
  assert.deepEqual(
    Object.fromEntries(V5_0508_KEYS.map((k) => [k, (upgradeTo0508(stripped) as Record<string, number>)[k]])),
    { ...V5_0508_DEFAULTS },
  );
  assert.deepEqual(calculate(stripped as InvestorV5Inputs), calculate(syntheticV5));
  assert.equal(calculate(syntheticV5).levers, null);
});

test("05.08 fee: existing operations at the operating savings plus the capability premium, against today's spend", () => {
  const r = calculate(A);
  close(r.bridge.base, B * 0.85);
  close(r.bridge.options, B * 0.05);
  close(r.bridge.total, B * 0.9);
  close(r.bridge.vcpPercent!, -10);
  const L = levers(A)!;
  close(L.operatingSavings, B * 0.15);
  close(L.capabilityPremium, B * 0.05);
  close(L.netChangePercent!, -10);
  // The price position and the catalog quote are not read.
  assert.deepEqual(calculate({ ...A, priceAdjustment: 25, pricingBasis: 1, baseFee: 1, targetVcpMode: 1, targetVcp: 30 }).bridge, r.bridge);
});

test("05.08 cost: existing operations start at today's spend and follow the transformation path; capabilities at their share of the fee", () => {
  const p = { reduction: 30, months: 10, ongoing: 6 };
  close(pathFactor(p, 0), 1);
  close(pathFactor(p, 5), 0.85);
  close(pathFactor(p, 10), 0.7);
  close(pathFactor(p, 22), 0.7 * 0.94);
  close(pathFactor({ ...p, months: 0 }, 0), 0.7);
  const L = levers(A)!;
  close(L.inception.costExisting, B);
  close(L.inception.costCapability, B * 0.05 * 0.4);
  close(L.inception.margin!, ((0.9 - 1 - 0.02) / 0.9) * 100);
  close(L.afterTransformation.costExisting, B * 0.7);
  assert.equal(L.transformationMonths, 10);
  // Contract Year 5 sums months 48 to 59.
  let y5 = 0;
  for (let m = 48; m < 60; m++) y5 += (B * pathFactor(p, m)) / 12;
  close(L.year5.costExisting, y5, 1e-6);
  close(maturity(A)[4].cost, y5 + B * 0.02, 1e-6);
  // One clock: the planned cost lines, cost decline, the resource floor and the readiness lags are not read.
  assert.deepEqual(levers({ ...A, costPersonnel: 1, costTechnology: 2, costOther: 3, costDecline: 50, readinessLag: 0, retirementLag: 0, resourceFloor: 0 }), L);
});

test("05.08: each firm size and the mix carry the levers", () => {
  const a: InvestorV5Inputs = { ...A, mixSmall: 40, mixMedium: 60, mixLarge: 0, firmSizes: { small: { comparableBaseline: B / 2 } } };
  const r = calculate(a);
  close(r.sizes.bySize.small!.levers!.baseline, B / 2);
  close(r.sizes.bySize.medium!.levers!.baseline, B);
  close(r.levers!.baseline, 0.4 * (B / 2) + 0.6 * B);
  close(r.levers!.netChangePercent!, -10);
  close(r.levers!.inception.margin!, ((0.9 - 1 - 0.02) / 0.9) * 100);
});

test("05.08 validation", () => {
  assert.throws(() => validate({ ...A, operatingSavings: 100 }), /Operating savings/);
  assert.throws(() => validate({ ...A, transformationReduction: 100 }), /transformation reduction/);
  assert.throws(() => validate({ ...A, ongoingEfficiency: 100 }), /Ongoing efficiency/);
  assert.throws(() => validate({ ...A, transformationMonths: 61 }), /transformation period/);
  assert.throws(() => validate({ ...A, transformationMonths: 2.5 }), /whole number/);
  assert.throws(() => validate({ ...A, leverMode: 2 }), /leverMode must be 0 or 1/);
  assert.doesNotThrow(() => validate(A));
});

test("05.08 Builder: the levers show under leverMode 1, the price position and planned cost lines under 0", () => {
  const ids = (inputs: InvestorV5Inputs, stage: number) => {
    const f = builderFields(stage, inputs, "investor");
    return [...f.decision, ...f.material, ...f.detailed.flatMap((g) => g.entries)].map((e): string => e.id);
  };
  const on2 = ids(A, 2), on3 = ids(A, 3), off2 = ids(syntheticV5, 2), off3 = ids(syntheticV5, 3);
  for (const k of ["operatingSavings", "capabilityPremium"]) assert.ok(on2.includes(k) && !off2.includes(k), k);
  for (const k of ["transformationReduction", "transformationMonths", "ongoingEfficiency", "capabilityCostShare"]) assert.ok(on3.includes(k) && !off3.includes(k), k);
  for (const k of ["pricingBasis", "priceAdjustment"]) assert.ok(!on2.includes(k) && off2.includes(k), k);
  for (const k of ["costPersonnel", "costDecline", "readinessLag", "retirementLag"]) assert.ok(!on3.includes(k) && off3.includes(k), k);
  assert.ok(![...on2, ...off2].includes("leverMode"));
});
