/**
 * Engine 05.15 (financial spec Phase E): the sales cycle, onboarding capacity,
 * the pipeline and the capacity gaps. Report only. Synthetic figures only:
 * none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0505_KEYS, V5_0515_DEFAULTS, V5_0515_KEYS } from "./commercial/types";
import { calculate, network, upgradeTo0515 } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";
import { ENGINE_RELEASES } from "./versions";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic signings by size and funnel (not Spaarke's figures). */
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  qualified: 20,
  designRate: 50,
  signRate: 40,
  firmSizes: { small: { comparableBaseline: 1800 }, large: { comparableBaseline: 4600 } },
  signSmall1: 2,
  signSmall2: 3,
  signMedium1: 1,
  signMedium2: 2,
  signMedium3: 6,
  signLarge2: 1,
  signLarge4: 2,
  onboardSmall: 3,
  onboardMedium: 5,
  onboardLarge: 8,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 6,
};
const CYCLED: InvestorV5Inputs = { ...PLAN, salesCycle: 6, firmSizes: { ...PLAN.firmSizes, large: { ...PLAN.firmSizes!.large, salesCycle: 9 } } };

test("05.15 upgrade: a record without the new inputs gets 0, and the inputs never move revenue, cost or cash", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.21");
  const old = Object.fromEntries(Object.entries(PLAN).filter(([k]) => !(V5_0515_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0515(old) as InvestorV5Inputs;
  for (const k of V5_0515_KEYS) assert.equal(up[k], V5_0515_DEFAULTS[k], k);
  const all = { ...CYCLED, onboardingTeam: 2, onboardingCapacity1: 1, onboardingCapacity3: 3 };
  assert.equal(digest(network(all).rows), digest(network(PLAN).rows));
  assert.equal(digest(network(all).funding), digest(network(PLAN).funding));
});

test("conversion, opportunities needed and the funnel shortfall", () => {
  const y = calculate(PLAN).metrics.years;
  for (const x of y) {
    close(x.conversion!, 20);
    assert.equal(x.qualifiedAvailable, 20);
    close(x.expectedSignings, 4);
    close(x.opportunitiesNeeded!, x.signed / 0.2);
    close(x.funnelShortfall, Math.max(0, x.signed - 4));
  }
  // Year 3 signs six medium firms against four expected.
  close(y[2].funnelShortfall, 2);
  assert.equal(calculate({ ...PLAN, signRate: 0 }).metrics.years[0].conversion, null);
  assert.equal(calculate({ ...PLAN, signRate: 0 }).metrics.years[0].opportunitiesNeeded, null);
});

test("without a sales cycle the pipeline timing is not entered", () => {
  for (const x of calculate(PLAN).metrics.years) {
    assert.equal(x.opportunitiesToQualify, null);
    assert.equal(x.pipelineAtYearEnd, null);
    assert.equal(x.pipelineValue, null);
    assert.equal(x.averageSalesCycle, null);
  }
});

test("a sales cycle places each signing's opportunities that many months earlier", () => {
  const m = calculate(CYCLED).metrics;
  const b = network(CYCLED, { metrics: true }).metricsBasis!;
  const cycleOf = (size: string) => (size === "large" ? 9 : 6);
  let toQualify = 0;
  m.years.forEach((y, i) => {
    const end = 12 * i + 12;
    const inYear = (mo: number) => mo > 12 * i && mo <= end;
    const q = b.cohorts.filter((c) => inYear(c.signMonth - cycleOf(c.size)));
    close(y.opportunitiesToQualify!, q.length / 0.2);
    toQualify += q.length;
    const pipe = b.cohorts.filter((c) => c.signMonth - cycleOf(c.size) <= end && end < c.signMonth);
    close(y.pipelineAtYearEnd!, pipe.length / 0.2);
    close(y.pipelineValue!, pipe.reduce((s, c) => s + c.crr[c.signMonth - 1], 0));
    const signed = b.cohorts.filter((c) => inYear(c.signMonth));
    if (signed.length) close(y.averageSalesCycle!, signed.reduce((s, c) => s + cycleOf(c.size), 0) / signed.length);
  });
  // Signings early in Year 1 were qualified before month 1, so fewer fall in the plan years than are signed.
  assert.ok(toQualify < b.cohorts.length);
  assert.ok(m.years.some((y) => (y.pipelineAtYearEnd ?? 0) > 0));
});

test("onboarding capacity: the gap is peak team demand above the FTEs available, and only with a team and a limit", () => {
  const noLimit = calculate({ ...PLAN, onboardingTeam: 2 }).metrics.years;
  for (const x of noLimit) {
    assert.equal(x.onboardingCapacity, null);
    assert.equal(x.onboardingGap, null);
  }
  const a = { ...PLAN, onboardingTeam: 2, onboardingCapacity1: 2, onboardingCapacity2: 2, onboardingCapacity3: 4, onboardingCapacity4: 100, onboardingCapacity5: 100 };
  const y = calculate(a).metrics.years;
  y.forEach((x, i) => {
    const cap = [2, 2, 4, 100, 100][i];
    assert.equal(x.onboardingCapacity, cap);
    close(x.onboardingGap!, Math.max(0, x.onboardingFtesPeak! - cap));
    assert.ok(x.monthsOverOnboardingCapacity! <= 12);
    if (x.onboardingGap! > 0) assert.ok(x.monthsOverOnboardingCapacity! > 0);
  });
  assert.equal(y[3].onboardingGap, 0);
  assert.ok(y.some((x) => x.onboardingGap! > 0));
  // The limit without a team is not used, and the workbook greys it.
  assert.equal(calculate({ ...PLAN, onboardingCapacity1: 2 }).metrics.years[0].onboardingGap, null);
  assert.ok(inactiveInputs(PLAN).has("onboardingCapacity1"));
  assert.ok(!inactiveInputs({ ...PLAN, onboardingTeam: 2 }).has("onboardingCapacity1"));
});

test("central capacity gap: live firms above the firms the capacity steps support", () => {
  assert.equal(calculate({ ...PLAN, capacityMode: 0 }).metrics.years[4].centralGap, null);
  const y = calculate({ ...PLAN, capacityMode: 2, baseCapacity: 2, capacityIncrement: 3 }).metrics.years;
  for (const x of y) close(x.centralGap!, Math.max(0, x.liveFirms - x.centralSupported!));
});
