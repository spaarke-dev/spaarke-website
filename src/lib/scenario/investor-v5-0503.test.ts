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
import { convertedFromV4Fixture, syntheticV5, syntheticV5Catalogue } from "./commercial/fixtures";
import { V5_0503_DEFAULTS, V5_0503_KEYS, type InvestorV5Inputs } from "./commercial/types";
import { ENGINE_RELEASES } from "./versions";
import { parseAssumptionSet } from "./assumption-sets";
import { calculate, migrate, network, upgradeTo0503 } from "./investor-v5";

const near = (x: number, y: number, tol = 1e-6) => Math.abs(x - y) <= tol;

/** The outputs release 05.02 returned, in its order. */
const OUTPUTS_0502 = ["bridge", "member", "workflow", "maturity", "portfolio", "scale", "central", "network", "acquisition", "capacity", "sensitivities", "costNote"] as const;

/** Fields 05.03 added inside a 05.02 output; removed before the digest. */
function as0502(out: ReturnType<typeof calculate>): Record<string, unknown> {
  const picked: Record<string, unknown> = Object.fromEntries(OUTPUTS_0502.map((k) => [k, out[k]]));
  const acq = { ...(picked.acquisition as Record<string, unknown>) };
  delete acq.launchFeasibility;
  picked.acquisition = acq;
  return picked;
}

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

const DIGESTS_0502 = {
  syntheticV5: "1f84ff77dfd8d4e560a023d38a38fb17becaee89b7df690a3a25a8cf532f36cd",
  syntheticV5Catalogue: "19e29af65c06670ddbc039a9b33b45a12baba6e18134e828e5e2ba83142104ce",
  convertedFromV4Fixture: "7a9362e30b52df7f677c63bdc86a7cc6aa835399516df9432a706c94c422c909",
};

const strip0503 = (a: InvestorV5Inputs) => Object.fromEntries(Object.entries(a).filter(([k]) => !(V5_0503_KEYS as readonly string[]).includes(k)));

test("05.03 defaults equal 05.02: every 05.02 output is unchanged", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.03");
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
