import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { SIGN_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { launchMode, signedMix, signingsBySize, toBottomUp, toTopDown } from "./launch-mode";

/** Invented signings and terms (not Spaarke's figures). */
const TERMS = { small: { comparableBaseline: 1000 }, large: { comparableBaseline: 5000 } };
const signings = (small: number[], medium: number[], large: number[]) =>
  Object.fromEntries([...SIGN_KEYS.small.map((k, i) => [k, small[i]]), ...SIGN_KEYS.medium.map((k, i) => [k, medium[i]]), ...SIGN_KEYS.large.map((k, i) => [k, large[i]])]);
const BOTTOM: InvestorV5Inputs = { ...syntheticV5, launchDriver: 3, firmSizes: TERMS, mixSmall: 0, mixMedium: 100, mixLarge: 0, ...signings([1, 1, 2, 2, 4], [1, 2, 3, 4, 5], [0, 1, 1, 1, 2]) };

test("the mode follows the launch driver: signings by firm size is bottom up, the rest top down", () => {
  assert.equal(launchMode({ launchDriver: 3 }), "bottom-up");
  for (const d of [0, 1, 2]) assert.equal(launchMode({ launchDriver: d }), "top-down");
});

test("the signed mix is each size's share of all signings, not the stored mix", () => {
  assert.deepEqual(signingsBySize(BOTTOM), { small: 10, medium: 15, large: 5, total: 30 });
  const mix = signedMix(BOTTOM)!;
  assert.ok(Math.abs(mix.small - 100 / 3) < 1e-9 && Math.abs(mix.medium - 50) < 1e-9 && Math.abs(mix.large - 100 / 6) < 1e-9);
  assert.equal(signedMix({ ...BOTTOM, ...signings([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]) }), null);
});

test("the engine weights the sizes as signed under bottom up, whatever the stored mix says", () => {
  const w = calculate(BOTTOM).sizes.weights;
  const mix = signedMix(BOTTOM)!;
  assert.ok(Math.abs(w.small - mix.small) < 1e-9 && Math.abs(w.large - mix.large) < 1e-9);
});

test("top down takes the signings by year as its plan and their shares as its mix", () => {
  const t = toTopDown(BOTTOM);
  assert.equal(t.launchDriver, 0);
  assert.deepEqual([t.launches1, t.launches2, t.launches3, t.launches4, t.launches5], [2, 4, 6, 7, 11]);
  assert.deepEqual([t.mixSmall, t.mixMedium, t.mixLarge], [33.3, 50, 16.7]);
  assert.doesNotThrow(() => calculate(t));
  assert.equal(toTopDown(t), t, "already top down: unchanged");
});

test("bottom up keeps signings already set, and otherwise splits the plan by the mix", () => {
  const kept = toBottomUp({ ...BOTTOM, launchDriver: 0 });
  assert.equal(kept.launchDriver, 3);
  assert.deepEqual(signingsBySize(kept), signingsBySize(BOTTOM));
  const none = { ...syntheticV5, launchDriver: 0, firmSizes: TERMS, mixSmall: 25, mixMedium: 50, mixLarge: 25, launches1: 4, launches2: 8, launches3: 0, launches4: 2, launches5: 10, ...signings([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]) };
  const b = toBottomUp(none);
  assert.deepEqual(SIGN_KEYS.small.map((k) => b[k]), [1, 2, 0, 1, 3]);
  assert.deepEqual(SIGN_KEYS.large.map((k) => b[k]), [1, 2, 0, 1, 3]);
  assert.deepEqual(SIGN_KEYS.medium.map((k) => b[k]), [2, 4, 0, 0, 4]);
  assert.deepEqual([b.mixSmall, b.mixMedium, b.mixLarge], [29.2, 41.6, 29.2], "the stored mix follows the signings");
  assert.doesNotThrow(() => calculate(b));
  // A size without its own terms is signed as Medium.
  const noTerms = toBottomUp({ ...none, firmSizes: undefined });
  assert.deepEqual(signingsBySize(noTerms), { small: 0, medium: 24, large: 0, total: 24 });
  assert.doesNotThrow(() => calculate(noTerms));
});
