/**
 * Engine 05.10 (financial spec Phase B): the annual cost of new capabilities
 * and the investor metrics. Synthetic figures only: none of these are
 * Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0505_KEYS, V5_0510_DEFAULTS } from "./commercial/types";
import { calculate, network, upgradeTo0510 } from "./investor-v5";
import { memberEconomics, type MemberSeries } from "./investor-metrics";
import { inactiveInputs } from "./inactive-inputs";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic levers and signings by size (not Spaarke's figures). */
const LEVERS: Partial<InvestorV5Numbers> = { leverMode: 1, operatingSavings: 15, capabilityPremium: 5, capabilityCostShare: 40, transformationReduction: 30, transformationMonths: 10, ongoingEfficiency: 6, deliveryFloor: 60 };
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...LEVERS,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  firmSizes: { small: { comparableBaseline: 1800, costPersonnel: 900 }, large: { comparableBaseline: 4600, costPersonnel: 2400 } },
  signSmall1: 2,
  signSmall2: 3,
  signSmall3: 4,
  signMedium1: 1,
  signMedium2: 2,
  signMedium4: 3,
  signLarge3: 1,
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
// The annual cost of new capabilities
// ---------------------------------------------------------------------------

test("05.10 upgrade: a record without capabilityCost gets 0, and 0 keeps the share of the fee", () => {
  const old = Object.fromEntries(Object.entries(PLAN).filter(([k]) => k !== "capabilityCost"));
  assert.equal((upgradeTo0510(old) as InvestorV5Inputs).capabilityCost, V5_0510_DEFAULTS.capabilityCost);
  assert.equal(V5_0510_DEFAULTS.capabilityCost, 0);
});

test("cost separation: with an own capability cost, a change to the capability fee does not change delivery cost", () => {
  const own = { ...PLAN, capabilityCost: 120 };
  const delivery = (a: InvestorV5Inputs) => network(a).annual.map((y) => y.delivery);
  const revenue = (a: InvestorV5Inputs) => network(a).annual.map((y) => y.revenue);
  assert.deepEqual(delivery({ ...own, capabilityPremium: 9 }), delivery(own));
  assert.notDeepEqual(revenue({ ...own, capabilityPremium: 9 }), revenue(own));
  // On the share, the same change does move the cost: the behavior the own cost replaces.
  assert.notDeepEqual(delivery({ ...PLAN, capabilityPremium: 9 }), delivery(PLAN));
  // The share is then unused, and the workbook greys it.
  assert.deepEqual(delivery({ ...own, capabilityCostShare: 90 }), delivery(own));
  assert.ok(inactiveInputs(own).has("capabilityCostShare"));
  assert.ok(!inactiveInputs(PLAN).has("capabilityCostShare"));
});

test("an own capability cost moves delivery cost by its own amount at full scope, per size", () => {
  const share = network({ ...PLAN, capabilityCost: 0 });
  const own = network({ ...PLAN, capabilityCost: 300, firmSizes: { ...PLAN.firmSizes, small: { ...PLAN.firmSizes!.small, capabilityCost: 100 } } });
  assert.ok(own.annual[4].delivery > share.annual[4].delivery);
  const out = calculate({ ...PLAN, capabilityCost: 300 });
  assert.ok(out.metrics.bySize.medium && out.metrics.bySize.small);
});

// ---------------------------------------------------------------------------
// Member investment and payback
// ---------------------------------------------------------------------------

const series = (contribution: number[], launch: Record<number, number>, horizon = 60): MemberSeries => {
  const z = () => new Array<number>(horizon).fill(0);
  const s: MemberSeries = { cohort: 1, size: "medium", signMonth: 1, goLiveMonth: 2, launchCost: z(), workingCapital: z(), revenue: z(), delivery: z(), collected: z(), crr: z(), arr: z(), contractYear: z() };
  contribution.forEach((c, i) => {
    s.collected[i] = Math.max(0, c);
    s.delivery[i] = Math.max(0, -c);
  });
  for (const [m, v] of Object.entries(launch)) s.launchCost[Number(m) - 1] = v;
  return s;
};

test("payback fixture: 200 before service, 10 a month lost for six months, then 30 a month", () => {
  const flows = [0, ...new Array(6).fill(-10), ...new Array(53).fill(30)];
  const e = memberEconomics(series(flows, { 1: 200 }));
  close(e.tmi, 260);
  close(e.launchCost, 200);
  close(e.earlyLoss, 60);
  close(e.peakCash, 260);
  assert.equal(e.peakMonth, 7);
  assert.equal(e.positiveContributionMonth, 8);
  // Cumulative: -260 at month 7, -20 at month 15, +10 at month 16.
  assert.equal(e.paybackMonth, 16);
});

test("no recovery is reported when the firm does not pay back within the horizon", () => {
  const e = memberEconomics(series([0, ...new Array(59).fill(-5)], { 1: 100 }));
  assert.equal(e.paybackMonth, null);
  assert.equal(e.positiveContributionMonth, null);
  close(e.tmi, 100 + 59 * 5);
  const slow = memberEconomics(series([0, ...new Array(59).fill(1)], { 1: 100 }));
  assert.equal(slow.paybackMonth, null);
  assert.equal(slow.positiveContributionMonth, 2);
  close(slow.tmi, 100);
});

test("peak member cash differs from TMI when cash turns positive between outlays", () => {
  const flows = [0, 50, 50, 50, ...new Array(56).fill(20)];
  const e = memberEconomics(series(flows, { 1: 100, 5: 300 }));
  close(e.tmi, 400);
  close(e.peakCash, 100 + 300 - 150 - 20);
});

// ---------------------------------------------------------------------------
// The contracted revenue bridge and the network identities
// ---------------------------------------------------------------------------

test("member cash flows less central cost equal the network's operating cash flow; ARR equals the annualized fees", () => {
  for (const a of [PLAN, { ...PLAN, collectionLag: 2, otherWorkingCapital: 40 }, syntheticV5]) {
    const net = network(a, { metrics: true });
    const b = net.metricsBasis!;
    const metrics = calculate(a).metrics;
    net.rows.forEach((r, i) => {
      const member = b.cohorts.reduce((s, c) => s + c.collected[i] - c.delivery[i] - c.launchCost[i] - c.workingCapital[i], 0);
      close(member - r.central, r.operatingCashFlow, 1e-6);
      close(metrics.months[i].arr, r.exitFees, 1e-6);
      close(b.cohorts.reduce((s, c) => s + c.revenue[i], 0), r.revenue, 1e-6);
      assert.ok(metrics.months[i].crr >= metrics.months[i].arr - 1e-9);
      close(metrics.months[i].crr - metrics.months[i].arr, metrics.months[i].signedNotLive + metrics.months[i].notYetActivated, 1e-6);
    });
  }
});

test("signing adds CRR, not ARR or revenue, until the firm goes live; the ramp adds ARR as scope activates", () => {
  const a: InvestorV5Inputs = { ...PLAN, ...zeroSign, signLarge1: 1, onboardLarge: 8, rampLarge: 6 };
  const net = network(a, { metrics: true });
  const firm = net.metricsBasis!.cohorts[0];
  const { months } = calculate(a).metrics;
  // Signed in month 1 (the quarterly spread puts it there or later), live 8 months later.
  const live = firm.goLiveMonth;
  assert.equal(live, firm.signMonth + 8);
  for (let m = firm.signMonth; m < live; m++) {
    assert.ok(months[m - 1].crr > 0);
    assert.equal(months[m - 1].arr, 0);
    assert.equal(net.rows[m - 1].revenue, 0);
    close(months[m - 1].signedNotLive, months[m - 1].crr);
  }
  assert.ok(months[live - 1].arr > 0 && months[live - 1].arr < months[live - 1].crr);
  close(months[live + 4].arr, months[live + 4].crr, 1e-6);
});

test("the annual metrics: growth, burn multiple, capital consumed and member investment per new CRR dollar", () => {
  const m = calculate(PLAN).metrics;
  const net = network(PLAN);
  assert.equal(m.years.length, 5);
  assert.equal(m.years[0].crrGrowth, null);
  let deepest = 0;
  let cum = 0;
  m.years.forEach((y, i) => {
    const prior = i > 0 ? m.years[i - 1] : null;
    if (prior && prior.crr > 0) close(y.crrGrowth!, (y.crr / prior.crr - 1) * 100);
    close(y.netNewArr, y.arr - (prior?.arr ?? 0));
    const ocf = net.rows.slice(12 * i, 12 * i + 12).reduce((s, r) => s + r.operatingCashFlow, 0);
    close(y.burn, Math.max(0, -ocf));
    if (y.burn > 0 && y.netNewArr > 0) close(y.burnMultiple!, y.burn / y.netNewArr);
    else assert.equal(y.burnMultiple, null);
    for (const r of net.rows.slice(12 * i, 12 * i + 12)) deepest = Math.max(deepest, -(cum += r.operatingCashFlow));
    close(y.capitalConsumed, deepest);
    const signed = signedIn(PLAN, i + 1);
    assert.equal(y.signed, signed);
    if (y.newCrr > 0) close(y.tmiPerNewCrr!, y.memberInvestment / y.newCrr);
  });
  const first = m.years[0].revenue;
  const last = m.years[4].revenue;
  close(m.cagr.revenue!, ((last / first) ** 0.25 - 1) * 100);
});

const signedIn = (a: InvestorV5Inputs, year: number) =>
  (["Small", "Medium", "Large"] as const).reduce((s, size) => s + (a[`sign${size}${year}` as keyof InvestorV5Numbers] as number), 0);

test("margin by contract year sums the network's revenue and delivery cost", () => {
  const m = calculate(PLAN).metrics;
  const net = network(PLAN);
  for (let y = 0; y < 5; y++) {
    close(m.marginByContractYear.rows.reduce((s, r) => s + r.revenue[y], 0), net.annual[y].revenue, 1e-6);
    close(m.marginByContractYear.rows.reduce((s, r) => s + r.delivery[y], 0), net.annual[y].delivery, 1e-6);
  }
  // No firm reaches contract year 2 in plan year 1.
  assert.equal(m.marginByContractYear.rows[1].margin[0], null);
});

test("each size's standalone firm signs in month 1 and goes live after its onboarding", () => {
  const m = calculate(PLAN).metrics;
  assert.equal(m.bySize.small!.goLiveMonth, 4);
  assert.equal(m.bySize.medium!.goLiveMonth, 6);
  assert.equal(m.bySize.large!.goLiveMonth, 9);
  for (const s of Object.values(m.bySize)) {
    assert.ok(s.tmi > 0 && s.peakCash > 0 && s.peakCash <= s.tmi + 1e-6);
    if (s.paybackAge !== null) assert.ok(s.paybackAge > s.goLiveMonth);
  }
});
