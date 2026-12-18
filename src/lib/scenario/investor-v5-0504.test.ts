/**
 * Engine release 05.04: the firm mix, the launch driver and the top-down
 * revenue target. Synthetic fixtures only; never real figures.
 *
 * The first test pins release 05.03: SHA-256 digests of every 05.03 output of
 * calculate() for the three synthetic fixtures, taken from the 05.03 engine
 * (commit f2a71bd) before any 05.04 change. With every 05.04 input at its
 * default the digests must not move; only the new outputs are left out.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { withoutSummaryOutputs } from "./summary-outputs.test-helper";
import { convertedFromV4Fixture, syntheticV5, syntheticV5Catalogue } from "./commercial/fixtures";
import { V5_0504_DEFAULTS, V5_0504_KEYS, type InvestorV5Inputs, type InvestorV5Numbers } from "./commercial/types";
import { ENGINE_RELEASES } from "./versions";
import { parseAssumptionSet } from "./assumption-sets";
import { resolveInputs } from "./state";
import {
  assignSizes,
  calculate,
  expectedSignings,
  launchFeasibility,
  launchPlan,
  launchSchedule,
  migrate,
  network,
  scalePlan,
  solveRevenueTarget,
  topDown,
  upgradeTo0504,
  validate,
} from "./investor-v5";

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

/** The outputs 05.04 added; everything else is a 05.03 output. */
// Release 05.10 added the investor metrics, an additive output.
// Release 05.18 added acquisitionPace, an additive report of what the pace moved.
const NEW_0504 = ["launchPlan", "sizes", "topDown", "signedFirms", "metrics", "acquisitionPace"];
// The pitch exhibits (2026-12-16) added alternatives.variableShares, an output that echoes two inputs; it is left out here.
const withoutAdditions = (out: ReturnType<typeof calculate>) => {
  const alternatives: Partial<typeof out.alternatives> = { ...out.alternatives };
  delete alternatives.variableShares;
  return { ...out, alternatives: alternatives as typeof out.alternatives };
};
const as0503 = (out: ReturnType<typeof calculate>) => Object.fromEntries(Object.entries(withoutSummaryOutputs(withoutAdditions(out))).filter(([k]) => !NEW_0504.includes(k)));

// Model review 2026-12-15: the digests were reset once. On these fixtures an old-versus-new comparison of every output
// changed only the corrected views (portfolio, scale, capacity, tornado) and the funnel and sensitivity fields the review added; the
// helper drops the corrected views, so a digest differing from here on means another figure moved.
const DIGESTS_0503 = {
  syntheticV5: "b54bc247e5e12339760d2627298aabc5dd42ab0dc291110db5f6627b9f3c5f72",
  syntheticV5Catalogue: "6c8bf6ed0a7c701e09e243923639244b8ca608c62b6caa30403f2db484e5a875",
  convertedFromV4Fixture: "a666c9b4a16a9b33e5b10d2dbbccc0684f5227f0c55884d7117c7fcda0d8335a",
};

const strip0504 = (a: InvestorV5Inputs) => Object.fromEntries(Object.entries(a).filter(([k]) => !(V5_0504_KEYS as readonly string[]).includes(k))) as InvestorV5Inputs;

/** Invented Small and Large terms: profile-owned keys only. */
const SMALL: Partial<InvestorV5Numbers> = { comparableBaseline: 1800, costPersonnel: 900, costTechnology: 200, costOther: 150 };
const LARGE: Partial<InvestorV5Numbers> = { comparableBaseline: 4600, costPersonnel: 2400, costTechnology: 500, costOther: 380 };

/** A synthetic plan of 18 launches, no delay, with the per-size terms. */
const PLAN: InvestorV5Inputs = { ...syntheticV5, launches1: 2, launches2: 3, launches3: 4, launches4: 4, launches5: 5, launchDelay: 0, firmSizes: { small: SMALL, large: LARGE } };
const mix = (s: number, m: number, l: number, base: InvestorV5Inputs = PLAN): InvestorV5Inputs => ({ ...base, mixSmall: s, mixMedium: m, mixLarge: l });

// ---------------------------------------------------------------------------
// Parity with 05.03
// ---------------------------------------------------------------------------

test("05.04 defaults equal 05.03: every 05.03 output is unchanged on the synthetic and catalog fixtures", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.24");
  const fixtures = { syntheticV5, syntheticV5Catalogue, convertedFromV4Fixture };
  for (const [name, f] of Object.entries(fixtures)) {
    for (const k of V5_0504_KEYS) assert.equal(f[k], V5_0504_DEFAULTS[k], `${name}.${k} is at its default`);
    const out = calculate(f);
    assert.equal(digest(as0503(out)), DIGESTS_0503[name as keyof typeof DIGESTS_0503], name);
    assert.equal(out.sizes.allMedium, true);
    assert.deepEqual(out.launchPlan.launches, out.launchPlan.plan);
    assert.equal(out.topDown.set, false);
  }
});

test("Medium terms present but unused change nothing: firmSizes with an all-Medium mix equals the 05.03 run", () => {
  const out = calculate({ ...syntheticV5, firmSizes: { small: SMALL, large: LARGE } });
  assert.equal(digest(as0503(out)), DIGESTS_0503.syntheticV5);
});

test("a 05.03 record (none of the 05.04 keys) is upgraded with the defaults; a partial 05.04 record is refused", async () => {
  const old = strip0504(syntheticV5);
  assert.deepEqual(upgradeTo0504(old), { ...V5_0504_DEFAULTS, ...old });
  assert.deepEqual(calculate(old), calculate(syntheticV5));
  assert.throws(() => calculate({ ...old, mixSmall: 0 } as InvestorV5Inputs), /Invalid input: mixMedium/);
  // A saved 05.03 scenario keeps 05.03 results even when the current set has a mix and a driver.
  const baseline: InvestorV5Inputs = { ...mix(70, 25, 5), launchDriver: 1 };
  const m = migrate("investor-v5", old, baseline);
  for (const k of V5_0504_KEYS) assert.equal(m[k], V5_0504_DEFAULTS[k], k);
  assert.deepEqual(m.firmSizes, baseline.firmSizes, "the per-size terms come from the set when the record has none");
  // A 05.04 record keeps its own terms.
  const own = migrate("investor-v5", { ...mix(70, 25, 5), firmSizes: { small: { ...SMALL, costOther: 99 }, large: LARGE } }, baseline);
  assert.equal(own.firmSizes?.small?.costOther, 99);
  const raw = { engine: "investor-v5", engineVersion: "investor-v5", version: "2026-12-13", status: "unreconciled", inputs: old };
  const set = await parseAssumptionSet(raw, "investor-v5");
  for (const k of V5_0504_KEYS) assert.equal((set.inputs as InvestorV5Inputs)[k], V5_0504_DEFAULTS[k], k);
  await assert.rejects(parseAssumptionSet({ ...raw, inputs: { ...old, mixSmall: 0 } }, "investor-v5"), /inputs is missing: mixMedium/);
});

test("a stored set with firm sizes reads back: the parsed set (inputs.firmSizes) parses to the same set", async () => {
  // The upload stores the parsed set, which carries the firm terms in inputs as well (found in UAT, 2026-12-13).
  const raw = {
    engine: "investor-v5",
    engineVersion: "investor-v5",
    version: "2026-12-13",
    status: "unreconciled",
    inputs: { ...syntheticV5 },
    firmSizes: { small: SMALL, large: LARGE },
  };
  const parsed = await parseAssumptionSet(raw, "investor-v5");
  const again = await parseAssumptionSet(JSON.parse(JSON.stringify(parsed)), "investor-v5");
  assert.deepEqual(again, parsed);
  // The two copies must agree.
  const stored = JSON.parse(JSON.stringify(parsed));
  stored.inputs.firmSizes = { small: { ...SMALL, costOther: 1 }, large: LARGE };
  await assert.rejects(parseAssumptionSet(stored, "investor-v5"), /differs/);
});

// ---------------------------------------------------------------------------
// The firm mix
// ---------------------------------------------------------------------------

test("assignment: 18 launches at 70/25/5 come out 13/4/1; the counts stay within one of each share after every cohort", () => {
  const count = (xs: string[]) => ["small", "medium", "large"].map((s) => xs.filter((x) => x === s).length);
  assert.deepEqual(count(assignSizes(18, { small: 70, medium: 25, large: 5 })), [13, 4, 1]);
  assert.deepEqual(count(assignSizes(18, { small: 15, medium: 70, large: 15 })), [3, 12, 3]);
  // 25% of 18 is 4.5 for Small and Medium: the tie goes to Medium.
  assert.deepEqual(count(assignSizes(18, { small: 25, medium: 25, large: 50 })), [4, 5, 9]);
  for (const w of [{ small: 70, medium: 25, large: 5 }, { small: 15, medium: 70, large: 15 }, { small: 25, medium: 25, large: 50 }]) {
    const sizes = assignSizes(60, w);
    for (let n = 1; n <= 60; n++) {
      for (const s of ["small", "medium", "large"] as const) {
        const c = sizes.slice(0, n).filter((x) => x === s).length;
        assert.ok(Math.abs(c - (w[s] * n) / 100) < 1, `${JSON.stringify(w)} after ${n}: ${s}`);
      }
    }
  }
  assert.deepEqual(assignSizes(3, { small: 0, medium: 100, large: 0 }), ["medium", "medium", "medium"]);
});

test("assignment counts per year on a synthetic plan (2, 3, 4, 4, 5 launches)", () => {
  const byYear = (s: number, m: number, l: number) => calculate(mix(s, m, l)).sizes.launchesByYear;
  assert.deepEqual(byYear(70, 25, 5), { small: [1, 3, 2, 3, 4], medium: [1, 0, 1, 1, 1], large: [0, 0, 1, 0, 0] });
  assert.deepEqual(byYear(15, 70, 15), { small: [0, 1, 1, 0, 1], medium: [2, 1, 3, 3, 3], large: [0, 1, 0, 1, 1] });
  assert.deepEqual(byYear(25, 25, 50), { small: [0, 1, 1, 1, 1], medium: [1, 0, 1, 1, 2], large: [1, 2, 2, 2, 2] });
  for (const w of [[70, 25, 5], [15, 70, 15], [25, 25, 50]] as [number, number, number][]) {
    const r = calculate(mix(...w));
    const total = (["small", "medium", "large"] as const).map((s) => r.sizes.launchesByYear[s]);
    r.network.annual.forEach((y, i) => assert.equal(total[0][i] + total[1][i] + total[2][i], y.launches, `year ${i + 1}`));
  }
});

test("100/0/0 equals running every cohort on the small terms", () => {
  const all = calculate(mix(100, 0, 0));
  const resolved = calculate({ ...PLAN, ...SMALL });
  assert.deepEqual(all.network, resolved.network);
  assert.deepEqual(all.bridge, resolved.bridge, "the single-firm outputs are the small firm's");
  assert.deepEqual(all.maturity, resolved.maturity);
  assert.deepEqual(all.sizes.present, ["small"]);
});

test("the network reflects the mix; the single-firm outputs are the weighted firm, each ratio from weighted parts", () => {
  const r = calculate(mix(70, 25, 5));
  const medium = calculate(PLAN);
  assert.notDeepEqual(r.network.annual, medium.network.annual);
  const s = r.sizes.bySize;
  assert.deepEqual(r.sizes.present, ["small", "medium", "large"]);
  const w = (f: (o: NonNullable<typeof s.small>) => number) => 0.7 * f(s.small!) + 0.25 * f(s.medium!) + 0.05 * f(s.large!);
  assert.ok(Math.abs(r.bridge.total - w((o) => o.bridge.total)) < 1e-6);
  assert.ok(Math.abs(r.maturity[0].cost - w((o) => o.maturity[0].cost)) < 1e-6);
  assert.ok(Math.abs(r.maturity[0].margin! - ((r.maturity[0].revenue - r.maturity[0].cost) / r.maturity[0].revenue) * 100) < 1e-9);
  assert.equal(r.alternatives.crossoverGrowth, null, "not meaningful across sizes");
  assert.deepEqual(s.medium!.bridge, medium.bridge, "Medium is the base terms");
});

test("the mix weights must add up to 100, and a size with a share needs its terms", () => {
  assert.throws(() => validate(mix(70, 25, 10)), /The firm mix must add up to 100%: Small, Medium and Large add up to 105%/);
  assert.throws(() => validate(mix(-5, 100, 5)), /Invalid input: mixSmall/);
  assert.throws(() => validate({ ...mix(30, 70, 0), firmSizes: { large: LARGE } }), /gives Small firms 30%, but there are no small firm terms/);
  assert.throws(() => validate({ ...mix(30, 70, 0), firmSizes: { small: {} } }), /no small firm terms/);
});

test("firmSizes allows only firm profile inputs, as numbers, for small and large", () => {
  assert.throws(() => validate({ ...PLAN, firmSizes: { small: { priceAdjustment: 2 } } }), /firmSizes\.small: priceAdjustment is not a firm profile input/);
  assert.throws(() => validate({ ...PLAN, firmSizes: { small: { mixSmall: 2 } } }), /firmSizes\.small: mixSmall is not a firm profile input/);
  assert.throws(() => validate({ ...PLAN, firmSizes: { large: { launches1: 2 } } }), /launches1 is not a firm profile input/);
  assert.throws(() => validate({ ...PLAN, firmSizes: { medium: SMALL } as never }), /firmSizes\.medium is not a firm size/);
  assert.throws(() => validate({ ...PLAN, firmSizes: { small: { costOther: "9" } } as never }), /firmSizes\.small\.costOther must be a number/);
  assert.throws(() => validate({ ...PLAN, firmSizes: { small: { comparableBaseline: -1 } } }), /Small firm terms: Invalid input: comparableBaseline/);
});

test("the set format: firmSizes travels into the inputs; mix options are profile patches; old single-size profiles still work", async () => {
  const raw = {
    engine: "investor-v5",
    engineVersion: "investor-v5",
    version: "2026-12-13",
    status: "unreconciled",
    inputs: syntheticV5,
    firmSizes: { small: SMALL, large: LARGE },
    profiles: [
      { id: "small-focus", label: "Small focus", inputs: { mixSmall: 70, mixMedium: 25, mixLarge: 5 } },
      { id: "medium-focus", label: "Medium focus", inputs: { mixSmall: 15, mixMedium: 70, mixLarge: 15 } },
      { id: "large-focus", label: "Large focus", inputs: { mixSmall: 25, mixMedium: 25, mixLarge: 50 } },
    ],
  };
  const set = await parseAssumptionSet(raw, "investor-v5");
  assert.deepEqual(set.firmSizes, raw.firmSizes);
  const axisSet = set as unknown as Parameters<typeof resolveInputs>[0];
  const inputs = resolveInputs(axisSet, { profile: "small-focus", scenario: null, investment: null, overrides: {} });
  assert.deepEqual(inputs.firmSizes, raw.firmSizes, "resolveInputs copies the terms");
  assert.equal(inputs.mixSmall, 70);
  // The same terms reach the inputs from a client set that carries them only beside the inputs.
  const client = { inputs: syntheticV5, firmSizes: raw.firmSizes, profiles: set.profiles };
  assert.deepEqual(resolveInputs(client, { profile: "small-focus", scenario: null, investment: null, overrides: {} }), inputs);
  await assert.rejects(parseAssumptionSet({ ...raw, firmSizes: { small: { priceAdjustment: 1 } } }, "investor-v5"), /priceAdjustment is not a firm profile input/);
  await assert.rejects(parseAssumptionSet({ ...raw, firmSizes: { large: LARGE } }, "investor-v5"), /profiles small-focus: .*no small firm terms/);
  await assert.rejects(parseAssumptionSet({ ...raw, profiles: [{ id: "x", label: "X", inputs: { firmSizes: {} } }] }, "investor-v5"), /firmSizes belongs to the set/);
  // A set written before the mix: profiles are single-size patches, no firmSizes; every cohort runs on the resolved profile.
  const legacy = { ...raw, firmSizes: undefined, profiles: [{ id: "small", label: "Small", inputs: SMALL }] };
  const old = await parseAssumptionSet(legacy, "investor-v5");
  const oldInputs = resolveInputs(old as unknown as Parameters<typeof resolveInputs>[0], { profile: "small", scenario: null, investment: null, overrides: {} });
  assert.equal(oldInputs.firmSizes, undefined);
  assert.deepEqual(calculate(oldInputs).network, calculate({ ...syntheticV5, ...SMALL }).network);
});

// ---------------------------------------------------------------------------
// The launch driver
// ---------------------------------------------------------------------------

test("funnel-driven: each year launches the whole number of expected signings; the plan is ignored", () => {
  const a: InvestorV5Inputs = { ...PLAN, launchDriver: 1, qualified: 25, designRate: 50, signRate: 30 };
  const signed = expectedSignings(a);
  assert.ok(Math.abs(signed - 3.75) < 1e-9);
  const lp = launchPlan(a);
  assert.equal(lp.driver, "funnel");
  assert.deepEqual(lp.launches, [3, 3, 3, 3, 3]);
  const r = calculate(a);
  assert.deepEqual(r.network.annual.map((y) => y.launches), [3, 3, 3, 3, 3]);
  const otherPlan = calculate({ ...a, launches1: 9, launches2: 0, launches3: 7, launches4: 1, launches5: 2 });
  assert.deepEqual(otherPlan.network, r.network, "the plan does not change a funnel-driven network");
  // Spread like the plan: the same months as a plan of three a year.
  assert.deepEqual(launchSchedule({ ...a, launches1: 3, launches2: 3, launches3: 3, launches4: 3, launches5: 3 }), r.network.rows.flatMap((m) => Array(m.launches).fill(m.month)));
  assert.equal(r.acquisition.launchFeasibility.anyShortfall, false);
});

// ---------------------------------------------------------------------------
// The top-down revenue target
// ---------------------------------------------------------------------------

const revenue5 = (a: InvestorV5Inputs, launches: number[]) =>
  network({ ...a, launches1: launches[0], launches2: launches[1], launches3: launches[2], launches4: launches[3], launches5: launches[4], launchDriver: 0 }).annual[4].revenue;

test("scalePlan keeps the plan's shape with whole firms (largest remainder, ties to the earlier year)", () => {
  assert.deepEqual(scalePlan([2, 3, 4, 4, 5], 18), [2, 3, 4, 4, 5]);
  assert.deepEqual(scalePlan([2, 3, 4, 4, 5], 36), [4, 6, 8, 8, 10]);
  assert.deepEqual(scalePlan([1, 1, 1, 1, 1], 7), [2, 2, 1, 1, 1]);
  assert.deepEqual(scalePlan([0, 2, 0, 2, 0], 5), [0, 3, 0, 2, 0]);
  for (let n = 0; n <= 60; n++) assert.equal(scalePlan([2, 3, 4, 4, 5], n).reduce((s, x) => s + x, 0), n);
});

test("the solver hits the target: Year 5 revenue at or above it, and one firm fewer below it", () => {
  for (const [label, a] of [
    ["all Medium", PLAN],
    ["70/25/5", mix(70, 25, 5)],
  ] as const) {
    const plan5 = revenue5(a, [2, 3, 4, 4, 5]);
    for (const factor of [0.6, 1.4, 2.3]) {
      const target = plan5 * factor;
      const s = solveRevenueTarget(a, target);
      assert.ok(s.reachable, `${label} x${factor}`);
      if (!s.reachable) continue;
      assert.deepEqual(s.launches, scalePlan([2, 3, 4, 4, 5], s.total), "the plan's shape");
      assert.ok(s.revenue5 >= target, `${label} x${factor}: reaches the target`);
      assert.equal(s.revenue5, revenue5(a, s.launches));
      assert.ok(revenue5(a, scalePlan([2, 3, 4, 4, 5], s.total - 1)) < target, `${label} x${factor}: one fewer falls short`);
      assert.equal(s.factor, s.total / 18);
    }
  }
});

test("driver 2: the network runs the solved launches, which carry the firm mix; sensitivities keep them", () => {
  const a: InvestorV5Inputs = { ...mix(70, 25, 5), launchDriver: 2, revenueTarget5: revenue5(mix(70, 25, 5), [2, 3, 4, 4, 5]) * 1.8 };
  const r = calculate(a);
  assert.equal(r.launchPlan.driver, "target");
  assert.ok(r.network.annual[4].revenue >= a.revenueTarget5);
  assert.deepEqual(r.network.annual.map((y) => y.launches), r.launchPlan.launches);
  assert.equal(r.topDown.needed?.reachable, true);
  if (r.topDown.needed?.reachable) assert.deepEqual(r.topDown.needed.launches, r.launchPlan.launches);
  const bySize = r.sizes.launchesByYear;
  r.network.annual.forEach((y, i) => assert.equal(bySize.small[i] + bySize.medium[i] + bySize.large[i], y.launches));
  assert.ok(bySize.small.reduce((s, x) => s + x, 0) > bySize.medium.reduce((s, x) => s + x, 0), "the needed launches carry the same mix");
  assert.deepEqual(network(a), r.network, "network() resolves the same launches");
});

test("the target out of reach is a clear error under driver 2, and a plain state in the cross-check", () => {
  const huge = revenue5(PLAN, [20, 30, 40, 40, 50]) * 10;
  assert.throws(() => calculate({ ...PLAN, launchDriver: 2, revenueTarget5: huge }), /The Year 5 revenue target is out of reach: 180 Firm-MSOs \(ten times the launch plan, at most 1,000\)/);
  assert.throws(() => calculate({ ...PLAN, launchDriver: 2, revenueTarget5: 0 }), /no Year 5 revenue target is entered/);
  assert.throws(() => calculate({ ...PLAN, launchDriver: 2, revenueTarget5: 100, launches1: 0, launches2: 0, launches3: 0, launches4: 0, launches5: 0 }), /the plan needs at least one launch/);
  assert.throws(() => validate({ ...PLAN, launchDriver: 4 }), /launchDriver must be 0/);
  const t = calculate({ ...PLAN, revenueTarget5: huge }).topDown;
  assert.equal(t.set, true);
  assert.deepEqual(t.needed, { reachable: false, cap: 180, capRevenue5: revenue5(PLAN, [20, 30, 40, 40, 50]) });
  assert.equal(t.firmGap, null);
  assert.equal(t.planReachesTarget, false);
});

test("the top-down check: not set at 0; the gap in revenue and firms; the funnel against the needed launches", () => {
  const notSet = calculate(PLAN).topDown;
  assert.deepEqual(
    { set: notSet.set, needed: notSet.needed, gap: notSet.revenueGap, firms: notSet.firmGap, reaches: notSet.planReachesTarget, funnel: notSet.funnel },
    { set: false, needed: null, gap: null, firms: null, reaches: null, funnel: [] },
  );
  const plan5 = revenue5(PLAN, [2, 3, 4, 4, 5]);
  const above = calculate({ ...PLAN, revenueTarget5: plan5 * 1.5 }).topDown;
  assert.equal(above.planReachesTarget, false);
  assert.ok(Math.abs(above.revenueGap! - plan5 * 0.5) < 1e-6);
  assert.equal(above.plan.revenue5, plan5);
  assert.ok(above.needed?.reachable && above.firmGap === above.needed.total - 18 && above.firmGap > 0);
  // The funnel: expected signings of 5 a year (synthetic), against the needed launches after the delay.
  const expected = launchFeasibility({ ...PLAN, ...(above.needed?.reachable ? { launches1: above.needed.launches[0], launches2: above.needed.launches[1], launches3: above.needed.launches[2], launches4: above.needed.launches[3], launches5: above.needed.launches[4] } : {}) });
  assert.deepEqual(above.funnel.map((y) => y.shortfall), expected.years.map((y) => y.shortfall));
  assert.equal(above.anyShortfall, expected.anyShortfall);
  const below = calculate({ ...PLAN, revenueTarget5: plan5 * 0.5 }).topDown;
  assert.equal(below.planReachesTarget, true);
  assert.ok(below.firmGap! < 0);
  // The cross-check reads the plan as entered even when the funnel drives the launches.
  const funnel = topDown({ ...PLAN, launchDriver: 1, revenueTarget5: plan5 });
  assert.equal(funnel.driver, "funnel");
  assert.equal(funnel.plan.revenue5, plan5);
  assert.equal(funnel.firmGap, 0);
});

test("a snapshot of the inputs alone reproduces a firm-mix result: firmSizes is in the input hash", async () => {
  const { makeSnapshot, snapshotInputHash, verifySnapshot } = await import("@/lib/reports/snapshot");
  const a = mix(70, 25, 5);
  const snap = makeSnapshot({ engine: "investor-v5", engineVersion: "investor-v5", inputs: a, outputs: calculate(a) });
  assert.ok(verifySnapshot(JSON.parse(JSON.stringify(snap)), calculate), "the stored inputs recompute the stored outputs");
  assert.notEqual(snapshotInputHash(a), snapshotInputHash({ ...a, firmSizes: { small: { ...SMALL, costOther: 151 }, large: LARGE } }), "the terms are hashed");
  assert.equal(snapshotInputHash(a), snapshotInputHash({ ...a, firmSizes: { large: LARGE, small: SMALL } }), "key order does not matter");
});

test("the weighted firm keeps each row's year as a label", () => {
  const r = calculate(mix(70, 25, 5));
  assert.deepEqual(r.member.map((y) => y.year), [1, 2, 3, 4, 5]);
  assert.deepEqual(r.maturity.map((y) => y.year), [1, 2, 3, 4, 5]);
  assert.deepEqual(r.alternatives.years.map((y) => y.year), [1, 2, 3, 4, 5]);
});
