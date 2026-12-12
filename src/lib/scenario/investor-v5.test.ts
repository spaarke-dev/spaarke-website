import { test } from "node:test";
import assert from "node:assert/strict";
import * as v4 from "./investor";
import { fixture } from "./test-fixture";
import { convertedFromV4Fixture, syntheticV5, syntheticV5Catalogue } from "./commercial/fixtures";
import {
  calculate,
  firstSustainedPositive,
  HORIZON_NOTE,
  maturity,
  member,
  migrate,
  network,
  previewInvestorV5Patch,
  sensitivities,
  sensitivityCases,
  sensitivityRows,
  validate,
  type InvestorV5Inputs,
  type SensitivityCase,
} from "./investor-v5";

const near = (x: number, y: number, tol = 1e-6) => Math.abs(x - y) <= tol;

function rng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function v4Scenario(r: () => number): v4.InvestorInputs {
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
    capacityMode: int(0, 1),
    baseCapacity: int(1, 10),
    capacityIncrement: int(1, 10),
    capacityCost: num(0, 1500),
    discount: num(0, 50),
    feeDecline: num(0, 20),
    costDecline: num(0, 20),
    initialMargin: num(0, 100 - fixture.directLaborShare - fixture.techShare),
    direct1: num(500, 3000),
    direct2: num(500, 4000),
    indirectShare: num(0, 60),
    centralGrowth: num(0, 40),
    launchExpense: num(0, 500),
    otherWorkingCapital: num(0, 200),
    reserve: num(0, 50),
    openingCash: num(0, 5000),
  };
}

/** v5 inputs in legacy configuration for a v4 scenario (FR-70): the decline as a negative explicit escalation. */
function legacyV5(a: v4.InvestorInputs): InvestorV5Inputs {
  const F = v4.annualFee(a);
  const keep = Object.fromEntries(Object.keys(convertedFromV4Fixture).filter((k) => k in a).map((k) => [k, a[k as v4.InvestorKey]]));
  return {
    ...convertedFromV4Fixture,
    ...keep,
    comparableBaseline: a.transferable,
    pricingBasis: 0,
    priceAdjustment: -a.discount,
    feeEscalation: -a.feeDecline,
    costPersonnel: F * (1 - a.initialMargin / 100),
    costTechnology: 0,
    costOther: 0,
    baseBilling: 0,
    fundingMode: 1,
  };
}

test("validation: v5 synthetic scenarios pass; bad inputs are refused", () => {
  for (const s of [convertedFromV4Fixture, syntheticV5, syntheticV5Catalogue]) validate(s);
  const bad = (patch: Partial<InvestorV5Inputs>, msg: RegExp) => assert.throws(() => validate({ ...syntheticV5, ...patch }), msg);
  bad({ priceAdjustment: -100 }, /above -100/);
  bad({ fundingMode: 2 }, /fundingMode must be 0 or 1/);
  bad({ baseBilling: 3 }, /baseBilling must be 0, 1 or 2/);
  bad({ advanceMonths: 13 }, /Advance months/);
  bad({ seedMonth: 61 }, /seed month/);
  bad({ costPersonnel: -1 }, /Invalid input: costPersonnel/);
  bad({ comparableBaseline: 0 }, /Positive denominators/);
  bad({ partnerProfit: syntheticV5.firmRevenue }, /exceeds firm revenue/);
  bad({ readinessLag: 1.5 }, /whole number/);
  bad({ seedAmount: Number.NaN }, /Invalid input: seedAmount/);
});

test("legacy configuration reproduces v4's network and funding within 1e-6 K over 1,000 scenarios (FR-70)", () => {
  const r = rng(20261211);
  for (let i = 0; i < 1000; i++) {
    const a = v4Scenario(r);
    v4.validate(a);
    const old = v4.network(a);
    const n = network(legacyV5(a));
    n.rows.forEach((m, j) => {
      const o = old.rows[j];
      const at = `scenario ${i}, month ${m.month}`;
      assert.ok(near(m.revenue, o.revenue), `${at}: revenue`);
      assert.ok(near(m.delivery, o.delivery), `${at}: delivery`);
      assert.ok(near(m.central, o.central), `${at}: central`);
      assert.ok(near(m.ebitda, o.operating), `${at}: EBITDA`);
      assert.ok(near(m.collected, o.receipts), `${at}: receipts`);
      assert.ok(near(m.receivables, o.ar), `${at}: receivables`);
      assert.ok(near(m.otherWC, o.otherWC), `${at}: other working capital`);
      assert.ok(near(m.operatingCashFlow, o.cashFlow), `${at}: cash flow`);
      assert.ok(near(m.cumulative, o.cumulative), `${at}: cumulative`);
      assert.equal(m.live, o.live);
    });
    assert.ok(near(n.funding.autoRaise24, old.raise), `scenario ${i}: raise`);
    assert.ok(near(n.funding.autoRaise60, old.raise60), `scenario ${i}: 60-month raise`);
    assert.ok(near(n.funding.cash24, old.cash24), `scenario ${i}: cash at 24`);
    assert.ok(near(n.funding.peak24, old.peak), `scenario ${i}: peak`);
    assert.equal(n.funding.troughMonth, old.troughMonth);
    n.annual.forEach((y, j) => assert.ok(near(y.cashEnd, old.annual[j].cashEnd), `scenario ${i}, year ${j + 1}: cash`));
  }
});

test("legacy configuration reproduces v4's sensitivities with v4's cases (FR-70)", () => {
  const r = rng(7);
  for (let i = 0; i < 60; i++) {
    const a = v4Scenario(r);
    const x = legacyV5(a);
    const cases: SensitivityCase[] = v4.sensitivityCases(a).map(([label, p]) => {
      const patch: Partial<InvestorV5Inputs> = {};
      for (const [k, v] of Object.entries(p)) {
        // v4 derives cost from the fee, so its discount case moves cost too; the legacy mapping follows it.
        if (k === "discount") {
          patch.priceAdjustment = -(v as number);
          patch.costPersonnel = v4.annualFee({ ...a, discount: v as number }) * (1 - a.initialMargin / 100);
        }
        else if (k === "costDecline") patch.costDecline = v as number;
        else (patch as Record<string, number>)[k] = v as number;
      }
      return [label, patch];
    });
    const old = v4.sensitivities(a);
    sensitivityRows(x, cases).forEach((row, j) => {
      assert.ok(near(row.autoRaise24, old[j].raise), `scenario ${i}, ${row.label}: raise`);
      assert.ok(near(row.autoRaiseDelta, old[j].delta), `scenario ${i}, ${row.label}: delta`);
    });
  }
});

test("fixed seed: cash is opening plus the seed plus cumulative flow; measures follow from it", () => {
  const a = syntheticV5;
  const n = network(a);
  assert.equal(n.funding.mode, "fixedSeed");
  n.rows.forEach((r) => {
    const seed = r.month >= a.seedMonth ? a.seedAmount : 0;
    assert.ok(near(r.cash, a.openingCash + seed + r.cumulative));
    assert.equal(r.financing, r.month === a.seedMonth ? a.seedAmount : 0);
  });
  const min = Math.min(...n.rows.map((r) => r.cash));
  assert.ok(near(n.funding.troughCash, min));
  assert.equal(n.funding.gapToZero, Math.max(0, -min));
  assert.ok(near(n.funding.gapToMinimum, Math.max(0, a.minimumLiquidity - min)));
  assert.equal(n.funding.minimumBreaches, n.rows.filter((r) => r.cash < a.minimumLiquidity).length);
  assert.equal(n.funding.firstBreachMonth, n.rows.find((r) => r.cash < 0)?.month ?? null);
  assert.equal(n.funding.horizonNote, HORIZON_NOTE);
});

test("both funding modes compute; the mode changes cash only", () => {
  const fixed = network(syntheticV5);
  const auto = network({ ...syntheticV5, fundingMode: 1 });
  assert.equal(auto.funding.mode, "autoSized");
  fixed.rows.forEach((r, i) => {
    assert.equal(r.operatingCashFlow, auto.rows[i].operatingCashFlow);
    assert.equal(r.ebitda, auto.rows[i].ebitda);
  });
  assert.equal(auto.rows[0].financing, auto.funding.autoRaise24);
  assert.ok(near(fixed.funding.autoRaise24, auto.funding.autoRaise24), "the auto-sized figure is reported in both modes");
  assert.ok(near(auto.funding.cash24, syntheticV5.openingCash + auto.funding.autoRaise24 + auto.rows[23].cumulative));
});

test("sensitivities share the fixed seed and name the change", () => {
  const a = syntheticV5;
  const rows = sensitivities(a);
  assert.equal(rows.length, sensitivityCases(a).length);
  sensitivityCases(a).forEach(([label, patch], i) => {
    const case_ = network({ ...a, ...patch });
    assert.equal(rows[i].label, label);
    assert.ok(near(rows[i].troughCash, Math.min(...case_.rows.map((r) => r.cash))));
    for (const r of case_.rows) assert.ok(near(r.cash - r.cumulative, a.openingCash + (r.month >= a.seedMonth ? a.seedAmount : 0)), "the same seed");
  });
  assert.ok(rows[1].troughCash < network(a).funding.troughCash, "higher cost lowers the trough");
  for (const [label] of sensitivityCases(a)) assert.doesNotMatch(label, /\d{4}/, "labels carry no set figures");
});

test("no automatic fee decline: contracted fees stay flat without escalation", () => {
  const n = network({ ...syntheticV5, launches2: 0, launches3: 0, launches4: 0, launches5: 0 });
  const fullScope = n.rows.filter((r) => r.fullScope === r.live && r.live > 0);
  for (const r of fullScope) assert.ok(near(r.contractedFees, fullScope[0].contractedFees));
  const years = maturity(syntheticV5);
  for (const y of years) assert.ok(near(y.revenue, years[0].revenue));
});

test("price alone never changes cost; margin is derived", () => {
  const lo = maturity({ ...syntheticV5, priceAdjustment: -10 });
  const hi = maturity({ ...syntheticV5, priceAdjustment: 10 });
  lo.forEach((y, i) => {
    assert.ok(near(y.cost, hi[i].cost));
    assert.ok(hi[i].margin! > y.margin!);
    assert.ok(near(y.margin!, ((y.revenue - y.cost) / y.revenue) * 100));
  });
  const nlo = network({ ...syntheticV5, priceAdjustment: -10 });
  const nhi = network({ ...syntheticV5, priceAdjustment: 10 });
  nlo.rows.forEach((r, i) => assert.equal(r.delivery, nhi.rows[i].delivery));
});

test("VCP and the Capability Dividend are analysis, never revenue", () => {
  const a = syntheticV5;
  const more = { ...a, avoidedInvestment: a.avoidedInvestment + 500 };
  assert.deepEqual(
    network(more).rows.map((r) => r.revenue),
    network(a).rows.map((r) => r.revenue),
  );
  const m = member(a);
  m.forEach((y) => {
    assert.ok(near(y.vcp, y.fee - y.baseline));
    assert.equal(y.capabilityDividend, a.avoidedInvestment);
    assert.ok(near(y.profitAfter, a.firmRevenue - y.retained - y.fee));
  });
  const out = calculate(a);
  assert.ok(near(out.bridge.vcp, out.bridge.total - out.bridge.comparableBaseline));
  assert.ok(out.costNote.length > 0);
});

test("EBITDA, EBITA, operating and free cash flow are separate fields that reconcile", () => {
  const n = network({ ...syntheticV5Catalogue, baseBilling: 1, advanceMonths: 3, otherWorkingCapital: 40 });
  for (const r of n.rows) {
    assert.ok(near(r.ebitda, r.revenue - r.delivery - r.central - r.launchExpense));
    assert.equal(r.ebita, r.ebitda);
    assert.equal(r.freeCashFlow, r.operatingCashFlow);
  }
  assert.ok(n.rows.some((r) => r.contractLiabilities > 0), "advance billing shows a liability");
  assert.ok(n.rows.some((r) => !near(r.operatingCashFlow, r.ebitda)), "cash and earnings differ under billing and working capital");
});

test("the first sustained positive month never looks beyond month 60", () => {
  assert.equal(firstSustainedPositive([-1, 2, -3, 4, 5]), 4);
  assert.equal(firstSustainedPositive([1, 1]), 1);
  assert.equal(firstSustainedPositive([1, -1]), null);
});

test("migrate merges v5 over the baseline and refuses v4 without conversion", () => {
  const m = migrate("investor-v5", { priceAdjustment: 3, unknown: 9, seedAmount: "x" }, syntheticV5);
  assert.equal(m.priceAdjustment, 3);
  assert.equal(m.seedAmount, syntheticV5.seedAmount);
  assert.throws(() => migrate("investor-v4", {}, syntheticV5), /converts to investor-v5 explicitly/);
  assert.throws(() => migrate("other", {}, syntheticV5), /Unknown investor engine version/);
  assert.equal(previewInvestorV5Patch(syntheticV5, { seedAmount: 100 }).seedAmount, 100);
  assert.throws(() => previewInvestorV5Patch(syntheticV5, { discount: 5 }), /Unknown or invalid assumption: discount/);
});

test("calculate returns every view under the v4 names, plus the bridge and the cost note", () => {
  const out = calculate(syntheticV5Catalogue);
  for (const k of ["member", "workflow", "maturity", "portfolio", "scale", "central", "network", "acquisition", "capacity", "sensitivities"]) {
    assert.ok(k in out, k);
  }
  assert.equal(out.engineVersion, "investor-v5");
  assert.equal(out.schema, "commercial-v2");
  assert.equal(out.bridge.basis, "catalogue");
  assert.equal(out.network.rows.length, 60);
  assert.equal(out.network.annual.length, 5);
});

test("delayed readiness raises delivery cost against an otherwise identical case (task 092)", () => {
  const a = { ...syntheticV5, costDecline: 6, readinessLag: 0, retirementLag: 0 };
  const label = "Readiness delayed 6 months";
  const patch = sensitivityCases(a).find(([l]) => l === label)?.[1];
  assert.ok(patch, "the case is in the list");
  const cost = (x: typeof a) => network(x).rows.reduce((t, r) => t + r.delivery, 0);
  assert.ok(cost({ ...a, ...patch }) > cost(a), "more delivery cost when readiness comes later");
  assert.ok(sensitivities(a).some((r) => r.label === label));
});
