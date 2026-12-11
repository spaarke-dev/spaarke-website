import { test } from "node:test";
import assert from "node:assert/strict";
import { cohortMonths, cohorts, network } from "../investor";
import { fixture as v4 } from "../test-fixture";
import { billingSchedule, invoices } from "./billing";
import { costProvider, legacyCostProvider } from "./costs";
import { feeProvider, legacyFeeProvider } from "./fees";
import { behaviorFixtures as b, syntheticV5Catalogue } from "./fixtures";
import { providerKernel, type ProviderCohort } from "./kernel";
import { toTermsFromInvestor } from "./terms";
import type { BillingTerm, CommercialTerms } from "./types";

const near = (x: number, y: number, tol = 1e-9) => Math.abs(x - y) <= tol;

/** One cohort whose single base component earns `annual` a year on the given term. */
function oneContract(annual: number, billing: BillingTerm, launchMonth: number, stopMonth: number | null, collectionLag: number, advanceMonths = 1) {
  const base = toTermsFromInvestor(syntheticV5Catalogue);
  const terms: CommercialTerms = { ...base, basis: "catalogue", components: [{ id: "fee", kind: "base", annual, billing, advanceMonths }] };
  const list: ProviderCohort[] = [{ cohort: 1, launchMonth, stopMonth, activationRamp: 1, collectionLag, fee: feeProvider(terms), cost: costProvider(terms) }];
  const rows = providerKernel(list, { detail: true });
  return { rows, bill: billingSchedule(rows, () => ({ components: terms.components, collectionLag })) };
}

test("advance billing creates a liability that unwinds as revenue is earned (fixture B6)", () => {
  const f = b.b6Billing.advance;
  const { rows, bill } = oneContract(f.monthlyEarned * 12, "advance", f.firstEarnMonth, f.firstEarnMonth + f.months - 1, 0, f.months);
  for (const e of f.expected) {
    const m = bill.months[e.month - 1];
    assert.ok(near(rows[e.month - 1].revenue, e.revenue), `month ${e.month}: revenue`);
    assert.ok(near(m.collected, e.cashIn), `month ${e.month}: cash`);
    assert.ok(near(m.contractLiabilities, e.liability), `month ${e.month}: liability`);
  }
  assert.ok(near(bill.months[f.billMonth - 1].billed, f.billed));
});

test("arrears billing creates receivables collected after the lag (fixture B6)", () => {
  const f = b.b6Billing.arrears;
  const { rows, bill } = oneContract(f.earned * 12, "arrears", f.month, f.month, f.collectMonth - f.month);
  for (const e of f.expected) {
    const m = bill.months[e.month - 1];
    assert.ok(near(rows[e.month - 1].revenue, e.revenue));
    assert.ok(near(m.receivables, e.receivables));
    assert.ok(near(m.collected, e.collected));
  }
});

test("earned revenue never depends on billing terms", () => {
  const revenue = (["sameMonth", "advance", "arrears"] as const).map((t) => oneContract(1200, t, 3, null, 1, 3).rows.map((r) => r.revenue));
  assert.deepEqual(revenue[1], revenue[0]);
  assert.deepEqual(revenue[2], revenue[0]);
  const { rows, bill } = oneContract(1200, "advance", 3, null, 1, 3);
  bill.months.forEach((m, i) => assert.ok(near(m.earned, rows[i].revenue)));
});

test("quarterly advance invoices each block the month before it starts", () => {
  const billed = invoices([0, 0, 10, 10, 10, 10, 10, 10, 10, 0], "advance", 3);
  assert.deepEqual(billed, [0, 30, 0, 0, 30, 0, 0, 10, 0, 0]);
  assert.deepEqual(invoices([5, 5, 5], "advance", 2), [10, 5, 0]);
  assert.throws(() => invoices([1], "advance", 13), /Advance months/);
});

test("cash, receivables and contract balances reconcile every month", () => {
  const a = { ...syntheticV5Catalogue, baseBilling: 1, advanceMonths: 3, optionBilling: 2, activationRamp: 4, collectionLag: 2, credits: 60 };
  const terms = toTermsFromInvestor(a);
  const fee = feeProvider(terms);
  const cost = costProvider(terms);
  const list: ProviderCohort[] = [1, 4, 4, 9, 20].map((launchMonth, i) => ({
    cohort: i + 1,
    launchMonth,
    stopMonth: i === 3 ? 30 : null,
    activationRamp: a.activationRamp,
    collectionLag: a.collectionLag,
    fee,
    cost,
  }));
  const rows = providerKernel(list, { detail: true });
  const bill = billingSchedule(rows, () => ({ components: terms.components, collectionLag: a.collectionLag }));
  let cumE = 0;
  let cumB = 0;
  let cumC = 0;
  bill.months.forEach((m, i) => {
    cumE += rows[i].revenue;
    cumB += m.billed;
    cumC += m.collected;
    assert.ok(near(m.receivables, cumB - cumC, 1e-6), `month ${m.month}: receivables`);
    assert.ok(near(cumB - cumE, m.contractLiabilities - m.contractAssets, 1e-6), `month ${m.month}: contract balances`);
    assert.ok(m.contractLiabilities >= 0 && m.contractAssets >= 0);
  });
  assert.ok(bill.months.some((m) => m.contractLiabilities > 1), "advance billing shows a liability");
});

test("cohorts are not netted against each other", () => {
  const base = toTermsFromInvestor(syntheticV5Catalogue);
  const adv: CommercialTerms = { ...base, components: [{ id: "fee", kind: "base", annual: 120, billing: "advance", advanceMonths: 12 }] };
  const arr: CommercialTerms = { ...base, components: [{ id: "fee", kind: "base", annual: 120, billing: "arrears" }] };
  const rows = providerKernel(
    [
      { cohort: 1, launchMonth: 2, stopMonth: null, activationRamp: 1, collectionLag: 0, fee: feeProvider(adv), cost: costProvider(adv) },
      { cohort: 2, launchMonth: 2, stopMonth: null, activationRamp: 1, collectionLag: 3, fee: feeProvider(arr), cost: costProvider(arr) },
    ],
    { detail: true },
  );
  const bill = billingSchedule(rows, (c) => ({ components: (c === 1 ? adv : arr).components, collectionLag: c === 1 ? 0 : 3 }));
  const m3 = bill.months[2];
  assert.ok(near(m3.contractLiabilities, bill.byCohort.get(1)![2].contractLiabilities));
  assert.ok(near(m3.receivables, bill.byCohort.get(2)![2].receivables + bill.byCohort.get(1)![2].receivables));
});

test("legacy cohorts bill in the month earned and collect at each cohort's lag, as v4", () => {
  for (const collectionLag of [0, 1, 3]) {
    const a = { ...v4, collectionLag, activationRamp: 3 };
    const list = cohorts(a);
    const rows = providerKernel(
      list.map((c) => ({
        cohort: c.cohort,
        launchMonth: c.launchMonth,
        stopMonth: c.terms.stopMonth,
        activationRamp: c.terms.activationRamp,
        collectionLag: c.terms.collectionLag,
        fee: legacyFeeProvider(c.terms),
        cost: legacyCostProvider(c.terms, a.deliveryFloor),
      })),
      { detail: true },
    );
    const bill = billingSchedule(rows, () => ({ components: [], collectionLag }));
    const k = cohortMonths(a);
    const n = network(a);
    bill.months.forEach((m, i) => {
      assert.ok(near(m.collected, k[i].collected, 1e-9), `lag ${collectionLag}, month ${i + 1}: collected`);
      assert.ok(near(m.collected, n.rows[i].receipts, 1e-9), `lag ${collectionLag}, month ${i + 1}: v4 receipts`);
      assert.ok(near(m.receivables, n.rows[i].ar, 1e-6), `lag ${collectionLag}, month ${i + 1}: v4 receivables`);
      assert.equal(m.contractLiabilities, 0);
    });
  }
});
