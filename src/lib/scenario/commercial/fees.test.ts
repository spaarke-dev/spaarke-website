import { test } from "node:test";
import assert from "node:assert/strict";
import { annualFee, cohortMonths, cohorts } from "../investor";
import { fixture as v4 } from "../test-fixture";
import { feeBridge, feeProvider, legacyFeeProvider, overageMonthly, validateFeeTerms, vcp } from "./fees";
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

test("catalogue fee bridge: components, total and VCP (fixture B2)", () => {
  const f = b.b2FeeBridge;
  const bridge = feeBridge(toTermsFromInvestor(syntheticV5Catalogue));
  assert.equal(bridge.basis, "catalogue");
  assert.ok(near(bridge.base, f.quote.base));
  assert.ok(near(bridge.options, f.quote.option));
  assert.ok(near(bridge.overage, f.quote.overageAnnual));
  assert.ok(near(bridge.dedicated, f.quote.dedicated));
  assert.ok(near(bridge.total, f.quote.total));
  assert.ok(near(bridge.vcp, f.vcp));
  assert.ok(near(bridge.vcpPercent!, f.vcpPercent, 1e-9));
});

test("relative basis: price cases scale the fee and leave cost lines untouched", () => {
  const f = b.b2FeeBridge;
  const costs = f.priceCases.map((p) => {
    const t = toTermsFromInvestor({ ...syntheticV5, comparableBaseline: f.comparable, priceAdjustment: p.adjustment });
    assert.ok(near(feeBridge(t).total, p.fee));
    assert.ok(near(feeBridge(t).vcpPercent!, p.adjustment));
    return JSON.stringify(t.costLines);
  });
  assert.equal(new Set(costs).size, 1, "changing price alone never changes cost");
});

test("overage: none at or below included capacity; rate per unit above it", () => {
  const o = b.b2FeeBridge.overage;
  assert.ok(near(overageMonthly({ includedUnits: o.included, expectedUnits: o.acceptedUnique, unitRate: o.rate }), o.monthlyDollars / 1000));
  for (const u of o.noOverageAt) assert.equal(overageMonthly({ includedUnits: o.included, expectedUnits: u, unitRate: o.rate }), 0);
});

test("overage follows activated demand above activated capacity", () => {
  const t = toTermsFromInvestor(syntheticV5Catalogue);
  const p = feeProvider(t);
  const full = p(ctx(5, 1)).overage;
  assert.ok(near(p(ctx(1, 0.5)).overage, full * 0.5));
});

test("no automatic decline: a v5 fee is flat over 60 months without escalation", () => {
  const p = feeProvider(toTermsFromInvestor(syntheticV5));
  const first = p(ctx(0)).total;
  for (let m = 0; m < 60; m++) assert.ok(near(p(ctx(m)).total, first), `month ${m + 1}`);
});

test("explicit escalation changes the committed fee only on the anniversary", () => {
  const p = feeProvider(toTermsFromInvestor({ ...syntheticV5Catalogue, feeEscalation: 5 }));
  const y1 = p(ctx(11));
  const y2 = p(ctx(12));
  assert.ok(near(y2.base, y1.base * 1.05));
  assert.ok(near(y2.dedicated, y1.dedicated * 1.05));
  assert.ok(near(y2.overage, y1.overage), "variable fees do not escalate");
  assert.ok(near(p(ctx(0)).base, y1.base));
});

test("credits reduce the fee; earned revenue follows activation", () => {
  const t = toTermsFromInvestor({ ...syntheticV5Catalogue, credits: 120, reimbursables: 60 });
  const m = feeProvider(t)(ctx(3, 1));
  assert.ok(near(m.credits, 10));
  assert.ok(near(m.reimbursables, 5));
  assert.ok(near(m.total, m.base + m.options + m.overage + m.dedicated + m.reimbursables - m.credits));
  const half = feeProvider(t)(ctx(3, 0.5));
  assert.ok(near(half.total, m.total / 2));
  assert.ok(near(feeBridge(t).total, b.b2FeeBridge.quote.total + 60 - 120));
});

test("contracted annual counts committed fees less credits, not expected variable fees", () => {
  const t = toTermsFromInvestor({ ...syntheticV5Catalogue, credits: 120, reimbursables: 60 });
  const q = b.b2FeeBridge.quote;
  assert.ok(near(feeProvider(t)(ctx(0)).contractedAnnual, q.base + q.option + q.dedicated - 120));
});

test("a component starts after its offset", () => {
  const t: CommercialTerms = {
    ...toTermsFromInvestor(syntheticV5Catalogue),
    components: [
      { id: "base", kind: "base", annual: 1200, billing: "sameMonth" },
      { id: "later", kind: "option", annual: 240, billing: "sameMonth", startOffset: 6 },
    ],
  };
  const p = feeProvider(t);
  assert.ok(near(p(ctx(5)).options, 0));
  assert.ok(near(p(ctx(6)).options, 20));
});

test("VCP percentage is undefined at a zero baseline", () => {
  assert.equal(vcp(100, 0).vcpPercent, null);
  assert.equal(feeBridge({ ...toTermsFromInvestor(syntheticV5Catalogue), comparableBaseline: 0 }).vcpPercent, null);
});

test("validation refuses bad terms", () => {
  const t = toTermsFromInvestor(syntheticV5Catalogue);
  const bad = (patch: Partial<CommercialTerms>, msg: RegExp) => assert.throws(() => validateFeeTerms({ ...t, ...patch }), msg);
  bad({ components: [...t.components, { ...t.components[0] }] }, /Duplicate fee component ID/);
  bad({ components: [...t.components, { id: "base2", kind: "base", annual: 1, billing: "sameMonth" }] }, /one base/);
  bad({ components: [{ id: "d", kind: "dedicated", loadedCost: 100, billing: "sameMonth" }] }, /markup/);
  bad({ components: [{ id: "o", kind: "overage", includedUnits: 1, expectedUnits: 2, unitRate: 3, billing: "sameMonth" }] }, /arrears/);
  bad({ components: [{ id: "x", kind: "base", annual: -1, billing: "sameMonth" }] }, /annual amount/);
  bad({ priceAdjustment: -100 }, /Price adjustment/);
  bad({ basis: "relative" }, /single base/);
  bad({ components: [{ id: "a", kind: "base", annual: 1, billing: "advance", advanceMonths: 13 }] }, /Advance months/);
});

test("legacy configuration reproduces the v4 kernel's revenue exactly", () => {
  for (const a of [v4, { ...v4, activationRamp: 4, feeDecline: 5, launchDelay: 2 }]) {
    const list = cohorts(a);
    const months = cohortMonths(a);
    assert.equal(list[0].terms.fee, annualFee(a));
    for (const row of months) {
      let revenue = 0;
      let contracted = 0;
      for (const c of list) {
        if (c.launchMonth > row.month) continue;
        const monthsLive = row.month - c.launchMonth;
        const activation = Math.min(1, (monthsLive + 1) / c.terms.activationRamp);
        const m = legacyFeeProvider(c.terms)({ month: row.month, launchMonth: c.launchMonth, monthsLive, contractYear: Math.floor(monthsLive / 12), activation });
        revenue += m.total;
        contracted += m.contractedAnnual;
      }
      assert.equal(revenue, row.revenue, `month ${row.month}: revenue`);
      assert.equal(contracted, row.contractedFees, `month ${row.month}: contracted fees`);
    }
  }
});
