import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0505_DEFAULTS, V5_0505_KEYS } from "./commercial/types";
import { calculate, network, signedFirms, signingMonths, upgradeTo0505, validate } from "./investor-v5";

/** Invented Small and Large terms (profile-owned keys only), as the 05.04 tests use. */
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

test("05.05 defaults: an older record gets every new key at its default, and the defaults leave 05.04 untouched", () => {
  const { signQ1: _q, ...rest } = { ...syntheticV5 } as Record<string, unknown>;
  void _q;
  const stripped = Object.fromEntries(Object.entries(rest).filter(([k]) => !(V5_0505_KEYS as readonly string[]).includes(k)));
  assert.deepEqual(
    Object.fromEntries(V5_0505_KEYS.map((k) => [k, (upgradeTo0505(stripped) as Record<string, number>)[k]])),
    { ...V5_0505_DEFAULTS },
  );
  for (const k of V5_0505_KEYS) assert.equal(syntheticV5[k], V5_0505_DEFAULTS[k], `${k} at its default`);
  assert.deepEqual(calculate(syntheticV5).signedFirms, []);
});

test("signings spread over the quarters by share, evenly within each quarter, never on January 1 alone", () => {
  assert.deepEqual(signingMonths(4, [25, 25, 25, 25]), [3, 6, 9, 12]);
  assert.deepEqual(signingMonths(1, [25, 25, 25, 25]), [3]);
  assert.deepEqual(signingMonths(6, [25, 25, 25, 25]), [2, 3, 5, 6, 9, 12]);
  assert.deepEqual(signingMonths(4, [0, 0, 50, 50]), [8, 9, 11, 12]);
  assert.deepEqual(signingMonths(0, [25, 25, 25, 25]), []);
  for (const n of [1, 3, 7, 15, 30]) {
    const m = signingMonths(n, [10, 20, 30, 40]);
    assert.equal(m.length, n);
    assert.ok(m.every((x) => x >= 1 && x <= 12));
  }
});

test("a firm goes live after its size's onboarding plus the launch delay, and reaches full run-rate after its size's ramp", () => {
  const firms = signedFirms(TIERS);
  assert.equal(firms.length, 26);
  for (const f of firms) {
    const onboard = { small: 3, medium: 5, large: 8 }[f.size];
    const ramp = { small: 2, medium: 3, large: 6 }[f.size];
    assert.equal(f.goLiveMonth, f.signMonth + onboard);
    assert.equal(f.ramp, ramp);
    assert.equal(f.fullRunRateMonth, f.goLiveMonth + ramp - 1);
    assert.ok(f.signMonth > 12 * (f.year - 1) && f.signMonth <= 12 * f.year);
  }
  for (let i = 1; i < firms.length; i++) assert.ok(firms[i].goLiveMonth >= firms[i - 1].goLiveMonth, "go-live order");
  const delayed = signedFirms({ ...TIERS, launchDelay: 2 });
  assert.deepEqual(
    delayed.map((f) => f.goLiveMonth),
    firms.map((f) => f.goLiveMonth + 2),
  );
  // Zero ramp for a size falls back to the activation ramp.
  assert.ok(signedFirms({ ...TIERS, rampSmall: 0 }).filter((f) => f.size === "small").every((f) => f.ramp === TIERS.activationRamp));
});

test("cross-year spillover: Large firms signed later in Year 3 go live in Year 4", () => {
  const large = signedFirms(TIERS).filter((f) => f.size === "large" && f.year === 3);
  assert.equal(large.length, 3);
  assert.ok(large.some((f) => f.goLiveMonth > 36), large.map((f) => f.goLiveMonth).join(", "));
  assert.ok(large.every((f) => f.signMonth <= 36));
});

test("no revenue before the first go-live; the network runs one cohort per signed firm live within 60 months", () => {
  const firms = signedFirms(TIERS);
  const first = firms[0].goLiveMonth;
  const rows = network(TIERS).rows;
  for (const r of rows.filter((m) => m.month < first)) assert.equal(r.revenue, 0, `month ${r.month}`);
  assert.ok(rows[first - 1].revenue > 0);
  const launched = rows.reduce((t, m) => t + m.launches, 0);
  assert.equal(launched, firms.filter((f) => f.goLiveMonth <= 60).length);
  for (const f of firms.filter((x) => x.goLiveMonth <= 60)) assert.ok(rows[f.goLiveMonth - 1].launches >= 1, `go-live in month ${f.goLiveMonth}`);
});

test("under signings by size the result reports the roster, signings by year and each size's share of signings", () => {
  const r = calculate(TIERS);
  assert.equal(r.launchPlan.driver, "tiers");
  assert.deepEqual(r.launchPlan.plan, [3, 8, 15, 0, 0]);
  assert.equal(r.signedFirms.length, 26);
  const share = (s: "small" | "medium" | "large") => (100 * r.signedFirms.filter((f) => f.size === s).length) / 26;
  assert.ok(Math.abs(r.sizes.weights.small - share("small")) < 1e-9);
  assert.ok(Math.abs(r.sizes.weights.large - share("large")) < 1e-9);
  const goLives = r.sizes.launchesByYear.small.reduce((t, x) => t + x, 0) + r.sizes.launchesByYear.medium.reduce((t, x) => t + x, 0) + r.sizes.launchesByYear.large.reduce((t, x) => t + x, 0);
  assert.equal(goLives, r.signedFirms.filter((f) => f.goLiveMonth <= 60).length);
  // A slower Large onboarding moves revenue later and never adds any.
  const slower = calculate({ ...TIERS, onboardLarge: 12 });
  assert.ok(slower.network.annual[2].revenue <= r.network.annual[2].revenue);
});

test("signings by size are validated: quarters add up to 100%, sizes have terms, timing within the horizon", () => {
  assert.throws(() => validate({ ...TIERS, signQ1: 30 }), /signings by quarter must add up to 100%/);
  assert.throws(() => validate({ ...TIERS, firmSizes: { small: SMALL } }), /no terms for that size/);
  assert.throws(() => validate({ ...TIERS, onboardLarge: 61 }), /Large onboarding and ramp must be 0 to 60 months/);
  assert.throws(() => validate({ ...TIERS, signSmall1: 1.5 }), /signSmall1 must be a whole number/);
  validate(TIERS);
});

test("the result carries revenue by firm size and plan year, adding up to the network's revenue", () => {
  for (const input of [TIERS, syntheticV5, { ...syntheticV5, mixSmall: 30, mixMedium: 50, mixLarge: 20, firmSizes: { small: SMALL, large: LARGE } }]) {
    const r = calculate(input);
    const by = r.sizes.revenueByYear!;
    for (let y = 0; y < 5; y++) {
      const sum = by.small[y] + by.medium[y] + by.large[y];
      assert.ok(Math.abs(sum - r.network.annual[y].revenue) < 1e-6, `year ${y + 1}: ${sum} vs ${r.network.annual[y].revenue}`);
    }
  }
  // All Medium: every dollar is Medium's.
  const m = calculate(syntheticV5).sizes.revenueByYear!;
  assert.ok(m.small.every((v) => v === 0) && m.large.every((v) => v === 0));
  // Signings by size: no revenue for a size before its first go-live.
  const t = calculate(TIERS);
  const firstLarge = Math.min(...t.signedFirms.filter((f) => f.size === "large").map((f) => f.goLiveMonth));
  for (let y = 0; y < Math.floor((firstLarge - 1) / 12); y++) assert.equal(t.sizes.revenueByYear!.large[y], 0);
  assert.ok(t.sizes.revenueByYear!.large[4] > 0);
  // The network output itself is unchanged.
  assert.equal("revenueBySize" in t.network, false);
});
