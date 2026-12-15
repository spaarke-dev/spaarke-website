/**
 * Engine 05.12 (financial spec Phase D): staffing inputs and the operating
 * leverage metrics. Synthetic figures only: none of these are Spaarke's set
 * values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0505_KEYS, V5_0512_DEFAULTS, V5_0512_KEYS } from "./commercial/types";
import { calculate, centralSupported, network, upgradeTo0512 } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";
import { ENGINE_RELEASES } from "./versions";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic levers and signings by size (not Spaarke's figures). */
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  leverMode: 1,
  operatingSavings: 15,
  capabilityPremium: 5,
  capabilityCostShare: 40,
  transformationReduction: 30,
  transformationMonths: 12,
  ongoingEfficiency: 5,
  deliveryFloor: 60,
  launchDriver: 3,
  launchDelay: 0,
  comparableBaseline: 2000,
  costPersonnel: 1200,
  firmSizes: { small: { comparableBaseline: 1000, costPersonnel: 500 }, large: { comparableBaseline: 5000, costPersonnel: 3500 } },
  signSmall1: 2,
  signSmall2: 3,
  signMedium1: 1,
  signMedium2: 2,
  signMedium3: 3,
  signLarge2: 1,
  onboardSmall: 2,
  onboardMedium: 3,
  onboardLarge: 6,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 4,
};
const STAFFED: InvestorV5Inputs = { ...PLAN, deliveryFteCost: 100, onboardingTeam: 2, centralFteCost: 150 };

test("05.12 upgrade: a record without the staffing inputs gets 0, and the inputs never move revenue, cost or cash", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.12");
  const old = Object.fromEntries(Object.entries(PLAN).filter(([k]) => !(V5_0512_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0512(old) as InvestorV5Inputs;
  for (const k of V5_0512_KEYS) assert.equal(up[k], V5_0512_DEFAULTS[k], k);
  assert.deepEqual(V5_0512_DEFAULTS, { deliveryFteCost: 0, onboardingTeam: 0, centralFteCost: 0 });
  assert.equal(digest(network(STAFFED).rows), digest(network(PLAN).rows));
  assert.equal(digest(network(STAFFED).funding), digest(network(PLAN).funding));
});

test("not entered: FTE figures are null, the onboarding counts still show", () => {
  const y = calculate(PLAN).metrics.years;
  for (const x of y) {
    assert.equal(x.deliveryFtes, null);
    assert.equal(x.centralFtes, null);
    assert.equal(x.onboardingFtes, null);
    assert.equal(x.revenuePerFte, null);
    assert.equal(x.membersPerCentralFte, null);
  }
  assert.ok(y[0].onboardingFirmsPeak > 0);
  // One size left out is not entered either.
  const partial = calculate({ ...STAFFED, firmSizes: { ...STAFFED.firmSizes, large: { ...STAFFED.firmSizes!.large, deliveryFteCost: 0 } } }).metrics.years;
  assert.notEqual(partial[0].deliveryFtes, null);
  assert.equal(partial[4].deliveryFtes, null);
});

test("delivery FTEs under the levers: existing operations' cost times the personnel share, over the cost per FTE", () => {
  const b = network(STAFFED, { metrics: true }).metricsBasis!;
  const net = network(STAFFED, { metrics: true });
  const y = calculate(STAFFED).metrics.years;
  const share = { small: 500 / 1000, medium: 1200 / 2000, large: 3500 / 5000 };
  // Under the levers, the "other" class is the existing operations line: each firm's personnel over its share adds back to it.
  for (let i = 0; i < 60; i++) close(b.cohorts.reduce((s, c) => s + c.staffing!.personnel[i] / share[c.size], 0), net.rows[i].costs.other, 1e-6);
  y.forEach((x, k) => {
    const months = Array.from({ length: 12 }, (_, j) => 12 * k + j);
    const avg = months.reduce((s, i) => s + b.cohorts.reduce((t, c) => t + (c.staffing!.personnel[i] * 12) / 100, 0), 0) / 12;
    close(x.deliveryFtes!, avg);
    close(x.revenuePerDeliveryFte ?? 0, avg > 0 ? x.revenue / avg : 0);
  });
});

test("the transformation lowers FTEs per firm by contract year; avoided FTEs are the firm's own less them", () => {
  const m = calculate(STAFFED).metrics;
  for (const s of Object.values(m.bySize)) {
    const f = s.ftes;
    assert.ok(f.byContractYear[4]! < f.byContractYear[1]!, `${s.size}: mature below initial`);
    for (let cy = 0; cy < 5; cy++) if (f.byContractYear[cy] !== null) close(f.avoided[cy]!, f.baseline[cy]! - f.byContractYear[cy]!);
    // At full scope the firm's own FTEs are its personnel cost over the cost per FTE.
    const own = { small: 500, medium: 1200, large: 3500 }[s.size] / 100;
    close(f.baseline[4]!, own, 1e-6);
    assert.ok(f.avoided[4]! > 0);
  }
  assert.deepEqual(calculate(PLAN).metrics.bySize.medium!.ftes.byContractYear, [null, null, null, null, null]);
});

test("concurrent onboarding counts firms signed and not live, and the team turns them into FTEs", () => {
  const b = network(STAFFED, { metrics: true }).metricsBasis!;
  const y = calculate(STAFFED).metrics.years;
  y.forEach((x, k) => {
    const counts = Array.from({ length: 12 }, (_, j) => b.cohorts.filter((c) => c.crr[12 * k + j] > 0 && c.contractYear[12 * k + j] < 0).length);
    assert.equal(x.onboardingFirmsPeak, Math.max(...counts));
    close(x.onboardingFirmsAverage, counts.reduce((s, v) => s + v, 0) / 12);
    close(x.onboardingFtes!, x.onboardingFirmsAverage * 2);
    close(x.onboardingFtesPeak!, x.onboardingFirmsPeak * 2);
    assert.ok(Object.values(x.onboardingPeakBySize).every((v) => v <= x.onboardingFirmsPeak));
    if (x.onboardingFirmsPeak > 0) assert.equal(counts[x.onboardingPeakMonth! - 12 * k - 1], x.onboardingFirmsPeak);
  });
  // The large firm signed in Year 2 onboards for six months.
  assert.equal(y[1].onboardingPeakBySize.large, 1);
});

test("central FTEs, members per central FTE and the consolidated FTE ratios", () => {
  const net = network(STAFFED);
  const y = calculate(STAFFED).metrics.years;
  y.forEach((x, k) => {
    const rows = net.rows.slice(12 * k, 12 * k + 12);
    close(x.centralFtes!, rows.reduce((s, r) => s + (r.central * 12) / 150, 0) / 12);
    close(x.totalFtes!, x.deliveryFtes! + x.onboardingFtes! + x.centralFtes!);
    close(x.revenuePerFte!, x.revenue / x.totalFtes!);
    close(x.grossPerFte!, x.grossProfit / x.totalFtes!);
    const end = rows[11];
    close(x.membersPerCentralFte!, end.live / ((end.central * 12) / 150));
    assert.ok(x.feePerDeliveryFte! > 0);
  });
});

test("central capacity utilization only with capacity steps", () => {
  assert.equal(calculate({ ...STAFFED, capacityMode: 0 }).metrics.years[4].centralUtilization, null);
  const stepped = { ...STAFFED, capacityMode: 2, baseCapacity: 3, capacityIncrement: 4 };
  const y = calculate(stepped).metrics.years[4];
  const live = network(stepped).rows[59].live;
  assert.equal(y.centralSupported, centralSupported(stepped, 60, live));
  assert.ok(y.centralSupported! >= live);
  close(y.centralUtilization!, (live / y.centralSupported!) * 100);
  assert.equal(centralSupported({ ...stepped, capacityMode: 1 }, 12, 50), 3);
});

test("the personnel cost stays live under the levers once a cost per delivery FTE is set", () => {
  assert.ok(inactiveInputs(PLAN).has("costPersonnel"));
  assert.ok(!inactiveInputs(STAFFED).has("costPersonnel"));
  assert.ok(inactiveInputs(STAFFED).has("costTechnology"));
});
