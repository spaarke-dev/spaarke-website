/**
 * The synthetic fixtures re-derived by hand arithmetic, so a typo in an
 * expected value fails here before an engine test relies on it (task 071).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture as v4 } from "../test-fixture";
import { INVESTOR_V5_KEYS } from "./types";
import { behaviorFixtures as b, convertedFromV4Fixture as c, syntheticV5, syntheticV5Catalogue } from "./fixtures";

const near = (x: number, y: number, tol = 1e-9) => Math.abs(x - y) <= tol;

test("the synthetic v5 scenarios carry every v5 key, all finite", () => {
  for (const s of [c, syntheticV5, syntheticV5Catalogue]) {
    assert.deepEqual(Object.keys(s).sort(), [...INVESTOR_V5_KEYS].sort());
    for (const k of INVESTOR_V5_KEYS) assert.ok(Number.isFinite(s[k]), k);
  }
});

test("the converted fixture follows the contract C4 map", () => {
  const F = v4.transferable * (1 - v4.discount / 100);
  const C = F * (1 - v4.initialMargin / 100);
  assert.equal(c.comparableBaseline, v4.transferable);
  assert.equal(c.priceAdjustment, -v4.discount);
  assert.equal(c.feeEscalation, 0);
  assert.ok(near(c.baseFee, F));
  assert.ok(near(c.costPersonnel, (F * v4.directLaborShare) / 100));
  assert.ok(near(c.costTechnology, (F * v4.techShare) / 100));
  assert.ok(near(c.costPersonnel + c.costTechnology + c.costOther, C));
  assert.ok(near(c.smallCost, v4.smallFee * (1 - v4.portfolioMargin / 100)));
  assert.ok(near(c.largeCost, v4.largeFee * (1 - v4.portfolioMargin / 100)));
});

test("fee bridge fixture adds up", () => {
  const q = b.b2FeeBridge.quote;
  const k = syntheticV5Catalogue;
  assert.equal(q.base, k.baseFee);
  assert.equal(q.option, k.optionFees);
  assert.ok(near(q.overageAnnual, ((k.expectedUnits - k.includedUnits) * k.overageRate * 12) / 1000));
  assert.ok(near(q.dedicated, k.dedicatedLoadedCost * (1 + k.dedicatedMarkup / 100)));
  assert.ok(near(q.total, q.base + q.option + q.overageAnnual + q.dedicated));
  assert.ok(near(b.b2FeeBridge.vcp, q.total - b.b2FeeBridge.comparable));
  assert.ok(near(b.b2FeeBridge.vcpPercent, (b.b2FeeBridge.vcp / b.b2FeeBridge.comparable) * 100, 1e-6));
  for (const p of b.b2FeeBridge.priceCases) {
    assert.ok(near(p.fee, b.b2FeeBridge.comparable * (1 + p.adjustment / 100)));
    assert.ok(near(p.gross, p.fee - b.b2FeeBridge.cost));
  }
  const o = b.b2FeeBridge.overage;
  assert.equal(o.monthlyDollars, (o.acceptedUnique - o.included) * o.rate);
  for (const u of o.noOverageAt) assert.ok(u <= o.included);
});

test("assurance, productivity and billing fixtures add up", () => {
  const t = b.b4Assurance.timing;
  assert.equal(t.expected.fromMonth9, t.before - t.reduction);
  const f = b.b4Assurance.floor;
  assert.equal(f.result, Math.max(f.planned, f.required));
  assert.equal(f.withFallbackNotIncluded, f.result + f.fallback);
  assert.equal(f.withFallbackIncluded, f.result);

  const p = b.b5Productivity;
  assert.equal(p.hours, (p.items * (p.beforeMinutes - p.afterMinutes)) / 60);
  assert.ok(near(p.fte, p.hours / p.productiveHours, 1e-9));
  assert.equal(p.allocated, p.residualHuman + p.ai);
  assert.ok(near(p.reductionPercent, ((p.baselineCost - p.allocated) / p.baselineCost) * 100));
  assert.equal(p.availableForRetirement, p.released - p.redeployed - p.monetized);

  const a = b.b6Billing.advance;
  assert.equal(a.billed, a.monthlyEarned * a.months);
  assert.equal(a.expected[1].liability, a.billed - a.monthlyEarned);
  assert.equal(a.expected[2].liability, a.billed - a.monthlyEarned * a.months);
});
