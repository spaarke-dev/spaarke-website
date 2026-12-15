import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0507_DEFAULTS, V5_0507_KEYS } from "./commercial/types";
import { calculate, derivedProfile, network, sizeInputs, upgradeTo0507, validate, withDerivedProfile } from "./investor-v5";
import { builderFields } from "./builder";
import { CATALOG } from "./catalog";

/** Synthetic cost structure (not Spaarke's figures): 20 attorneys at 500K, direct 35%, profit 35%, 60% of overhead transferable. */
const DERIVED: Partial<InvestorV5Numbers> = { attorneys: 20, revenuePerAttorney: 500, directCostShare: 35, profitShare: 35, transferableShare: 60 };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("05.07 defaults: an older record gets each new key at 0, and the result is unchanged", () => {
  const stripped = Object.fromEntries(Object.entries(syntheticV5).filter(([k]) => !(V5_0507_KEYS as readonly string[]).includes(k)));
  assert.deepEqual(
    Object.fromEntries(V5_0507_KEYS.map((k) => [k, (upgradeTo0507(stripped) as Record<string, number>)[k]])),
    { ...V5_0507_DEFAULTS },
  );
  assert.deepEqual(calculate(stripped as InvestorV5Inputs), calculate(syntheticV5));
  assert.equal(withDerivedProfile(syntheticV5), syntheticV5);
});

test("05.07: revenue, partner profit and the comparable baseline are derived from attorneys and the cost shares", () => {
  const d = derivedProfile(DERIVED)!;
  close(d.firmRevenue, 10000);
  close(d.partnerProfit, 3500);
  // Overhead is the residual: 10000 x (100 - 35 - 35)% = 3000; 60% of it transfers.
  close(d.comparableBaseline, 1800);
  const a: InvestorV5Inputs = { ...syntheticV5, ...DERIVED, firmRevenue: 1, partnerProfit: 1, comparableBaseline: 1 };
  const r = calculate(a);
  close(r.bridge.comparableBaseline, 1800);
  assert.deepEqual(r, calculate({ ...syntheticV5, ...DERIVED, ...d }));
  assert.equal(derivedProfile({ ...DERIVED, attorneys: 0 }), null);
});

test("05.07: each firm size derives its own profile, and launch costs use it", () => {
  const a: InvestorV5Inputs = {
    ...syntheticV5,
    ...DERIVED,
    mixSmall: 50,
    mixMedium: 50,
    mixLarge: 0,
    launchShareSmall: 10,
    launchShareMedium: 0,
    firmSizes: { small: { attorneys: 8, comparableBaseline: 99999 } },
  };
  const small = sizeInputs(withDerivedProfile(a), "small");
  close(small.firmRevenue, 4000);
  close(small.comparableBaseline, 720);
  close(sizeInputs(a, "small").comparableBaseline, 720);
  const r = calculate(a);
  close(r.sizes.bySize.small!.bridge.comparableBaseline, 720);
  close(r.sizes.bySize.medium!.bridge.comparableBaseline, 1800);
  const noShare = network({ ...a, launchShareSmall: 0 }).annual.reduce((s, y) => s + y.launchExpense, 0);
  const withShare = network(a).annual.reduce((s, y) => s + y.launchExpense, 0);
  const smallLaunches = r.sizes.launchesByYear.small.reduce((s, n) => s + n, 0);
  assert.ok(smallLaunches > 0);
  close(withShare - noShare, smallLaunches * 72);
  // Idempotent.
  assert.deepEqual(withDerivedProfile(withDerivedProfile(a)), withDerivedProfile(a));
});

test("05.07 validation: the cost shares must leave overhead and a positive revenue", () => {
  assert.throws(() => validate({ ...syntheticV5, ...DERIVED, profitShare: 65 }), /below 100% of revenue/);
  assert.throws(() => validate({ ...syntheticV5, ...DERIVED, revenuePerAttorney: 0 }), /Revenue per attorney/);
  assert.throws(() => validate({ ...syntheticV5, ...DERIVED, transferableShare: 0 }), /transferable share/);
  assert.throws(() => validate({ ...syntheticV5, ...DERIVED, directCostShare: 70 }), /below 100% of revenue/);
  assert.throws(() => validate({ ...syntheticV5, mixSmall: 50, mixMedium: 50, firmSizes: { small: { ...DERIVED, profitShare: 70 } } }), /Small firm terms: Direct costs/);
  assert.doesNotThrow(() => validate({ ...syntheticV5, ...DERIVED }));
});

test("05.07: the cost structure is never in the Builder", () => {
  const ids = new Set<string>(V5_0507_KEYS);
  assert.ok(CATALOG.filter((e) => ids.has(e.id)).every((e) => e.builder.hidden && e.axis === "profile"));
  for (const stage of [1, 2, 3, 4, 5, 6]) {
    const f = builderFields(stage, { ...syntheticV5, ...DERIVED }, "staff");
    const shown = [...f.decision, ...f.material, ...f.detailed.flatMap((g) => g.entries)].map((e) => e.id);
    assert.ok(!shown.some((k) => ids.has(k)), `stage ${stage}`);
  }
});
