import { test } from "node:test";
import assert from "node:assert/strict";
import { cohortMonths, cohorts, validate, type InvestorInputs } from "../investor";
import { fixture } from "../test-fixture";
import { costProvider } from "./costs";
import { feeProvider } from "./fees";
import { syntheticV5 } from "./fixtures";
import { providerKernel, type ProviderCohort } from "./kernel";
import { legacyEquivalentTerms, toTermsFromInvestor } from "./terms";

function rng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function scenario(r: () => number): InvestorInputs {
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const num = (lo: number, hi: number) => lo + r() * (hi - lo);
  return {
    ...fixture,
    launches1: int(0, 4),
    launches2: int(0, 8),
    launches3: int(0, 12),
    launches4: int(0, 16),
    launches5: int(0, 20),
    launchDelay: int(0, 12),
    activationRamp: int(1, 12),
    deliveryFloor: num(0, 100),
    collectionLag: int(0, 4),
    discount: num(0, 50),
    feeDecline: num(0, 20),
    costDecline: num(0, 20),
    initialMargin: num(0, 100 - fixture.directLaborShare - fixture.techShare),
  };
}

/** The v5 providers in legacy configuration, on v4's cohort schedule. */
function v5Legacy(a: InvestorInputs) {
  const terms = legacyEquivalentTerms(a);
  const fee = feeProvider(terms);
  const cost = costProvider(terms);
  return providerKernel(
    cohorts(a).map((c): ProviderCohort => ({
      cohort: c.cohort,
      launchMonth: c.launchMonth,
      stopMonth: c.terms.stopMonth,
      activationRamp: c.terms.activationRamp,
      collectionLag: c.terms.collectionLag,
      fee,
      cost,
    })),
  );
}

const within = (x: number, y: number, tol = 1e-6) => Math.abs(x - y) <= tol;

test("v5 providers in legacy configuration reproduce v4 over 5,000 scenarios (FR-70)", () => {
  const r = rng(20261211);
  let worst = 0;
  for (let i = 0; i < 5000; i++) {
    const a = scenario(r);
    validate(a);
    const v4 = cohortMonths(a);
    const v5 = v5Legacy(a);
    v4.forEach((m, j) => {
      const n = v5[j];
      for (const k of ["revenue", "delivery", "collected", "exitFees", "contractedFees"] as const) {
        worst = Math.max(worst, Math.abs(m[k] - n[k]));
        assert.ok(within(m[k], n[k]), `scenario ${i}, month ${m.month}: ${k}`);
      }
      assert.equal(n.live, m.live);
      assert.equal(n.fullScope, m.fullScope);
      assert.equal(n.launches, m.launches);
    });
  }
  assert.ok(worst <= 1e-6);
});

test("the kernel honors stop months and per-cohort providers and lags", () => {
  const t = toTermsFromInvestor(syntheticV5);
  const cheap = toTermsFromInvestor({ ...syntheticV5, priceAdjustment: -20 });
  const list: ProviderCohort[] = [
    { cohort: 1, launchMonth: 1, stopMonth: 12, activationRamp: 1, collectionLag: 0, fee: feeProvider(t), cost: costProvider(t) },
    { cohort: 2, launchMonth: 3, stopMonth: null, activationRamp: 4, collectionLag: 2, fee: feeProvider(cheap), cost: costProvider(cheap) },
  ];
  const rows = providerKernel(list, { detail: true });
  assert.equal(rows[11].live, 2);
  assert.equal(rows[12].live, 1, "cohort 1 stops after month 12");
  assert.equal(rows[0].detail?.length, 1);
  assert.equal(rows[2].detail?.[1].ctx.activation, 0.25);
  const c2 = rows.map((r) => r.detail?.find((d) => d.cohort === 2)?.fees.total ?? 0);
  // Cohort 2 collects two months after earning; cohort 1 the same month while live.
  assert.ok(Math.abs(rows[5].collected - (rows[5].detail!.find((d) => d.cohort === 1)!.fees.total + c2[3])) < 1e-12);
  for (const r of rows) {
    assert.ok(Math.abs(r.fees.total - r.revenue) < 1e-9);
    assert.ok(Math.abs(r.costs.total - r.delivery) < 1e-9);
  }
});

test("detail is omitted unless asked for", () => {
  const t = toTermsFromInvestor(syntheticV5);
  const rows = providerKernel([{ cohort: 1, launchMonth: 1, stopMonth: null, activationRamp: 1, collectionLag: 0, fee: feeProvider(t), cost: costProvider(t) }]);
  assert.equal(rows[0].detail, undefined);
});
