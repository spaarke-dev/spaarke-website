/**
 * Engine 05.21 (owner, 2026-12-16, Q11): sales capacity, the secured pipeline
 * and the member capacity schedule. Synthetic figures only: none are Spaarke's
 * set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5, syntheticV5Catalogue } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0521_DEFAULTS, V5_0521_KEYS } from "./commercial/types";
import { calculate, capacityTiers, crossoverGrowth, steppedCrossover, upgradeTo0521, validate } from "./investor-v5";
import { ENGINE_RELEASES } from "./versions";

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const close = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} vs ${b}`);
const funnel = { qualified: 40, designRate: 50, signRate: 40 };

test("05.21 upgrade: a record without the new inputs gets 0 for each and computes as before", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.21");
  const old = Object.fromEntries(Object.entries(syntheticV5).filter(([k]) => !(V5_0521_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0521(old) as InvestorV5Inputs;
  for (const k of V5_0521_KEYS) assert.equal(up[k], V5_0521_DEFAULTS[k], k);
  assert.equal(digest(calculate(up)), digest(calculate(syntheticV5)));
  for (const y of calculate(syntheticV5).metrics.years) {
    assert.equal(y.salesCapacity, null);
    assert.equal(y.salesCapacityGap, null);
    assert.equal(y.securedCovered, null);
  }
});

test("05.21 sales capacity: sellers x opportunities per seller, tested against the required opportunities", () => {
  const r = calculate({ ...syntheticV5, ...funnel, sellers1: 1, sellers2: 2, sellers3: 2, sellers4: 3, sellers5: 3, opportunitiesPerSeller: 10 });
  const ys = r.metrics.years;
  assert.deepEqual(ys.map((y) => y.salesCapacity), [10, 20, 20, 30, 30]);
  for (const y of ys) {
    assert.ok(y.opportunitiesNeeded !== null);
    close(y.salesCapacityGap!, Math.max(0, y.opportunitiesNeeded! - y.salesCapacity!), `Year ${y.year}`);
  }
  // Without the funnel there is nothing to test against.
  const bare = calculate({ ...syntheticV5, designRate: 0, sellers1: 1, opportunitiesPerSeller: 10 });
  assert.equal(bare.metrics.years[0].salesCapacity, 10);
  assert.equal(bare.metrics.years[0].salesCapacityGap, null);
});

test("05.21 secured pipeline: used against the required opportunities in year order until it runs out", () => {
  const base = calculate({ ...syntheticV5, ...funnel });
  const need = base.metrics.years.map((y) => y.opportunitiesNeeded!);
  const secured = Math.round(need[0] + need[1] / 2);
  const r = calculate({ ...syntheticV5, ...funnel, securedPipeline: secured });
  const ys = r.metrics.years;
  close(ys[0].securedCovered!, need[0]);
  close(ys[1].securedCovered!, secured - need[0]);
  close(ys[2].securedCovered!, 0);
  for (const y of ys) close(y.stillToFind!, y.opportunitiesNeeded! - y.securedCovered!);
});

test("05.21 member capacity: a tier at each multiple of the step, and the crossover moves earlier", () => {
  assert.equal(capacityTiers(0, 25), 0);
  assert.equal(capacityTiers(0.249, 25), 0);
  assert.equal(capacityTiers(0.25, 25), 1);
  assert.equal(capacityTiers(1, 25), 4);
  assert.equal(capacityTiers(1, 0), 0);
  // Synthetic terms: B 1000, F 1100, v 50%, w 20%: the linear crossover is at 35.7%; a 10% tier every 10% brings it to 10%.
  close(crossoverGrowth(1100, 1000, 50, 20)!, (100 / 280) * 100);
  close(steppedCrossover(1100, 1000, 50, 20, 10, 10)!, 10);
  const r = calculate({ ...syntheticV5, memberCapacityStep: 25, memberCapacityStepCost: 5 });
  assert.deepEqual(r.alternatives.capacitySchedule, { stepPercent: 25, stepCostPercent: 5 });
  assert.equal(calculate(syntheticV5).alternatives.capacitySchedule, null);
});

test("05.21 validation: ranges, and the capacity schedule needs both its terms", () => {
  assert.throws(() => validate({ ...syntheticV5, sellers1: 500 }), /Sales headcount/);
  assert.throws(() => validate({ ...syntheticV5, opportunitiesPerSeller: 5000 }), /Opportunities per seller/);
  assert.throws(() => validate({ ...syntheticV5, memberCapacityStep: 20 }), /both the step and the cost/);
  assert.throws(() => validate({ ...syntheticV5, memberCapacityStepCost: 20 }), /both the step and the cost/);
  assert.doesNotThrow(() => validate({ ...syntheticV5Catalogue, memberCapacityStep: 20, memberCapacityStepCost: 5, sellers1: 2, opportunitiesPerSeller: 12, securedPipeline: 8 }));
});
