import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0505_KEYS, V5_0506_DEFAULTS, V5_0506_KEYS } from "./commercial/types";
import { calculate, network, signedFirms, upgradeTo0506, validate } from "./investor-v5";

const SMALL: Partial<InvestorV5Numbers> = { comparableBaseline: 1800, costPersonnel: 900, costTechnology: 200, costOther: 150 };
const LARGE: Partial<InvestorV5Numbers> = { comparableBaseline: 4600, costPersonnel: 2400, costTechnology: 500, costOther: 380 };

const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** A synthetic schedule by size (not Spaarke's figures): onboarding 3 / 5 / 8 months, ramps 2 / 3 / 6. */
const TIERS: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  firmSizes: { small: SMALL, large: LARGE },
  signSmall1: 2,
  signMedium1: 1,
  signSmall2: 4,
  signMedium2: 3,
  signLarge2: 1,
  signSmall3: 5,
  signMedium3: 7,
  signLarge3: 3,
  onboardSmall: 3,
  onboardMedium: 5,
  onboardLarge: 8,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 6,
};

const totalLaunch = (a: InvestorV5Inputs) => network(a).annual.reduce((s, y) => s + y.launchExpense, 0);

test("05.06 defaults: an older record gets each launch share at 0, and the result is unchanged", () => {
  const stripped = Object.fromEntries(Object.entries(TIERS).filter(([k]) => !(V5_0506_KEYS as readonly string[]).includes(k)));
  assert.deepEqual(
    Object.fromEntries(V5_0506_KEYS.map((k) => [k, (upgradeTo0506(stripped) as Record<string, number>)[k]])),
    { ...V5_0506_DEFAULTS },
  );
  for (const k of V5_0506_KEYS) assert.equal(syntheticV5[k], 0, `${k} at its default`);
  assert.deepEqual(calculate(stripped as unknown as InvestorV5Inputs), calculate(TIERS));
});

test("each launch costs its size's share of that size's comparable spend, spent evenly over its onboarding months", () => {
  const shares = { launchShareSmall: 6, launchShareMedium: 4, launchShareLarge: 3 };
  const a: InvestorV5Inputs = { ...TIERS, ...shares, launchExpense: 0 };
  const spend = { small: SMALL.comparableBaseline!, medium: TIERS.comparableBaseline, large: LARGE.comparableBaseline! };
  const pct = { small: 6, medium: 4, large: 3 };
  // Model review 2026-12-15 (F8): from the signing month to the month before go-live; at go-live with no onboarding.
  const all = signedFirms(a);
  const want = new Array<number>(61).fill(0);
  const spendOf = (f: (typeof all)[number], flat: number) => {
    const from = f.signMonth < f.goLiveMonth ? f.signMonth : f.goLiveMonth;
    const n = f.goLiveMonth - from || 1;
    const out = new Array<number>(61).fill(0);
    for (let t = from; t < from + n; t++)
      if (t <= 60) out[t] += (flat + (pct[f.size] / 100) * spend[f.size]) / n;
    return out;
  };
  for (const f of all) spendOf(f, 0).forEach((x, t) => (want[t] += x));
  assert.ok(all.some((f) => f.goLiveMonth > f.signMonth), "the fixture has onboarding");
  const expected = want.reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(totalLaunch(a) - expected) < 1e-6, `${totalLaunch(a)} vs ${expected}`);
  const rows = network(a).rows;
  for (let m = 1; m <= 60; m++)
    assert.ok(Math.abs(rows[m - 1].launchExpense - want[m]) < 1e-9, `month ${m}`);
  // A firm that goes live after month 60 still spends its onboarding months inside the horizon.
  const late = all.filter((f) => f.goLiveMonth > 60 && f.signMonth <= 60);
  for (const f of late) assert.ok(spendOf(f, 0).some((x) => x > 0));
  // It adds to the flat expense per launch, spent the same way, and it lowers EBITDA by the same amount.
  const both = { ...a, launchExpense: 50 };
  const flat = all.reduce((s, f) => s + spendOf(f, 50).reduce((t, x) => t + x, 0) - spendOf(f, 0).reduce((t, x) => t + x, 0), 0);
  assert.ok(Math.abs(totalLaunch(both) - expected - flat) < 1e-6);
  const r0 = calculate({ ...a, launchShareSmall: 0, launchShareMedium: 0, launchShareLarge: 0 });
  const r1 = calculate(a);
  const ebitda = (r: typeof r0) => r.network.annual.reduce((s, y) => s + y.ebitda, 0);
  assert.ok(Math.abs(ebitda(r0) - ebitda(r1) - expected) < 1e-6);
});

test("a launch share above 100% is refused", () => {
  assert.throws(() => validate({ ...TIERS, launchShareLarge: 101 }), /launch cost share/);
});
