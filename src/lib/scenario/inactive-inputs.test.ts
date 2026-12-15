/**
 * Model review 2026-12-15 (F7): every input inactiveInputs() flags really is
 * unread. Changing it, under the modes that flag it, leaves every result the
 * same. Synthetic figures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Key } from "./commercial/types";
import { V5_0505_KEYS, V5_BILLING_KEYS, V5_FLAG_KEYS } from "./commercial/types";
import { calculate } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";

const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

const LEVERS = {
  leverMode: 1,
  operatingSavings: 15,
  capabilityPremium: 5,
  capabilityCostShare: 40,
  transformationReduction: 30,
  transformationMonths: 10,
  ongoingEfficiency: 6,
};
const DERIVED = {
  attorneys: 60,
  revenuePerAttorney: 700,
  directCostShare: 40,
  profitShare: 35,
  transferableShare: 60,
};
const TIERS = {
  ...zeroSign,
  launchDriver: 3,
  signSmall1: 2,
  signSmall2: 3,
  signSmall3: 4,
  signMedium1: 1,
  signMedium2: 2,
  signMedium3: 3,
  signLarge2: 1,
  onboardSmall: 3,
  onboardMedium: 5,
  onboardLarge: 8,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 6,
};
const SIZES = {
  firmSizes: {
    small: { comparableBaseline: 1800, costPersonnel: 900 },
    large: { comparableBaseline: 4600, costPersonnel: 2400 },
  },
};

/** One scenario for each mode the rules read. */
const SCENARIOS: Record<string, InvestorV5Inputs> = {
  "relative basis, launch plan, fixed seed": { ...syntheticV5, fundingMode: 0 },
  "catalog basis": syntheticV5Catalogue,
  "firm mix, auto-sized raise": { ...syntheticV5Mix, fundingMode: 1 },
  "levers, signings by size": { ...syntheticV5, ...LEVERS, ...TIERS, ...SIZES },
  "levers, signings by growth, people-derived spend": {
    ...syntheticV5,
    ...LEVERS,
    ...TIERS,
    ...SIZES,
    ...DERIVED,
    signingsMode: 1,
    growthSmall2: 50,
    growthMedium2: 100,
    growthLarge3: 50,
  },
};

/** A changed value the validator accepts. */
function nudged(a: InvestorV5Inputs, k: InvestorV5Key): Partial<InvestorV5Inputs> {
  const v = a[k];
  if (V5_FLAG_KEYS.includes(k)) return { [k]: 1 - v };
  if (V5_BILLING_KEYS.includes(k)) return { [k]: (v + 1) % 3 };
  // Shares that must sum to 100 move in pairs.
  const group = k.startsWith("signQ")
    ? (["signQ1", "signQ2", "signQ3", "signQ4"] as const)
    : k.startsWith("mix")
      ? (["mixSmall", "mixMedium", "mixLarge"] as const)
      : null;
  if (group) {
    // One point moves between this share and the largest other one (or the next, when this is the largest).
    const other = group.filter((g) => g !== k).sort((x, y) => a[y] - a[x])[0];
    return a[other] >= 1 ? { [k]: v + 1, [other]: a[other] - 1 } : { [k]: v - 1, [other]: a[other] + 1 };
  }
  if (k === "signingsMode") return { [k]: 1 - v };
  return { [k]: v > 50 ? v - 1 : v + 1 };
}

for (const [name, a] of Object.entries(SCENARIOS)) {
  test(`${name}: each input flagged unused leaves every result the same`, () => {
    const base = JSON.stringify(calculate(a));
    const flagged = inactiveInputs(a);
    assert.ok(flagged.size > 0);
    for (const [k, why] of flagged) {
      assert.ok(why.startsWith("Not used"), k);
      assert.equal(JSON.stringify(calculate({ ...a, ...nudged(a, k) })), base, `${k}: ${why}`);
    }
  });
}

test("the flags follow the modes", () => {
  const plain = inactiveInputs(syntheticV5);
  assert.ok(plain.has("operatingSavings"));
  assert.ok(!plain.has("costPersonnel"));
  assert.ok(plain.has("signSmall1"));
  const levers = inactiveInputs(SCENARIOS["levers, signings by size"]);
  assert.match(levers.get("costPersonnel")!, /three levers/);
  assert.ok(!levers.has("operatingSavings"));
  assert.ok(levers.has("launches1"));
  assert.ok(levers.has("growthSmall2"));
  assert.ok(!levers.has("signSmall2"));
  const growth = inactiveInputs(SCENARIOS["levers, signings by growth, people-derived spend"]);
  assert.ok(growth.has("signSmall2"));
  assert.ok(!growth.has("signSmall1"));
  assert.ok(growth.has("comparableBaseline"));
  // The seed inputs stay read under an auto-sized raise, so they are never flagged.
  assert.ok(!inactiveInputs({ ...syntheticV5, fundingMode: 1 }).has("seedAmount"));
});
