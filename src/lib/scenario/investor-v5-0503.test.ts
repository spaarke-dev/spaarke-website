/**
 * Engine release 05.03 (BP-03 tasks 020 to 024). Synthetic fixtures only.
 *
 * The first test pins release 05.02: SHA-256 digests of every 05.02 output of
 * calculate() for the three synthetic fixtures, taken from the 05.02 engine
 * before any 05.03 change. With every 05.03 input at its default the digests
 * must not move.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { withoutSummaryOutputs } from "./summary-outputs.test-helper";
import { convertedFromV4Fixture, syntheticV5, syntheticV5Catalogue } from "./commercial/fixtures";
import { V5_0503_DEFAULTS, V5_0503_KEYS, type InvestorV5Inputs } from "./commercial/types";
import { ENGINE_RELEASES } from "./versions";
import { parseAssumptionSet } from "./assumption-sets";
import {
  acquisition,
  calculate,
  COMBINED_DOWNSIDE_LABEL,
  contractedFee,
  crossoverGrowth,
  member,
  memberAlternatives,
  launchFeasibility,
  migrate,
  network,
  sensitivities,
  sensitivityCases,
  stopMonthFor,
  tornado,
  upgradeTo0503,
} from "./investor-v5";

const near = (x: number, y: number, tol = 1e-6) => Math.abs(x - y) <= tol;

/** The outputs release 05.02 returned, in its order. */
const OUTPUTS_0502 = ["bridge", "member", "workflow", "maturity", "portfolio", "scale", "central", "network", "acquisition", "capacity", "sensitivities", "costNote"] as const;

/** Fields 05.03 added inside a 05.02 output; removed before the digest. */
function as0502(full: ReturnType<typeof calculate>): Record<string, unknown> {
  const out = withoutSummaryOutputs(full);
  const picked: Record<string, unknown> = Object.fromEntries(OUTPUTS_0502.map((k) => [k, out[k]]));
  const acq = { ...(picked.acquisition as Record<string, unknown>) };
  delete acq.launchFeasibility;
  picked.acquisition = acq;
  return picked;
}

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

// Model review 2026-12-15: the digests were reset once. On these fixtures an old-versus-new comparison of every output
// changed only the corrected views (portfolio, scale, capacity, tornado) and the funnel and sensitivity fields the review added; the
// helper drops the corrected views, so a digest differing from here on means another figure moved.
const DIGESTS_0502 = {
  syntheticV5: "69ff8144147703102b79e3bfa77aa0af0360779f792fc85b50693087311d993c",
  syntheticV5Catalogue: "3f83fb249061b4b7ec34e4e87e87bcbfbbc97620a9d5f55ff5916c93f63a91c6",
  convertedFromV4Fixture: "1573bc09225197812fb0ebcdbaf4c2c476b78315b1ea9a07607c36564c887df5",
};

const strip0503 = (a: InvestorV5Inputs) => Object.fromEntries(Object.entries(a).filter(([k]) => !(V5_0503_KEYS as readonly string[]).includes(k)));

test("05.03 defaults equal 05.02: every 05.02 output is unchanged", () => {
  // Release 05.04 since 2026-12-13; with every 05.03 and 05.04 input at its default the 05.02 outputs still hold.
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.24");
  const fixtures = { syntheticV5, syntheticV5Catalogue, convertedFromV4Fixture };
  for (const [name, f] of Object.entries(fixtures)) {
    for (const k of V5_0503_KEYS) assert.equal(f[k], V5_0503_DEFAULTS[k], `${name}.${k} is at its default`);
    assert.equal(digest(as0502(calculate(f))), DIGESTS_0502[name as keyof typeof DIGESTS_0502], name);
  }
});

test("migrate upgrades a 05.02 record by filling the 05.03 defaults explicitly", () => {
  // A baseline whose 05.03 values are not the defaults: a 05.02 record must not pick them up.
  const baseline: InvestorV5Inputs = { ...syntheticV5, exitAfterMonths: 24, buildIncremental: 300 };
  const old = strip0503({ ...syntheticV5, priceAdjustment: 5 });
  const m = migrate("investor-v5", old, baseline);
  for (const k of V5_0503_KEYS) assert.equal(m[k], V5_0503_DEFAULTS[k], k);
  assert.equal(m.priceAdjustment, 5);
  // A 05.03 record keeps its values and merges over the baseline as before.
  const current = migrate("investor-v5", { exitAfterMonths: 36 }, baseline);
  assert.equal(current.exitAfterMonths, 36);
  assert.equal(current.buildIncremental, 300);
  assert.equal(upgradeTo0503(null), null);
});

test("the engine reads a 05.02 record through the same upgrade; a partial 05.03 record is refused", () => {
  const old = strip0503(syntheticV5Catalogue) as InvestorV5Inputs;
  assert.deepEqual(network(old), network(syntheticV5Catalogue));
  assert.deepEqual(calculate(old), calculate(syntheticV5Catalogue));
  assert.throws(() => calculate({ ...old, exitAfterMonths: 12 } as InvestorV5Inputs), /Invalid input: targetVcpMode/);
});

test("a set written for 05.02 loads with the 05.03 defaults; a partial 05.03 set is refused", async () => {
  const raw = { engine: "investor-v5", engineVersion: "investor-v5", version: "2026-12-13", status: "unreconciled", inputs: strip0503(syntheticV5) };
  const set = await parseAssumptionSet(raw, "investor-v5");
  for (const k of V5_0503_KEYS) assert.equal((set.inputs as InvestorV5Inputs)[k], V5_0503_DEFAULTS[k], k);
  const partial = { ...raw, inputs: { ...strip0503(syntheticV5), targetVcp: 4 } };
  await assert.rejects(parseAssumptionSet(partial, "investor-v5"), /inputs is missing: targetVcpMode/);
});

// ---------------------------------------------------------------------------
// Task 020: profiles per cohort
// ---------------------------------------------------------------------------

/** Two invented firm profiles: profile-owned fee and cost terms only. */
const SMALL: Partial<InvestorV5Inputs> = { comparableBaseline: 1800, costPersonnel: 900, costTechnology: 200, costOther: 150 };
const LARGE: Partial<InvestorV5Inputs> = { comparableBaseline: 4600, costPersonnel: 2400, costTechnology: 500, costOther: 380 };

const MEASURES = ["revenue", "delivery", "billed", "collected", "gross", "receivables", "contractAssets", "contractLiabilities", "contractedFees", "exitFees"] as const;

test("profiles per cohort: no hook, or a hook returning nothing, equals the plain run", () => {
  const plain = network(syntheticV5);
  assert.deepEqual(network(syntheticV5, {}), plain);
  assert.deepEqual(network(syntheticV5, { cohortProfiles: () => undefined }), plain);
  assert.deepEqual(network(syntheticV5, { cohortProfiles: () => ({}) }), plain);
});

test("profiles per cohort: one profile for every cohort equals the scenario resolved with that profile (M4)", () => {
  const hooked = network(syntheticV5, { cohortProfiles: () => SMALL });
  const resolved = network({ ...syntheticV5, ...SMALL });
  assert.deepEqual(hooked, resolved);
});

test("profiles per cohort: two cohorts on different terms sum to their separate runs", () => {
  // Cohort contributions are additive: (odd on SMALL, even on LARGE) + (odd on LARGE, even on SMALL)
  // equals (all SMALL) + (all LARGE), month by month.
  const a = { ...syntheticV5, collectionLag: 1, baseBilling: 2 };
  const mixA = network(a, { cohortProfiles: (c) => (c % 2 ? SMALL : LARGE) }).rows;
  const mixB = network(a, { cohortProfiles: (c) => (c % 2 ? LARGE : SMALL) }).rows;
  const allS = network(a, { cohortProfiles: () => SMALL }).rows;
  const allL = network(a, { cohortProfiles: () => LARGE }).rows;
  let differs = false;
  for (let i = 0; i < 60; i++) {
    for (const m of MEASURES) {
      assert.ok(near(mixA[i][m] + mixB[i][m], allS[i][m] + allL[i][m]), `month ${i + 1} ${m}`);
      if (!near(mixA[i][m], allS[i][m])) differs = true;
    }
  }
  assert.ok(differs, "the mixed run differs from a single profile");
});

test("profiles per cohort: only profile-owned inputs may change for a cohort", () => {
  assert.throws(() => network(syntheticV5, { cohortProfiles: () => ({ priceAdjustment: 2 }) }), /Cohort 1: priceAdjustment is not a profile input/);
  assert.throws(() => network(syntheticV5, { cohortProfiles: () => ({ comparableBaseline: -1 }) }), /Invalid input: comparableBaseline/);
});

// ---------------------------------------------------------------------------
// Task 021: catalog pricing with a target VCP
// ---------------------------------------------------------------------------

test("target VCP: the base fee initializes from the baseline less the other components, and VCP equals the target", () => {
  // Invented quote: baseline 3200, options 140, overage (230 − 200) × $12 × 12 = 4.32, dedicated 120 × 1.2 = 144.
  const a: InvestorV5Inputs = { ...syntheticV5Catalogue, targetVcpMode: 1, targetVcp: 6 };
  const bridge = calculate(a).bridge;
  // 3200 × 1.06 = 3392; 3392 − 140 − 4.32 − 144 = 3103.68
  assert.ok(near(bridge.base, 3103.68), "base");
  assert.ok(near(bridge.options, 140) && near(bridge.overage, 4.32) && near(bridge.dedicated, 144), "the other components as quoted");
  assert.ok(near(bridge.total, 3392), "total");
  assert.ok(near(bridge.vcp, 192), "VCP K");
  assert.ok(near(bridge.vcpPercent!, 6), "VCP equals the target");
  const year1 = calculate(a).maturity[0];
  assert.ok(near(year1.contribution, year1.revenue - year1.cost - a.incrementalOverhead), "contribution follows from price and the planned cost");
  // Reimbursables and credits are in the bridge too, so VCP still meets the target.
  const withPass = calculate({ ...a, reimbursables: 50, credits: 30 }).bridge;
  assert.ok(near(withPass.base, 3103.68 - 50 + 30) && near(withPass.vcpPercent!, 6));
});

test("target VCP: a direct quote keeps 05.02 behavior, and the relative basis ignores the target", () => {
  const direct = { ...syntheticV5Catalogue, targetVcp: 25 };
  assert.deepEqual(calculate(direct).bridge, calculate(syntheticV5Catalogue).bridge, "targetVcpMode 0 is the direct quote");
  const relative = { ...syntheticV5, targetVcpMode: 1, targetVcp: 25 };
  assert.deepEqual(calculate(relative).bridge, calculate(syntheticV5).bridge, "relative basis still works on the price adjustment");
});

test("target VCP: a price change leaves every cost output unchanged", () => {
  const low = calculate({ ...syntheticV5Catalogue, targetVcpMode: 1, targetVcp: -5 });
  const high = calculate({ ...syntheticV5Catalogue, targetVcpMode: 1, targetVcp: 15 });
  assert.ok(high.bridge.total > low.bridge.total, "the price moved");
  assert.deepEqual(high.network.rows.map((r) => r.costs), low.network.rows.map((r) => r.costs));
  assert.deepEqual(high.network.rows.map((r) => r.delivery), low.network.rows.map((r) => r.delivery));
  assert.deepEqual(high.network.annual.map((y) => y.costs), low.network.annual.map((y) => y.costs));
  assert.deepEqual(high.maturity.map((y) => [y.cost, y.costByClass]), low.maturity.map((y) => [y.cost, y.costByClass]));
  assert.deepEqual(high.central, low.central);
});

test("target VCP: a target below the other components is refused, never a negative base", () => {
  assert.throws(() => calculate({ ...syntheticV5Catalogue, targetVcpMode: 1, targetVcp: -96 }), /target VCP is below the quote's other components/);
});

// ---------------------------------------------------------------------------
// Task 022: attrition and funnel feasibility
// ---------------------------------------------------------------------------

const ONE_LAUNCH = { launches1: 1, launches2: 0, launches3: 0, launches4: 0, launches5: 0, launchDelay: 0 };

test("attrition: a cohort exits after its months live; fees and cost stop, billed revenue is still collected", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, ...ONE_LAUNCH, collectionLag: 2, exitAfterMonths: 6 };
  // One launch in Year 1 lands in month 12; six months live is months 12 to 17.
  assert.equal(stopMonthFor(a, 12), 17);
  assert.equal(stopMonthFor({ exitAfterMonths: 0 }, 12), null, "0 means no exits");
  const rows = network(a).rows;
  assert.deepEqual(rows.map((r) => r.live).slice(10, 19), [0, 1, 1, 1, 1, 1, 1, 0, 0]);
  assert.ok(rows[16].revenue > 0 && rows[17].revenue === 0 && rows[17].delivery === 0, "no fee or cost after the exit");
  assert.ok(near(rows[18].collected, rows[16].revenue), "the last earned month is collected after the lag");
  const total = (x: InvestorV5Inputs) => network(x).rows.reduce((t, r) => t + r.revenue, 0);
  assert.ok(total(a) < total({ ...a, exitAfterMonths: 0 }), "attrition lowers revenue");
});

test("attrition: zero equals 05.02, and exits past month 60 change nothing", () => {
  assert.deepEqual(network({ ...syntheticV5, exitAfterMonths: 0 }), network(syntheticV5));
  const late = { ...syntheticV5, ...ONE_LAUNCH, launches5: 0 };
  assert.deepEqual(network({ ...late, exitAfterMonths: 60 }).rows.map((r) => r.revenue), network(late).rows.map((r) => r.revenue));
  assert.throws(() => network({ ...syntheticV5, exitAfterMonths: 61 }), /Months before exit/);
  assert.throws(() => network({ ...syntheticV5, exitAfterMonths: 2.5 }), /exitAfterMonths must be a whole number/);
});

test("funnel feasibility: planned launches by year against expected signings, flagged on a short funnel", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, launches1: 2, launches2: 3, launches3: 0, launches4: 0, launches5: 0, launchDelay: 0, qualified: 10, designRate: 50, signRate: 50 };
  // 10 × 50% × 50% = 2.5 expected signings a year.
  const f = acquisition(a).launchFeasibility;
  assert.deepEqual(f.years.map((y) => y.planned), [2, 3, 0, 0, 0]);
  assert.ok(f.years.every((y) => near(y.expectedSigned, 2.5)));
  assert.deepEqual(f.years.map((y) => y.shortfall), [false, true, false, false, false]);
  assert.equal(f.anyShortfall, true);
  assert.equal(f.beyondHorizon, 0);
});

test("funnel feasibility: delayed launches cross years, and the check never changes launches", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, launches1: 2, launches2: 0, launches3: 0, launches4: 0, launches5: 1, launchDelay: 3 };
  // Year 1 launches fall in months 6 and 12; three months later they are months 9 and 15. Year 5's lands in month 63.
  const f = launchFeasibility(a);
  assert.deepEqual(f.years.map((y) => y.planned), [1, 1, 0, 0, 0]);
  assert.equal(f.beyondHorizon, 1);
  const short = { ...a, qualified: 0 };
  assert.equal(launchFeasibility(short).anyShortfall, true);
  assert.deepEqual(network(short).rows.map((r) => r.launches), network(a).rows.map((r) => r.launches));
});

// ---------------------------------------------------------------------------
// Task 023: ranked tornado and combined downside
// ---------------------------------------------------------------------------

test("tornado: the cases ranked by the absolute change in the 60-month funding need, ties in case order", () => {
  const a = { ...syntheticV5, costDecline: 4 };
  const rows = sensitivities(a);
  const t = tornado(a);
  assert.equal(t.measure, "fundingNeed60");
  assert.deepEqual(sensitivityCases(a).map(([l]) => l), rows.map((r) => r.label), "the case list and order are unchanged");
  assert.equal(t.ranked.length, rows.length);
  assert.deepEqual([...t.ranked.map((r) => r.caseIndex)].sort((x, y) => x - y), rows.map((_, i) => i), "each case once");
  for (let i = 1; i < t.ranked.length; i++) {
    const [p, q] = [t.ranked[i - 1], t.ranked[i]];
    assert.ok(Math.abs(p.needDelta) > Math.abs(q.needDelta) || (Math.abs(p.needDelta) === Math.abs(q.needDelta) && p.caseIndex < q.caseIndex), `rank ${i}`);
  }
  for (const r of t.ranked) assert.deepEqual({ ...rows[r.caseIndex], rank: r.rank, caseIndex: r.caseIndex }, r, "rows carried as they are");
  assert.deepEqual(tornado(a), t, "stable");
  assert.deepEqual(calculate(a).tornado, t, "calculate reuses the same rows");
});

test("tornado: ties keep the case order", () => {
  const rows = [
    { label: "x", troughCash: 0, firstBreachMonth: null, gapToZero: 0, autoRaise24: 0, autoRaiseDelta: 0, firstSustainedPositiveMonth: null, fundingNeed60: 0, needDelta: 5, troughMonth: 1, autoRaise60: 0 },
    { label: "y", troughCash: 0, firstBreachMonth: null, gapToZero: 0, autoRaise24: 0, autoRaiseDelta: 0, firstSustainedPositiveMonth: null, fundingNeed60: 0, needDelta: -9, troughMonth: 1, autoRaise60: 0 },
    { label: "z", troughCash: 0, firstBreachMonth: null, gapToZero: 0, autoRaise24: 0, autoRaiseDelta: 0, firstSustainedPositiveMonth: null, fundingNeed60: 0, needDelta: -5, troughMonth: 1, autoRaise60: 0 },
  ];
  assert.deepEqual(tornado(syntheticV5, rows).ranked.map((r) => r.label), ["y", "x", "z"]);
});

test("tornado: the combined downside applies every case at once on the same seed", () => {
  const a = { ...syntheticV5, costDecline: 4 };
  const t = tornado(a);
  const patch = Object.assign({}, ...sensitivityCases(a).map(([, p]) => p));
  const f = network({ ...a, ...patch }).funding;
  assert.equal(t.combined.label, COMBINED_DOWNSIDE_LABEL);
  assert.equal(t.combined.troughCash, f.troughCash);
  assert.equal(t.combined.autoRaiseDelta, f.autoRaise24 - network(a).funding.autoRaise24);
  assert.equal(f.seedAmount, a.seedAmount, "the same seed");
  const worst = Math.max(...t.ranked.map((r) => r.needDelta));
  assert.ok(t.combined.needDelta >= worst, "together at least as severe as the worst single case");
});

// ---------------------------------------------------------------------------
// Task 024: member alternatives
// ---------------------------------------------------------------------------

test("member alternatives: defaults are not entered and add nothing", () => {
  const x = memberAlternatives(syntheticV5);
  const m = member(syntheticV5);
  assert.deepEqual(x.entered, { internalBuild: false, transition: false, newService: false, marginGain: false, variableShares: false });
  assert.deepEqual(x.years.map((y) => y.internalBuild), x.years.map((y) => y.statusQuo), "no build entered: the build is today's spend");
  assert.deepEqual(x.years.map((y) => y.mlo), m.map((r) => r.fee), "no transition entered: the MLO is its fee");
  assert.equal(x.crossoverGrowth, null);
  for (const [i, b] of x.netCapabilityBenefit.entries()) {
    assert.equal(b.newContribution, 0);
    assert.equal(b.realizedMarginGain, 0);
    assert.equal(b.avoidedSpend, m[i].capabilityDividend, "the Capability Dividend as entered, nothing added");
    assert.ok(near(b.net, m[i].capabilityDividend - m[i].vcp));
  }
});

test("member alternatives: five-year internal build, MLO and status quo with entered values", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, baselineGrowth: 0, buildUpfront: 1500, buildIncremental: 400, transitionCost: 250 };
  const x = memberAlternatives(a);
  const fee = member(a).map((r) => r.fee);
  const B = a.comparableBaseline;
  assert.deepEqual(x.entered.internalBuild && x.entered.transition, true);
  assert.ok(near(x.years[0].internalBuild, B + 400 + 1500) && near(x.years[1].internalBuild, B + 400), "upfront in year 1 only");
  assert.ok(near(x.years[0].mlo, fee[0] + 250) && near(x.years[4].mlo, fee[4]), "transition in year 1 only");
  assert.ok(near(x.totals.statusQuo, 5 * B));
  assert.ok(near(x.totals.internalBuild, 5 * B + 5 * 400 + 1500));
  assert.ok(near(x.totals.mlo, fee.reduce((t, f) => t + f, 0) + 250));
});

test("member alternatives: the scale crossover only when meaningful", () => {
  // F 3300, B 3000, v 60%, w 20%: (3300 − 3000) / (3000 × 0.6 − 3300 × 0.2) = 300 / 1140 = 26.3158%.
  assert.ok(near(crossoverGrowth(3300, 3000, 60, 20)!, (300 / 1140) * 100));
  assert.equal(crossoverGrowth(3300, 3000, 20, 60), null, "denominator not above zero");
  assert.equal(crossoverGrowth(3300, 3000, 0, 0), null, "shares not entered");
  assert.equal(crossoverGrowth(6000, 3000, 60, 20), null, "above 100%");
  assert.equal(crossoverGrowth(2800, 3000, 60, 20), null, "below 0%: the MLO already costs less");
  assert.equal(crossoverGrowth(3000, 3000, 60, 20), 0);
  // Through the engine: syntheticV5's fee is the baseline × 1.08. Since 05.24 the fee grows by the pass-through.
  const a: InvestorV5Inputs = { ...syntheticV5, variableShareBaseline: 60, variableShareMlo: 20, growthPassThrough: 20 };
  const F = contractedFee(a);
  const B = a.comparableBaseline;
  assert.ok(near(memberAlternatives(a).crossoverGrowth!, ((F - B) / (B * 0.6 - F * 0.2)) * 100));
});

test("member alternatives: net capability benefit by formula, with no overlap from the internal build", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, newServiceRevenue: 800, newServiceMargin: 35, realizedMarginGain: 120 };
  const m = member(a);
  const x = memberAlternatives(a);
  for (const [i, b] of x.netCapabilityBenefit.entries()) {
    assert.ok(near(b.newContribution, 280), "800 × 35%");
    assert.ok(near(b.incrementalMloCost, m[i].fee - m[i].baseline));
    assert.ok(near(b.net, 280 + 120 + a.avoidedInvestment - (m[i].fee - m[i].baseline)));
  }
  const withBuild = memberAlternatives({ ...a, buildUpfront: 2000, buildIncremental: 600 });
  assert.deepEqual(withBuild.netCapabilityBenefit, x.netCapabilityBenefit, "the build never adds to avoided spend");
  assert.deepEqual(member({ ...a, buildIncremental: 600 }), member(a), "nor to the Capability Dividend");
  assert.throws(() => memberAlternatives({ ...a, newServiceMargin: 120 }), /newServiceMargin exceeds 100%/);
});
