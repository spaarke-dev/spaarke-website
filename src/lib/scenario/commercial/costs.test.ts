import { test } from "node:test";
import assert from "node:assert/strict";
import { cohortMonths, cohorts } from "../investor";
import { fixture as v4 } from "../test-fixture";
import { costProvider, costYear, legacyCostProvider, margin, plannedAnnual, validateCostTerms } from "./costs";
import { feeBridge } from "./fees";
import { behaviorFixtures as b, syntheticV5, syntheticV5Catalogue } from "./fixtures";
import { toTermsFromInvestor } from "./terms";
import type { CohortMonthContext, CommercialTerms } from "./types";

const near = (x: number, y: number, tol = 1e-9) => Math.abs(x - y) <= tol;
const ctx = (monthsLive: number, activation = 1): CohortMonthContext => ({
  month: monthsLive + 1,
  launchMonth: 1,
  monthsLive,
  contractYear: Math.floor(monthsLive / 12),
  activation,
});
const single = (annual: number) => ({ ...syntheticV5, costPersonnel: annual, costTechnology: 0, costOther: 0 });

test("price alone never changes cost; gross profit moves one for one (fixture B2)", () => {
  const f = b.b2FeeBridge;
  const months = f.priceCases.map((p) => {
    const t = toTermsFromInvestor({ ...single(f.cost), comparableBaseline: f.comparable, priceAdjustment: p.adjustment });
    const cost = costProvider(t)(ctx(0)).total * 12;
    assert.ok(near(cost, f.cost));
    assert.ok(near(feeBridge(t).total - cost, p.gross));
    return Array.from({ length: 60 }, (_, m) => costProvider(t)(ctx(m, Math.min(1, (m + 1) / 4))).total);
  });
  for (const m of months) assert.deepEqual(m, months[0]);
});

test("cost never reads the fee components", () => {
  const t = toTermsFromInvestor(syntheticV5Catalogue);
  const other: CommercialTerms = { ...t, components: [{ id: "base", kind: "base", annual: 1, billing: "sameMonth" }], priceAdjustment: 40 };
  for (const m of [0, 5, 13, 40]) assert.deepEqual(costProvider(other)(ctx(m)), costProvider(t)(ctx(m)));
});

test("lines sum to the planned cost; margin is derived and null at zero revenue", () => {
  const a = syntheticV5;
  const m = costProvider(toTermsFromInvestor(a))(ctx(2));
  assert.ok(near(m.personnel * 12, a.costPersonnel));
  assert.ok(near(m.technology * 12, a.costTechnology));
  assert.ok(near(m.other * 12, a.costOther));
  assert.ok(near(m.total, m.personnel + m.technology + m.other));
  assert.equal(margin(0, 10), null);
  assert.equal(margin(b.b2FeeBridge.zeroRevenue.revenue, 5), b.b2FeeBridge.zeroRevenue.margin);
  assert.ok(near(margin(200, 150)!, 25));
});

test("dedicated capacity is costed once", () => {
  const d = b.b2FeeBridge.dedicated;
  const notIn = costProvider(toTermsFromInvestor(syntheticV5Catalogue))(ctx(0));
  assert.ok(near(notIn.dedicated * 12, d.costAddedWhenNotInPersonnel));
  const inPersonnel = costProvider(toTermsFromInvestor({ ...syntheticV5Catalogue, dedicatedInCost: 1 }))(ctx(0));
  assert.equal(inPersonnel.dedicated, 0);
  assert.ok(near(notIn.total - inPersonnel.total, d.costAddedWhenNotInPersonnel / 12));
});

test("the cost change is explicit and steps on each anniversary", () => {
  const p = costProvider(toTermsFromInvestor({ ...syntheticV5, costDecline: 10 }));
  assert.ok(near(p(ctx(11)).total, p(ctx(0)).total));
  assert.ok(near(p(ctx(12)).total, p(ctx(0)).total * 0.9));
  const flat = costProvider(toTermsFromInvestor({ ...syntheticV5, costDecline: 0 }));
  assert.ok(near(flat(ctx(59)).total, flat(ctx(0)).total));
  const rising = costProvider(toTermsFromInvestor({ ...syntheticV5, costDecline: -5 }));
  assert.ok(near(rising(ctx(12)).total, rising(ctx(0)).total * 1.05));
});

test("ramp: activation lines follow max(activation, delivery floor); fixed lines are incurred in full", () => {
  const t = toTermsFromInvestor({ ...syntheticV5, deliveryFloor: 70 });
  const p = costProvider(t);
  assert.ok(near(p(ctx(0, 0.25)).total, p(ctx(0, 1)).total * 0.7));
  assert.ok(near(p(ctx(0, 0.9)).total, p(ctx(0, 1)).total * 0.9));
  const fixed: CommercialTerms = { ...t, costLines: [{ id: "f", label: "Fixed", classification: "other", driver: "fixed", annual: 120, annualChange: 0 }] };
  assert.ok(near(costProvider(fixed)(ctx(0, 0.25)).total, 10));
});

test("the resource floor is an absolute amount; assurance cost is added once per live cohort", () => {
  const f = b.b4Assurance.floor;
  const base = toTermsFromInvestor(single(f.planned * 12));
  const floored: CommercialTerms = { ...base, floors: { ...base.floors, resourceFloor: f.required * 12, deliveryFloor: 0 } };
  assert.ok(near(costProvider(floored)(ctx(0)).total, f.result));
  const below: CommercialTerms = { ...floored, floors: { ...floored.floors, resourceFloor: (f.planned - 1) * 12 } };
  assert.ok(near(costProvider(below)(ctx(0)).total, f.planned));
  const assured: CommercialTerms = { ...floored, floors: { ...floored.floors, assuranceCost: f.fallback * 12 } };
  assert.ok(near(costProvider(assured)(ctx(0)).total, f.withFallbackNotIncluded));
  assert.ok(near(costProvider(assured)(ctx(0, 0.5)).total, f.result * 0.5 + f.fallback), "assurance is not scaled by the ramp");
  assert.ok(near(plannedAnnual(floored, 0).total, f.required * 12));
});

test("readiness proxy: the cost change counts from the later of readiness and retirement", () => {
  const t = toTermsFromInvestor({ ...syntheticV5, costDecline: 10, readinessLag: 6, retirementLag: 9 });
  assert.equal(costYear(t, 20), 0);
  assert.equal(costYear(t, 21), 1);
  const p = costProvider(t);
  assert.ok(near(p(ctx(20)).total, p(ctx(0)).total));
  assert.ok(near(p(ctx(21)).total, p(ctx(0)).total * 0.9));
  const later = toTermsFromInvestor({ ...syntheticV5, costDecline: 10, readinessLag: 12, retirementLag: 9 });
  let early = 0;
  let late = 0;
  for (let m = 0; m < 60; m++) {
    early += p(ctx(m)).total;
    late += costProvider(later)(ctx(m)).total;
  }
  assert.ok(late > early, "delayed readiness raises cost");
});

test("validation refuses bad cost terms", () => {
  const t = toTermsFromInvestor(syntheticV5);
  const bad = (patch: Partial<CommercialTerms>, msg: RegExp) => assert.throws(() => validateCostTerms({ ...t, ...patch }), msg);
  bad({ costLines: [...t.costLines, { ...t.costLines[0] }] }, /Duplicate cost ID/);
  bad({ costLines: [{ ...t.costLines[0], annual: -1 }] }, /annual cost/);
  bad({ costLines: [{ ...t.costLines[0], annualChange: -100 }] }, /above -100/);
  bad({ costLines: [{ ...t.costLines[0], classification: "x" as never }] }, /classification/);
  bad({ floors: { ...t.floors, deliveryFloor: 101 } }, /Delivery floor/);
  bad({ floors: { ...t.floors, readinessLag: 1.5 } }, /lags/);
});

test("legacy configuration reproduces the v4 kernel's delivery exactly", () => {
  for (const a of [v4, { ...v4, activationRamp: 4, deliveryFloor: 75, costDecline: 9, launchDelay: 3 }]) {
    const list = cohorts(a);
    for (const row of cohortMonths(a)) {
      let delivery = 0;
      for (const c of list) {
        if (c.launchMonth > row.month) continue;
        const monthsLive = row.month - c.launchMonth;
        const activation = Math.min(1, (monthsLive + 1) / c.terms.activationRamp);
        delivery += legacyCostProvider(c.terms, a.deliveryFloor)({ month: row.month, launchMonth: c.launchMonth, monthsLive, contractYear: Math.floor(monthsLive / 12), activation }).total;
      }
      assert.equal(delivery, row.delivery, `month ${row.month}: delivery`);
    }
  }
});
