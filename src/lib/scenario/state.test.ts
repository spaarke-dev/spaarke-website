import { test } from "node:test";
import assert from "node:assert/strict";
import type { AssumptionSet } from "./assumption-sets";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { axisOf, keysOfAxis } from "./catalog";
import { EMPTY_STATE, applyAxisChange, axisChangeDiff, axisDefaults, resolveInputs, setOverride, stateFromInputs } from "./state";

// Invented values; picks one key the catalog gives each axis.
const pKey = keysOfAxis("profile")[0];
const sKey = keysOfAxis("scenario")[0];
const set = {
  engine: "investor-v5",
  engineVersion: "investor-v5",
  version: "test",
  inputs: syntheticV5,
  profiles: [
    { id: "small", label: "Small", inputs: { [pKey]: syntheticV5[pKey] + 1 } },
    { id: "medium", label: "Medium", inputs: {} },
  ],
  scenarios: [
    { id: "conservative", label: "Conservative", inputs: { [sKey]: syntheticV5[sKey] + 2 } },
    { id: "standard", label: "Standard", inputs: {} },
    { id: "premium", label: "Premium", inputs: { [sKey]: syntheticV5[sKey] + 3 } },
  ],
} as unknown as AssumptionSet<InvestorV5Inputs>;

test("every profile and scenario combination resolves, and the axes do not interfere", () => {
  for (const profile of ["small", "medium", null]) {
    for (const scenario of ["conservative", "standard", "premium", null]) {
      const a = resolveInputs(set, { ...EMPTY_STATE, profile, scenario });
      const p = profile === "small" ? syntheticV5[pKey] + 1 : syntheticV5[pKey];
      const s = scenario === "conservative" ? syntheticV5[sKey] + 2 : scenario === "premium" ? syntheticV5[sKey] + 3 : syntheticV5[sKey];
      assert.equal(a[pKey], p, `${profile}/${scenario} profile key`);
      assert.equal(a[sKey], s, `${profile}/${scenario} scenario key`);
    }
  }
  assert.equal(axisOf(pKey), "profile");
  assert.equal(axisOf(sKey), "scenario");
});

test("Medium with Standard and no overrides equals the set", () => {
  assert.deepEqual(resolveInputs(set, { ...EMPTY_STATE, profile: "medium", scenario: "standard" }), syntheticV5);
});

test("overrides win, and changing a scenario leaves profile inputs untouched", () => {
  let st = applyAxisChange(set, EMPTY_STATE, "profile", "small", false);
  st = setOverride(set, st, pKey, 999);
  st = setOverride(set, st, sKey, 777);
  assert.deepEqual(axisChangeDiff(st, "scenario"), [sKey]);
  const kept = applyAxisChange(set, st, "scenario", "premium", false);
  assert.equal(resolveInputs(set, kept)[sKey], 777);
  const replaced = applyAxisChange(set, st, "scenario", "premium", true);
  assert.equal(resolveInputs(set, replaced)[sKey], syntheticV5[sKey] + 3);
  assert.equal(resolveInputs(set, replaced)[pKey], 999, "profile override untouched");
});

test("setting an input back to its default clears the override", () => {
  const st = setOverride(set, setOverride(set, EMPTY_STATE, sKey, 5), sKey, axisDefaults(set, EMPTY_STATE)[sKey]);
  assert.deepEqual(st.overrides, {});
});

test("a saved scenario from before axes becomes overrides over the selection", () => {
  const inputs = { ...syntheticV5, [sKey]: syntheticV5[sKey] + 3 };
  assert.deepEqual(stateFromInputs(set, inputs, { profile: null, scenario: "premium", investment: null }).overrides, {});
  assert.deepEqual(Object.keys(stateFromInputs(set, inputs).overrides), [sKey]);
});

test("unknown options are refused", () => {
  assert.throws(() => resolveInputs(set, { ...EMPTY_STATE, profile: "huge" }), /Unknown profile/);
  assert.throws(() => applyAxisChange(set, EMPTY_STATE, "investment", "x", false), /Unknown investment/);
});
