/**
 * Engine 05.14: central SG&A as the Year 1 budget, then a share of revenue
 * that falls as revenue doubles. Synthetic figures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0514_DEFAULTS } from "./commercial/types";
import { central, centralShareCost, centralSupported, network, upgradeTo0514, validate } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const SHARE: InvestorV5Inputs = { ...syntheticV5, capacityMode: 3, centralRevenueShare: 5, centralShareDecline: 10 };

test("05.14 upgrade: a record without the share inputs gets 0, and modes 0 to 2 are unchanged", () => {
  const old = Object.fromEntries(Object.entries(syntheticV5).filter(([k]) => k !== "centralRevenueShare" && k !== "centralShareDecline"));
  assert.deepEqual(upgradeTo0514(old), { ...old, ...V5_0514_DEFAULTS });
  for (const mode of [0, 1, 2]) assert.deepEqual(network({ ...syntheticV5, capacityMode: mode, centralRevenueShare: 7 }).rows, network({ ...syntheticV5, capacityMode: mode }).rows);
});

test("the floor holds until the share of revenue reaches it, then the share takes over, falling per doubling", () => {
  const a = { centralRevenueShare: 5, centralShareDecline: 10 };
  close(centralShareCost(a, 10_000, 900), 900);
  close(centralShareCost(a, 18_000, 900), 900); // exactly at the crossover
  close(centralShareCost(a, 36_000, 900), 36_000 * 0.05 * 0.9); // one doubling
  close(centralShareCost(a, 72_000, 900), 72_000 * 0.05 * 0.81); // two doublings
  close(centralShareCost({ centralRevenueShare: 5, centralShareDecline: 0 }, 72_000, 900), 3600);
  // Continuous and rising past the crossover.
  let prev = 900;
  for (let r = 18_000; r < 500_000; r += 1000) {
    const c = centralShareCost(a, r, 900);
    assert.ok(c >= prev - 1e-9);
    prev = c;
  }
});

test("the network charges the Year 1 budget, then the share of annualized revenue", () => {
  const net = network(SHARE);
  const floor = central(SHARE)[0].total;
  for (const r of net.rows) close(r.central * 12, centralShareCost(SHARE, r.revenue * 12, floor), 1e-6);
  const flat = network({ ...SHARE, centralRevenueShare: 0.0001 });
  for (const r of flat.rows) close(r.central * 12, floor, 1e-6);
});

test("validation and unused inputs", () => {
  assert.throws(() => validate({ ...SHARE, centralRevenueShare: 0 }), /share of revenue must be above 0%/);
  assert.throws(() => validate({ ...SHARE, centralShareDecline: 50 }), /per doubling of revenue must be below 50%/);
  assert.throws(() => validate({ ...SHARE, capacityMode: 4 }), /Invalid capacity/);
  assert.ok(inactiveInputs(syntheticV5).has("centralRevenueShare"));
  assert.ok(!inactiveInputs(SHARE).has("centralRevenueShare"));
  assert.equal(centralSupported(SHARE, 30, 10), null);
});
