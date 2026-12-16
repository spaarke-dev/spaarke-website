/**
 * Engine 05.18 (Builder Step 4): the acquisition pace. A timing profile on the
 * signings or launches. Synthetic figures only: none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0505_KEYS, V5_0518_DEFAULTS, V5_0518_KEYS } from "./commercial/types";
import { calculate, network, paceSeries, signedFirms, upgradeTo0518, validate, withAcquisitionPace } from "./investor-v5";
import { builderFields } from "./builder";
import { ENGINE_RELEASES } from "./versions";

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const sum = (x: readonly number[]) => x.reduce((t, v) => t + v, 0);
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic signings by size (not Spaarke's figures). */
const TIERS: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  launchDriver: 3,
  firmSizes: { small: { comparableBaseline: 1800 }, large: { comparableBaseline: 4600 } },
  signSmall1: 1, signSmall2: 2, signSmall3: 4, signSmall4: 6, signSmall5: 8,
  signMedium1: 2, signMedium2: 3, signMedium3: 5, signMedium4: 7, signMedium5: 9,
  signLarge2: 1, signLarge3: 1, signLarge4: 2, signLarge5: 3,
};
const PLAN: InvestorV5Inputs = { ...syntheticV5, launchDriver: 0, launches1: 2, launches2: 4, launches3: 7, launches4: 10, launches5: 12 };

test("05.18 upgrade: a record without acquisitionPace gets 0, and pace 0 reproduces 05.17 exactly", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.21");
  const old = Object.fromEntries(Object.entries(TIERS).filter(([k]) => !(V5_0518_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0518(old) as InvestorV5Inputs;
  for (const k of V5_0518_KEYS) assert.equal(up[k], V5_0518_DEFAULTS[k], k);
  for (const a of [TIERS, PLAN]) {
    const r = calculate(a);
    const { acquisitionPace, ...rest } = r;
    const zero = { ...calculate({ ...a, acquisitionPace: 0 }) } as Partial<ReturnType<typeof calculate>>;
    delete zero.acquisitionPace;
    assert.equal(digest(rest), digest(zero));
    assert.equal(acquisitionPace.appliedTo, null);
    assert.equal(acquisitionPace.moved, 0);
    assert.deepEqual(acquisitionPace.before, acquisitionPace.after);
  }
});

test("paceSeries: whole firms, the total kept when moving earlier, the overflow reported when moving later", () => {
  assert.deepEqual(paceSeries([2, 4, 7, 10, 12], 0), { years: [2, 4, 7, 10, 12], dropped: 0 });
  const up = paceSeries([2, 4, 7, 10, 12], 25);
  assert.equal(sum(up.years), 35);
  assert.equal(up.dropped, 0);
  assert.deepEqual(up.years, [3, 5, 8, 10, 9]);
  const down = paceSeries([2, 4, 7, 10, 12], -25);
  assert.equal(sum(down.years) + down.dropped, 35);
  assert.equal(down.dropped, 3);
  assert.deepEqual(down.years, [2, 4, 6, 9, 11]);
  for (const p of [-50, -33, -10, 10, 33, 50, 100, -100]) {
    const r = paceSeries([3, 0, 5, 1, 9], p);
    assert.equal(sum(r.years) + r.dropped, 18, String(p));
    assert.ok(r.years.every((x) => Number.isInteger(x) && x >= 0), String(p));
  }
});

test("05.18 signings by size: each size's total is kept, and +p signs earlier, -p later", () => {
  const sizeTotals = (a: InvestorV5Inputs) => ["small", "medium", "large"].map((s) => signedFirms(a).filter((f) => f.size === s).length);
  const meanSign = (a: InvestorV5Inputs) => sum(signedFirms(a).map((f) => f.signMonth)) / signedFirms(a).length;
  const fast = { ...TIERS, acquisitionPace: 30 };
  assert.deepEqual(sizeTotals(fast), sizeTotals(TIERS));
  assert.ok(meanSign(fast) < meanSign(TIERS));
  const slow = { ...TIERS, acquisitionPace: -30 };
  const r = calculate(slow).acquisitionPace;
  assert.equal(r.appliedTo, "signings");
  assert.equal(sum(r.after) + r.dropped, sum(r.before));
  assert.equal(r.totalKept, r.dropped === 0);
  assert.ok(r.dropped > 0 && !r.totalKept);
  const f = calculate(fast).acquisitionPace;
  assert.equal(sum(f.after), sum(f.before));
  assert.ok(f.totalKept && f.moved > 0);
  assert.ok(f.after[0] > f.before[0]);
  // Applying it again changes nothing: the pace is spent once.
  assert.deepEqual(withAcquisitionPace(withAcquisitionPace(fast)), withAcquisitionPace(fast));
});

test("05.18 signings from growth rates: the moved signings stand as entered", () => {
  const g: InvestorV5Inputs = { ...TIERS, signingsMode: 1, growthSmall2: 50, growthSmall3: 50, growthSmall4: 50, growthSmall5: 50 } as InvestorV5Inputs;
  const r = calculate({ ...g, acquisitionPace: 20 }).acquisitionPace;
  assert.equal(sum(r.after), sum(r.before));
  assert.equal(network({ ...g, acquisitionPace: 20 }).rows.length, 60);
});

test("05.18 launch plan: the plan driver moves launches; the funnel driver is not moved", () => {
  const r = calculate({ ...PLAN, acquisitionPace: 25 }).acquisitionPace;
  assert.equal(r.appliedTo, "launches");
  assert.deepEqual(r.before, [2, 4, 7, 10, 12]);
  assert.deepEqual(r.after, [3, 5, 8, 10, 9]);
  assert.ok(sum(network({ ...PLAN, acquisitionPace: 25 }).rows.slice(0, 24).map((x) => x.revenue)) > sum(network(PLAN).rows.slice(0, 24).map((x) => x.revenue)));
  const funnel = { ...PLAN, launchDriver: 1, qualified: 20, designRate: 50, signRate: 40 };
  assert.equal(calculate({ ...funnel, acquisitionPace: 25 }).acquisitionPace.appliedTo, null);
  assert.equal(digest(network({ ...funnel, acquisitionPace: 25 }).rows), digest(network(funnel).rows));
});

test("05.18 feasibility: years over the funnel are flagged, not hidden", () => {
  const withFunnel = { ...TIERS, qualified: 20, designRate: 50, signRate: 50 };
  const r = calculate({ ...withFunnel, acquisitionPace: 50 }).acquisitionPace;
  assert.ok(r.overFunnel.length > 0 && r.infeasible);
  assert.deepEqual(calculate({ ...TIERS, qualified: 0 }).acquisitionPace.overFunnel, [], "no funnel entered, no funnel flag");
});

test("05.18 validation and Builder placement", () => {
  assert.throws(() => calculate({ ...TIERS, acquisitionPace: 101 }), /acquisition pace/);
  assert.doesNotThrow(() => validate({ ...TIERS, acquisitionPace: -40 }));
  const ids = (a: InvestorV5Inputs) => {
    const f = builderFields(4, a, "investor");
    return [...f.decision, ...f.material, ...f.detailed.flatMap((x) => x.entries)].map((e): string => e.id);
  };
  assert.ok(ids(TIERS).includes("acquisitionPace"));
  assert.ok(ids(PLAN).includes("acquisitionPace"));
  assert.ok(!ids({ ...PLAN, launchDriver: 1 }).includes("acquisitionPace"));
});
