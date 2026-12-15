/**
 * Engine 05.09 and the model review corrections (2026-12-15). Synthetic
 * figures only: none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0505_KEYS, V5_0509_DEFAULTS, V5_0509_KEYS } from "./commercial/types";
import { costProvider } from "./commercial/costs";
import { toTermsFromInvestor } from "./commercial/terms";
import {
  acquisition,
  calculate,
  capacityStepsCost,
  combinedDownsidePatch,
  growthSignings,
  network,
  operatingBySize,
  portfolio,
  sensitivities,
  sensitivityCases,
  signedFirms,
  sizeInputs,
  steadySize,
  upgradeTo0509,
  validate,
  withGrowthSignings,
} from "./investor-v5";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic levers (not Spaarke's figures). */
const LEVERS: Partial<InvestorV5Numbers> = {
  leverMode: 1,
  operatingSavings: 15,
  capabilityPremium: 5,
  capabilityCostShare: 40,
  transformationReduction: 30,
  transformationMonths: 10,
  ongoingEfficiency: 6,
  deliveryFloor: 60,
  assuranceCost: 0,
};
const SMALL: Partial<InvestorV5Numbers> = {
  comparableBaseline: 1800,
  operatingSavings: 12,
  transformationReduction: 25,
  costPersonnel: 900,
};
const LARGE: Partial<InvestorV5Numbers> = {
  comparableBaseline: 4600,
  operatingSavings: 18,
  transformationReduction: 33,
  costPersonnel: 2400,
};

/** Signings by size on the levers (not Spaarke's figures): onboarding 3 / 5 / 8 months, ramps 2 / 3 / 6. */
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...LEVERS,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  firmSizes: { small: SMALL, large: LARGE },
  signSmall1: 2,
  signSmall2: 3,
  signSmall3: 4,
  signSmall4: 5,
  signSmall5: 6,
  signMedium1: 1,
  signMedium2: 2,
  signMedium3: 3,
  signMedium4: 4,
  signMedium5: 5,
  signLarge2: 1,
  signLarge3: 1,
  signLarge4: 2,
  signLarge5: 2,
  onboardSmall: 3,
  onboardMedium: 5,
  onboardLarge: 8,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 6,
  launchShareSmall: 5,
  launchShareMedium: 4,
  launchShareLarge: 3,
};

// ---------------------------------------------------------------------------
// The 05.09 schema
// ---------------------------------------------------------------------------

test("05.09 defaults: an older record gets each 05.09 key at 0, and the result is unchanged", () => {
  const stripped = Object.fromEntries(Object.entries(PLAN).filter(([k]) => !(V5_0509_KEYS as readonly string[]).includes(k)));
  assert.deepEqual(Object.fromEntries(V5_0509_KEYS.map((k) => [k, (upgradeTo0509(stripped) as Record<string, number>)[k]])), { ...V5_0509_DEFAULTS });
  for (const k of V5_0509_KEYS) assert.equal(syntheticV5[k], 0, `${k} at its default`);
  assert.deepEqual(calculate(stripped as unknown as InvestorV5Inputs), calculate(PLAN));
});

test("growth signings: Year 1 as entered, each year grows on the one before, and the counts round on the cumulative total", () => {
  assert.deepEqual(growthSignings(2, [50, 50, 50, 50]), [2, 3, 5, 6, 10]);
  // Exact 2, 3, 4.5, 6.75, 10.125: cumulative 2, 5, 9.5, 16.25, 26.375 rounds to 2, 5, 10, 16, 26.
  const counts = growthSignings(2, [50, 50, 50, 50]);
  assert.equal(
    counts.reduce((s, x) => s + x, 0),
    26,
  );
  assert.deepEqual(growthSignings(4, [0, 0, 0, 0]), [4, 4, 4, 4, 4]);
  assert.deepEqual(growthSignings(10, [-50, -50, 0, 100]), [10, 5, 3, 2, 5]);
  assert.deepEqual(growthSignings(0, [100, 100, 100, 100]), [0, 0, 0, 0, 0]);
});

test("signingsMode 1 sets Years 2 to 5 from Year 1 and the rates; the typed later years are not read", () => {
  const g: InvestorV5Inputs = {
    ...PLAN,
    signingsMode: 1,
    growthSmall2: 50,
    growthSmall3: 50,
    growthSmall4: 50,
    growthSmall5: 50,
    growthMedium2: 100,
    growthMedium3: 50,
    growthMedium4: 20,
    growthMedium5: 10,
    signLarge1: 1,
    growthLarge2: 0,
    growthLarge3: 100,
    growthLarge4: 0,
    growthLarge5: 50,
  };
  const x = withGrowthSignings(g);
  assert.deepEqual([x.signSmall1, x.signSmall2, x.signSmall3, x.signSmall4, x.signSmall5], growthSignings(2, [50, 50, 50, 50]));
  assert.deepEqual([x.signMedium1, x.signMedium2, x.signMedium3, x.signMedium4, x.signMedium5], growthSignings(1, [100, 50, 20, 10]));
  assert.deepEqual([x.signLarge1, x.signLarge2, x.signLarge3, x.signLarge4, x.signLarge5], growthSignings(1, [0, 100, 0, 50]));
  assert.deepEqual(withGrowthSignings(x), x, "idempotent");
  // The typed later years do not matter.
  assert.deepEqual(calculate({ ...g, signSmall4: 99, signMedium5: 77 }).network, calculate(g).network);
  assert.deepEqual(calculate(g).network, calculate({ ...x, signingsMode: 0 }).network, "the same as typing the counts");
  assert.equal(signedFirms(g).length, signedFirms(x).length);
  assert.throws(() => validate({ ...g, growthSmall3: -100 }), /growth must be above -100%/);
  assert.throws(() => validate({ ...g, signingsMode: 2 }), /signingsMode/);
});

test("capacityMode 2: the year's core budget plus steps from month 1, each step cheaper than the one before", () => {
  const a: InvestorV5Inputs = {
    ...PLAN,
    capacityMode: 2,
    baseCapacity: 4,
    capacityIncrement: 5,
    capacityCost: 300,
    capacityStepDecline: 20,
  };
  assert.deepEqual(capacityStepsCost(a, 4), { steps: 0, cost: 0 });
  assert.equal(capacityStepsCost(a, 5).steps, 1);
  close(capacityStepsCost(a, 5).cost, 300);
  close(capacityStepsCost(a, 14).cost, 300 + 240);
  close(capacityStepsCost(a, 15).cost, 300 + 240 + 192);
  close(capacityStepsCost({ ...a, capacityStepDecline: 0 }, 15).cost, 900);
  const r = network(a);
  const base = network({ ...a, capacityMode: 0 });
  r.rows.forEach((m, i) => close(m.central - base.rows[i].central, capacityStepsCost(a, m.live).cost / 12));
  assert.ok(r.annual[0].central >= base.annual[0].central, "steps can start in Year 1");
  assert.ok(r.annual[4].central > base.annual[4].central, "the network needs steps by Year 5");
  assert.throws(() => validate({ ...a, capacityMode: 3 }), /capacity/);
  assert.throws(() => validate({ ...a, capacityStepDecline: 100 }), /less than 100%/);
});

// ---------------------------------------------------------------------------
// The review's corrections
// ---------------------------------------------------------------------------

test("F1: under the levers every case moves the result, and each changes the size terms too", () => {
  const rows = sensitivities(PLAN);
  assert.deepEqual(
    rows.map((r) => r.label),
    [
      "Operating savings +5 points",
      "Delivery efficiency target 10 points lower",
      "Collection lag +1 month",
      "Launch delay +3 months",
      "Activation ramp +3 months",
      "Central direct budget +15%",
      "Launch expense +$100K",
      "Transformation 6 months longer",
    ],
  );
  for (const r of rows) assert.notEqual(r.needDelta, 0, r.label);
  const [price, cost] = sensitivityCases(PLAN);
  assert.equal(price[1].operatingSavings, 20);
  assert.equal(price[1].firmSizes?.small?.operatingSavings, 17);
  assert.equal(price[1].firmSizes?.large?.operatingSavings, 23);
  assert.equal(cost[1].transformationReduction, 20);
  assert.equal(cost[1].firmSizes?.small?.transformationReduction, 15);
  assert.equal(cost[1].firmSizes?.large?.transformationReduction, 23);
  // A size's other terms are kept.
  assert.equal(price[1].firmSizes?.small?.comparableBaseline, 1800);
  // The combined downside carries every size change, not only the last case's.
  const all = combinedDownsidePatch(PLAN);
  assert.equal(all.firmSizes?.small?.operatingSavings, 17);
  assert.equal(all.firmSizes?.small?.transformationReduction, 15);
});

test("F1: without the levers, the cost case reaches the Small and Large terms that set their own cost", () => {
  const a: InvestorV5Inputs = { ...PLAN, leverMode: 0 };
  const [price, cost, , , , , , ready] = sensitivityCases(a);
  assert.equal(price[0], "Price at the comparable baseline");
  assert.equal(ready[0], "Readiness delayed 6 months");
  close(cost[1].costPersonnel!, a.costPersonnel * 1.15);
  close(cost[1].firmSizes!.small!.costPersonnel!, 900 * 1.15);
  close(cost[1].firmSizes!.large!.costPersonnel!, 2400 * 1.15);
});

test("F2: the tornado ranks the change in the 60-month funding need", () => {
  const r = calculate(PLAN);
  assert.equal(r.tornado.measure, "fundingNeed60");
  const base = r.network.funding;
  for (const x of r.sensitivities) close(x.needDelta, x.fundingNeed60 - Math.max(0, base.peak60 - base.openingCash!));
  for (let i = 1; i < r.tornado.ranked.length; i++) assert.ok(Math.abs(r.tornado.ranked[i - 1].needDelta) >= Math.abs(r.tornado.ranked[i].needDelta));
});

test("F3: the portfolio is the Year 5 operating firms by size, on each size's contract Year 5 economics", () => {
  const p = portfolio(PLAN);
  assert.deepEqual(
    p.rows.map((r) => r.segment),
    ["Small", "Medium", "Large"],
  );
  const counts = operatingBySize(PLAN);
  const live = network(PLAN).rows[59].live;
  assert.equal(counts.small + counts.medium + counts.large, live);
  for (const [i, s] of (["small", "medium", "large"] as const).entries()) {
    assert.equal(p.rows[i].count, counts[s]);
    const x = steadySize(PLAN, s);
    close(p.rows[i].fee, x.fee);
    close(p.rows[i].cost, x.cost);
  }
  // The steady state is after the transformation: below the firm's own cost at launch.
  assert.ok(p.rows[0].cost < sizeInputs(PLAN, "small").comparableBaseline);
  // The illustration inputs are not read.
  assert.deepEqual(portfolio({ ...PLAN, small: 999, smallFee: 1, largeCost: 1 }), p);
});

test("F4 and F5: under signings by size the funnel is the pipeline the signings need, and late go-lives are beyond the horizon", () => {
  const a = acquisition(PLAN);
  const f = a.launchFeasibility;
  assert.deepEqual(
    f.years.map((y) => y.planned),
    [3, 6, 8, 11, 13],
  );
  assert.equal(f.anyShortfall, false);
  for (const y of f.years) {
    close(y.casesNeeded!, (y.planned * 100) / PLAN.signRate);
    close(y.qualifiedNeeded!, (y.casesNeeded! * 100) / PLAN.designRate);
  }
  close(a.signed, 41 / 5);
  const late = signedFirms(PLAN).filter((x) => x.goLiveMonth > 60).length;
  assert.ok(late > 0, "the fixture has late go-lives");
  assert.equal(f.beyondHorizon, late);
});

test("F6: under the levers existing operations cost follows activation; the floor stays on the capability cost", () => {
  const terms = toTermsFromInvestor(PLAN);
  const cost = costProvider(terms);
  const ctx = {
    month: 1,
    launchMonth: 1,
    monthsLive: 0,
    contractYear: 0,
    activation: 0.25,
  };
  const c = cost(ctx);
  const existing = terms.costLines.find((l) => l.id === "existing")!;
  const capability = terms.costLines.find((l) => l.id === "capability")!;
  close(c.other, (existing.annual / 12) * 0.25);
  close(c.technology, (capability.annual / 12) * 0.6);
  // Without the levers the floor still applies to every planned line.
  const plain = costProvider(toTermsFromInvestor({ ...PLAN, leverMode: 0 }))(ctx);
  close(plain.personnel, (PLAN.costPersonnel / 12) * 0.6);
});

test("F8: under signings by size launch cost is spent over onboarding, so it starts at signing", () => {
  const r = network(PLAN);
  const firstSign = Math.min(...signedFirms(PLAN).map((f) => f.signMonth));
  const firstLive = Math.min(...signedFirms(PLAN).map((f) => f.goLiveMonth));
  assert.ok(firstSign < firstLive);
  assert.ok(r.rows[firstSign - 1].launchExpense > 0, "spend begins in the signing month");
});
