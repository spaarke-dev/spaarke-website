/**
 * Investor metrics, Phase B gaps (engine 05.13, additive): member counts and
 * exits, acquisition and activation cost, each size's firm by contract year,
 * the recurring margin view, cash thresholds, break-even and deployment.
 * Synthetic figures only: none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0505_KEYS } from "./commercial/types";
import { calculate, network } from "./investor-v5";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Synthetic levers and signings by size (not Spaarke's figures). */
const LEVERS: Partial<InvestorV5Numbers> = { leverMode: 1, operatingSavings: 15, capabilityPremium: 5, capabilityCostShare: 40, transformationReduction: 30, transformationMonths: 10, ongoingEfficiency: 6, deliveryFloor: 60 };
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...LEVERS,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  acquisitionSpend: 300,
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
const CASES: InvestorV5Inputs[] = [PLAN, { ...PLAN, exitAfterMonths: 30 }, { ...PLAN, contractTerm: 12, renewalRate: 50 }, syntheticV5];

test("R06: counts reconcile to the network: live, fully active, went live, exits by reason", () => {
  for (const a of CASES) {
    const m = calculate(a).metrics;
    const net = network(a);
    m.years.forEach((y, i) => {
      const n = net.annual[i];
      assert.equal(y.liveFirms, n.live);
      assert.equal(y.fullyActiveFirms, n.fullScope);
      assert.equal(y.wentLive, n.launches);
      assert.equal(y.exited + y.notRenewed, n.exits);
      assert.equal(y.signedFirms, y.onboardingFirms + y.liveFirms);
    });
  }
  const lapsing = calculate({ ...PLAN, contractTerm: 12, renewalRate: 0 }).metrics.years;
  assert.ok(lapsing.some((y) => y.notRenewed > 0));
  assert.equal(sum(lapsing.map((y) => y.exited)), 0);
});

test("U02: acquisition spend per firm signed and launch cost per firm going live", () => {
  const m = calculate(PLAN).metrics;
  const net = network(PLAN);
  m.years.forEach((y, i) => {
    assert.equal(y.acquisitionSpend, 300);
    if (y.signed) close(y.acquisitionPerSigned!, 300 / y.signed);
    else assert.equal(y.acquisitionPerSigned, null);
    close(y.launchCost, net.annual[i].launchExpense);
    if (y.wentLive) close(y.launchCostPerLive!, y.launchCost / y.wentLive);
  });
});

test("U03: each size's firm by contract year sums to its five-year revenue and delivery cost within the horizon", () => {
  const m = calculate(PLAN).metrics;
  for (const s of Object.values(m.bySize)) {
    const live = s.byContractYear.filter((c) => c.revenue !== null);
    assert.ok(live.length >= 4);
    close(sum(live.map((c) => c.revenue!)), s.fiveYear.revenue, 1e-6);
    close(sum(live.map((c) => c.delivery!)), s.fiveYear.delivery, 1e-6);
    for (const c of live) close(c.gross!, c.revenue! - c.delivery!);
    assert.ok(live.every((c) => c.months > 0 && c.months <= 12));
    assert.equal(sum(s.byContractYear.map((c) => c.months)), 60 - s.goLiveMonth + 1);
    assert.equal(s.byContractYear[0].contractedFee, s.contractedFee);
    // The ramp and the transformation: contract year 1 earns the least margin.
    assert.ok(s.byContractYear[0].margin! < s.byContractYear[2].margin!);
  }
});

test("F02 and F04: gross margin, the margin after launch cost, and cumulative free cash flow", () => {
  const m = calculate(PLAN).metrics;
  const net = network(PLAN);
  let cum = 0;
  m.years.forEach((y, i) => {
    const n = net.annual[i];
    close(y.delivery, n.delivery, 1e-6);
    if (n.revenue > 0) {
      close(y.grossMargin!, (n.gross / n.revenue) * 100, 1e-6);
      close(y.marginAfterLaunch!, ((n.gross - n.launchExpense) / n.revenue) * 100, 1e-6);
    }
    cum += n.freeCashFlow;
    close(y.cumulativeFreeCashFlow, cum, 1e-6);
  });
});

test("C02: cash thresholds agree with the funding summary", () => {
  for (const a of [PLAN, { ...PLAN, fundingMode: 0, seedAmount: 500, minimumLiquidity: 200 }]) {
    const out = calculate(a);
    const f = out.network.funding;
    const c = out.metrics.capital;
    assert.equal(c.firstBelowZeroMonth, f.firstBreachMonth);
    assert.equal(c.lowestCashMonth, f.troughMonth);
    close(c.lowestCash!, f.troughCash);
    const cash = out.network.rows.map((r) => r.cash);
    assert.equal(out.metrics.years.reduce((s, y) => s + y.monthsBelowMinimum!, 0), f.minimumBreaches);
    const below = cash.findIndex((x) => x < f.minimumLiquidity!);
    assert.equal(c.firstBelowMinimumMonth, below < 0 ? null : below + 1);
    assert.equal(out.metrics.years.reduce((s, y) => s + y.monthsBelowZero!, 0), cash.filter((x) => x < 0).length);
    out.metrics.years.forEach((y, i) => {
      close(y.cashEnd!, cash[12 * i + 11]);
      const ocf = out.network.annual[i].operatingCashFlow;
      if (ocf < 0) close(y.runwayMonths!, Math.max(0, cash[12 * i + 11]) / (-ocf / 12));
      else assert.equal(y.runwayMonths, null);
    });
  }
});

test("C06: EBITDA break-even months and the sustained cash flow month", () => {
  const out = calculate(PLAN);
  const c = out.metrics.capital;
  const ebitda = out.network.rows.map((r) => r.ebitda);
  assert.equal(c.sustainedCashFlowMonth, out.network.funding.firstSustainedPositiveMonth);
  if (c.sustainedEbitdaMonth !== null) {
    assert.ok(ebitda.slice(c.sustainedEbitdaMonth - 1).every((x) => x >= 0));
    if (c.sustainedEbitdaMonth > 1) assert.ok(ebitda[c.sustainedEbitdaMonth - 2] < 0);
    assert.ok(c.firstPositiveEbitdaMonth! <= c.sustainedEbitdaMonth);
  }
});

test("C07: the uses of cash to the deepest point add to the capital consumed", () => {
  for (const a of CASES) {
    const out = calculate(a);
    const d = out.metrics.capital.deployment;
    close(d.central + d.launch + d.workingCapital - d.contribution, d.capitalConsumed, 1e-6);
    close(d.capitalConsumed, out.metrics.years[4].capitalConsumed, 1e-9);
    close(d.funding, out.network.rows.reduce((s, r) => s + r.financing, 0), 1e-6);
    close(d.shortfall, Math.max(0, -Math.min(0, ...out.network.rows.map((r) => r.cash))), 1e-6);
  }
});
