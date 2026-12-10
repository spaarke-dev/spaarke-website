/**
 * The cohort kernel (Business Planning Lab task 041). `network` now runs on
 * `cohortMonths`; this file keeps a verbatim copy of `network` as it was
 * before the refactor and proves the two agree exactly over thousands of
 * synthetic scenarios. Then it checks the kernel's optional schedules.
 * The fixture is synthetic; no approved figure is in git (contract C4).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  annualFee,
  capacity,
  central,
  cohortMonths,
  cohorts,
  launchSchedule,
  network,
  percent,
  validate,
  type InvestorInputs,
  type NetworkMonth,
} from "./investor";
import { fixture } from "./test-fixture";

// The pre-refactor network(), unchanged except its name (git 76740a0).
function legacyNetwork(a: InvestorInputs) {
  validate(a);
  const fees = annualFee(a);
  const launches = launchSchedule(a);
  const bud = central(a);
  let ar = 0;
  let otherWC = 0;
  let cumulative = 0;
  const rows: NetworkMonth[] = [];

  for (let month = 1; month <= 60; month++) {
    const live = launches.filter((x) => x <= month);
    const added = launches.filter((x) => x === month).length;
    let revenue = 0;
    let delivery = 0;
    let exitFees = 0;
    let contractedFees = 0;
    for (const start of live) {
      const age = Math.floor((month - start) / 12);
      const f = fees * (1 - a.feeDecline / 100) ** age;
      const activation = Math.min(1, (month - start + 1) / a.activationRamp);
      contractedFees += f;
      revenue += (f / 12) * activation;
      exitFees += f * activation;
      delivery +=
        ((fees * (1 - a.initialMargin / 100) * (1 - a.costDecline / 100) ** age) / 12) *
        Math.max(activation, a.deliveryFloor / 100);
    }
    const centralCost =
      (a.capacityMode === 1 && month > 24
        ? Math.max(bud[1].total, capacity(a, live.length, bud[1].total).cost)
        : bud[Math.floor((month - 1) / 12)].total) / 12;
    const launchExpense = added * a.launchExpense;
    const gross = revenue - delivery;
    const operating = gross - centralCost - launchExpense;
    const receipts = a.collectionLag === 0 ? revenue : (rows[month - 1 - a.collectionLag]?.revenue ?? 0);
    ar += revenue - receipts;
    const wc = added * a.otherWorkingCapital;
    otherWC += wc;
    const cashFlow = receipts - delivery - centralCost - launchExpense - wc;
    cumulative += cashFlow;
    rows.push({
      month,
      launches: added,
      live: live.length,
      revenue,
      delivery,
      gross,
      central: centralCost,
      launchExpense,
      operating,
      receipts,
      ar,
      otherWC,
      cashFlow,
      cumulative,
      exitFees,
      contractedFees,
    });
  }

  const peak = Math.max(0, ...rows.slice(0, 24).map((r) => -r.cumulative));
  const buffer = (peak * a.reserve) / 100;
  const raise = Math.max(0, peak + buffer - a.openingCash);
  const funding = raise + a.openingCash;

  const annual = Array.from({ length: 5 }, (_, i) => {
    const months = rows.slice(i * 12, i * 12 + 12);
    const last = months[11];
    const sum = (
      key: "revenue" | "delivery" | "gross" | "central" | "launchExpense" | "operating" | "cashFlow" | "receipts" | "launches",
    ) => months.reduce((s, r) => s + r[key], 0);
    return {
      year: i + 1,
      launches: sum("launches"),
      live: last.live,
      revenue: sum("revenue"),
      delivery: sum("delivery"),
      gross: sum("gross"),
      margin: percent(sum("gross"), sum("revenue")),
      central: sum("central"),
      launchExpense: sum("launchExpense"),
      operating: sum("operating"),
      cashFlow: sum("cashFlow"),
      cashEnd: funding + last.cumulative,
      ar: last.ar,
      otherWC: last.otherWC,
      exitFees: last.exitFees,
      contractedFees: last.contractedFees,
    };
  });

  const last24 = rows[23];
  const after24Gap = Math.max(0, -Math.min(...rows.slice(24).map((r) => funding + r.cumulative)));
  const peak60 = Math.max(0, ...rows.map((r) => -r.cumulative));
  const raise60 = Math.max(0, peak60 * (1 + a.reserve / 100) - a.openingCash);
  const troughMonth = rows.reduce((x, y) => (y.cumulative < x.cumulative ? y : x)).month;
  return {
    rows,
    annual,
    peak,
    buffer,
    raise,
    funding,
    last24,
    after24Gap,
    peak60,
    raise60,
    troughMonth,
    central24: annual[0].central + annual[1].central,
    launch24: annual[0].launchExpense + annual[1].launchExpense,
    cash24: funding + last24.cumulative,
  };
}

/** A small deterministic generator, so every run tests the same scenarios. */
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
  const maxMargin = 100 - fixture.directLaborShare - fixture.techShare;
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
    initialMargin: num(0, maxMargin),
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

test("network() is unchanged by the refactor over 6,000 scenarios", () => {
  const r = rng(20261210);
  let compared = 0;
  for (let i = 0; i < 6000; i++) {
    const a = scenario(r);
    validate(a);
    assert.deepStrictEqual(network(a), legacyNetwork(a), `scenario ${i}`);
    compared++;
  }
  assert.equal(compared, 6000);
});

test("network() is unchanged on the fixture and its edge cases", () => {
  for (const a of [
    fixture,
    { ...fixture, launches1: 0, launches2: 0, launches3: 0, launches4: 0, launches5: 0 },
    { ...fixture, collectionLag: 0 },
    { ...fixture, capacityMode: 1 },
    { ...fixture, launchDelay: 60 },
    { ...fixture, activationRamp: 60, deliveryFloor: 100 },
  ]) {
    assert.deepStrictEqual(network(a), legacyNetwork(a));
  }
});

test("the kernel matches network's revenue, delivery and counts", () => {
  const k = cohortMonths(fixture);
  const n = network(fixture);
  assert.equal(k.length, 60);
  k.forEach((m, i) => {
    assert.equal(m.revenue, n.rows[i].revenue);
    assert.equal(m.delivery, n.rows[i].delivery);
    assert.equal(m.live, n.rows[i].live);
    assert.equal(m.launches, n.rows[i].launches);
    assert.equal(m.exitFees, n.rows[i].exitFees);
    assert.equal(m.contractedFees, n.rows[i].contractedFees);
  });
});

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);

test("collections equal network's receipts when every cohort has the same lag", () => {
  for (const collectionLag of [0, 1, 3]) {
    const a = { ...fixture, collectionLag };
    const k = cohortMonths(a);
    network(a).rows.forEach((r, i) => close(k[i].collected, r.receipts));
  }
});

test("explicit launch months equal to the annual schedule change nothing", () => {
  const months = launchSchedule(fixture);
  assert.deepStrictEqual(cohortMonths(fixture, { launchMonths: [...months].reverse() }), cohortMonths(fixture));
});

test("full scope counts cohorts past their ramp", () => {
  const a = { ...fixture, activationRamp: 4 };
  const first = launchSchedule(a)[0];
  const k = cohortMonths(a);
  assert.equal(k[first - 1].fullScope, 0);
  assert.equal(k[first + 2].fullScope, 1);
});

test("an override changes only its cohort", () => {
  const base = cohortMonths(fixture);
  const fee = annualFee(fixture) * 2;
  const doubled = cohortMonths(fixture, { overrides: [{ cohort: 1, fee }] });
  const first = launchSchedule(fixture)[0];
  const second = launchSchedule(fixture)[1];
  // Before the second cohort launches, only cohort 1 is live, so revenue doubles.
  for (let m = first; m < second; m++) close(doubled[m - 1].revenue, base[m - 1].revenue * 2);
  assert.equal(doubled[first - 2].revenue, 0);
});

test("a stop month ends a cohort's revenue and delivery", () => {
  const months = [1];
  const stopped = cohortMonths(fixture, { launchMonths: months, overrides: [{ cohort: 1, stopMonth: 12 }] });
  assert.ok(stopped[11].revenue > 0);
  assert.equal(stopped[12].revenue, 0);
  assert.equal(stopped[12].delivery, 0);
  assert.equal(stopped[12].live, 0);
});

test("a cohort's own lag moves only its collections", () => {
  const months = [1, 1];
  const a = { ...fixture, collectionLag: 0 };
  const k = cohortMonths(a, { launchMonths: months, overrides: [{ cohort: 2, collectionLag: 2 }] });
  close(k[0].collected, k[0].revenue / 2);
  close(k[2].collected, k[2].revenue / 2 + k[0].revenue / 2);
});

test("bad schedules are refused with a reason", () => {
  assert.throws(() => cohortMonths(fixture, { launchMonths: [0] }), /whole months/);
  assert.throws(() => cohortMonths(fixture, { launchMonths: [1.5] }), /whole months/);
  assert.throws(() => cohortMonths(fixture, { overrides: [{ cohort: 999, fee: 1 }] }), /No cohort/);
  assert.throws(() => cohortMonths(fixture, { overrides: [{ cohort: 1, activationRamp: 0 }] }), /ramp/);
  assert.throws(() => cohortMonths(fixture, { overrides: [{ cohort: 1, fee: -1 }] }), /fee/);
  assert.throws(() => cohortMonths(fixture, { launchMonths: [5], overrides: [{ cohort: 1, stopMonth: 4 }] }), /stops/);
  assert.equal(cohorts(fixture).length, launchSchedule(fixture).length);
});
