import { test } from "node:test";
import assert from "node:assert/strict";
import { INVESTOR_V5_KEYS, V5_BILLING_KEYS, V5_FLAG_KEYS } from "./commercial/types";
import { syntheticV5 } from "./commercial/fixtures";
import { CATALOG, REPORT_IDS, axisOf, catalogEntry, keysOfAxis } from "./catalog";
import { parseAssumptionSet, presetsFor, scenariosOf, SetError, validateAxisPatch } from "./assumption-sets";

test("every investor-v5 input has exactly one catalog entry and one axis", () => {
  for (const key of INVESTOR_V5_KEYS) {
    assert.equal(CATALOG.filter((e) => e.id === key).length, 1, `${key} has one entry`);
    assert.ok(["profile", "scenario", "investment", "base"].includes(axisOf(key)!), `${key} has an axis`);
  }
  assert.equal(CATALOG.length, INVESTOR_V5_KEYS.length);
  const axes = ["profile", "scenario", "investment", "base"] as const;
  assert.equal(axes.reduce((n, a) => n + keysOfAxis(a).length, 0), INVESTOR_V5_KEYS.length, "the axes partition the inputs");
});

test("the catalog has no entry for an unknown key", () => {
  const known = new Set<string>(INVESTOR_V5_KEYS);
  for (const e of CATALOG) assert.ok(known.has(e.id), `${e.id} is an input`);
  for (const k of ["discount", "feeDecline", "investmentAmount", "nope"]) assert.equal(catalogEntry(k), undefined);
});

test("every entry is complete, with reports from the allowed list", () => {
  const allowed = new Set<string>(REPORT_IDS);
  for (const e of CATALOG) {
    assert.ok(e.name && e.definition && e.unit, `${e.id} has a name, definition and unit`);
    assert.ok(e.reports.length > 0, `${e.id} moves at least one report`);
    for (const r of e.reports) assert.ok(allowed.has(r), `${e.id}: ${r} is a report id`);
    assert.ok(e.wizardStep === "advanced" || (Number.isInteger(e.wizardStep) && e.wizardStep >= 1 && e.wizardStep <= 6), `${e.id} has a wizard step`);
    assert.ok(!/\u2014/.test(e.name + e.definition), `${e.id}: no em dashes`);
  }
});

test("the split families follow the catalog note", () => {
  assert.equal(axisOf("priceAdjustment"), "scenario");
  assert.equal(axisOf("baseFee"), "profile");
  assert.equal(axisOf("costPersonnel"), "profile");
  assert.equal(axisOf("costDecline"), "scenario");
  assert.equal(axisOf("deliveryFloor"), "scenario");
  assert.equal(axisOf("reserve"), "scenario");
  assert.equal(axisOf("launchExpense"), "scenario");
  assert.equal(axisOf("seedAmount"), "base");
  assert.equal(axisOf("direct1"), "base");
  assert.equal(axisOf("collectionLag"), "scenario");
  assert.equal(axisOf("baseBilling"), "base");
  assert.deepEqual(keysOfAxis("investment"), [], "the investment inputs arrive with schema 05.03");
});

// ----- Scenario Builder metadata (task 110) -----

/** Every code input and the values the engine accepts. */
const CODE_VALUES: Partial<Record<string, number[]>> = {
  ...Object.fromEntries(V5_FLAG_KEYS.map((k) => [k, [0, 1]])),
  ...Object.fromEntries(V5_BILLING_KEYS.map((k) => [k, [0, 1, 2]])),
  launchDriver: [0, 1, 2, 3],
  capacityMode: [0, 1, 2, 3],
  signingsMode: [0, 1],
};

test("every input has exactly one Builder placement", () => {
  for (const key of INVESTOR_V5_KEYS) {
    const entries = CATALOG.filter((e) => e.id === key);
    assert.equal(entries.length, 1, key);
    const b = entries[0].builder;
    assert.ok(b, `${key} has Builder metadata`);
    assert.ok([1, 2, 3, 4, 5, 6].includes(b.stage), `${key}: stage ${b.stage}`);
    assert.ok(["decision", "material", "detailed"].includes(b.tier), `${key}: tier`);
    assert.ok(["profile", "portfolio", "enterprise"].includes(b.scope), `${key}: scope`);
    assert.ok(["percent", "currency", "choice", "schedule", "count", "months", "number"].includes(b.control), `${key}: control`);
    if (b.tier === "detailed") assert.ok(b.group, `${key}: a detailed input has an economic group`);
    else assert.ok(b.question, `${key}: a decision or material input has a question`);
  }
});

test("every code input has choices covering its valid values, in business language", () => {
  for (const e of CATALOG) {
    const values = CODE_VALUES[e.id];
    if (values) {
      assert.equal(e.builder.control, "choice", `${e.id} is a choice`);
      assert.deepEqual(
        e.builder.choices?.map((c) => c.value),
        values,
        `${e.id} choices`,
      );
      for (const c of e.builder.choices!) {
        assert.ok(c.label && c.description, `${e.id} ${c.value} is labeled`);
        assert.ok(!/—/.test(c.label + c.description) && !/\boffer/i.test(c.label + c.description), `${e.id} ${c.value}: voice`);
      }
    } else {
      assert.equal(e.builder.choices, undefined, `${e.id} is not a code`);
      assert.notEqual(e.builder.control, "choice", `${e.id} is not a choice`);
    }
  }
});

test("visibility conditions name an input and values it can hold, without cycles", () => {
  const known = new Set<string>(INVESTOR_V5_KEYS);
  for (const e of CATALOG) {
    const w = e.builder.visibleWhen;
    if (!w) continue;
    assert.ok(known.has(w.key) && w.key !== e.id, `${e.id}: ${w.key}`);
    const values = CODE_VALUES[w.key];
    assert.ok(values, `${e.id}: conditions read a code input`);
    for (const v of w.in) assert.ok(values!.includes(v), `${e.id}: ${w.key} can be ${v}`);
    const seen = new Set<string>([e.id]);
    for (let k: string | undefined = w.key; k; k = catalogEntry(k)?.builder.visibleWhen?.key) {
      assert.ok(!seen.has(k), `${e.id}: no cycle`);
      seen.add(k);
    }
  }
});

test("Builder prompts and groups follow the voice rules", () => {
  for (const e of CATALOG) {
    const text = `${e.builder.question ?? ""} ${e.builder.group ?? ""}`;
    assert.ok(!/—/.test(text) && !/\boffer/i.test(text) && !/palantir/i.test(text), e.id);
    assert.ok(!/partners?\b/i.test(text.replace(/equity partners/g, "")), `${e.id}: partners only as a firm's equity partners`);
  }
});

// ----- Axis lists in the set format (synthetic values only) -----

const presets = [
  { id: "low", label: "Low", inputs: { priceAdjustment: -3 } },
  { id: "high", label: "High", inputs: { priceAdjustment: 6, activationRamp: 5 }, investors: true },
];

/** A synthetic set with only presets, as every set written before the axes. */
const presetSet = {
  engine: "investor-v5",
  engineVersion: "investor-v5",
  version: "2026-12-13",
  status: "unreconciled",
  defaultPreset: "high",
  presets,
  inputs: syntheticV5,
};

/** Two firm profiles and three business scenarios, all invented. */
const axisSet = {
  ...presetSet,
  profiles: [
    { id: "small", label: "Small", inputs: { firmRevenue: 4100, partnerProfit: 1300, partners: 7, comparableBaseline: 950, costPersonnel: 700 } },
    { id: "medium", label: "Medium", version: "01", inputs: { firmRevenue: 9300, partnerProfit: 2900, partners: 16, comparableBaseline: 2100, costPersonnel: 1400 }, investors: true },
  ],
  scenarios: [
    { id: "conservative", label: "Conservative", inputs: { priceAdjustment: -2, launches1: 1, launches2: 2, activationRamp: 7, collectionLag: 2 } },
    { id: "standard", label: "Standard", inputs: { priceAdjustment: 3 }, investors: true },
    { id: "premium", label: "Premium", inputs: { priceAdjustment: 11, launches2: 6, costDecline: 4, reserve: 15 }, investors: true },
  ],
  investmentCases: [{ id: "illustrative", label: "Illustrative case", inputs: {} }],
};

const refuse = async (raw: unknown, re: RegExp) => {
  const err = await parseAssumptionSet(raw, "investor-v5").then(() => null, (e: Error) => e);
  assert.ok(err instanceof SetError, `refused: ${re}`);
  assert.match(err.message, re);
};

test("a patch touching another axis is rejected, naming the key and its axis", () => {
  assert.deepEqual(validateAxisPatch("scenario", { priceAdjustment: 4 }), { priceAdjustment: 4 });
  assert.throws(() => validateAxisPatch("scenario", { firmRevenue: 1 }), /firmRevenue belongs to the profile axis/);
  assert.throws(() => validateAxisPatch("profile", { priceAdjustment: 1 }), /priceAdjustment belongs to the scenario axis/);
  assert.throws(() => validateAxisPatch("scenario", { seedAmount: 1 }), /seedAmount belongs to the base set/);
  assert.throws(() => validateAxisPatch("investment", { launches1: 1 }), /launches1 belongs to the scenario axis/);
  assert.throws(() => validateAxisPatch("profile", { feeDecline: 1 }), /feeDecline is not an input/);
  assert.throws(() => validateAxisPatch("profile", { firmRevenue: "x" }), /firmRevenue must be a number/);
});

test("a set with profiles, scenarios and investment cases loads", async () => {
  const set = await parseAssumptionSet(axisSet, "investor-v5");
  assert.deepEqual(set.profiles!.map((p) => p.id), ["small", "medium"]);
  assert.equal(set.profiles![1].version, "01");
  assert.equal(set.profiles![1].investors, true);
  assert.deepEqual(set.scenarios!.map((s) => s.id), ["conservative", "standard", "premium"]);
  assert.deepEqual(set.investmentCases!.map((c) => c.id), ["illustrative"]);
  assert.deepEqual(scenariosOf(set).map((s) => s.id), ["conservative", "standard", "premium"], "the scenarios list wins over presets");
  assert.deepEqual(presetsFor(set, "investor").map((p) => p.id), ["high"], "preset visibility is unchanged");
});

test("an axis list touching another axis, or invalid, is refused", async () => {
  await refuse({ ...axisSet, scenarios: [{ id: "x", label: "X", inputs: { firmRevenue: 5000 } }] }, /scenarios x: firmRevenue belongs to the profile axis/);
  await refuse({ ...axisSet, profiles: [{ id: "x", label: "X", inputs: { launches1: 2 } }] }, /profiles x: launches1 belongs to the scenario axis/);
  await refuse({ ...axisSet, investmentCases: [{ id: "x", label: "X", inputs: { seedAmount: 1 } }] }, /investmentCases x: seedAmount belongs to the base set/);
  await refuse({ ...axisSet, scenarios: [{ id: "x", label: "X", inputs: { collectionLag: 2.5 } }] }, /scenarios x: collectionLag must be a whole number/);
  await refuse({ ...axisSet, profiles: [axisSet.profiles[0], axisSet.profiles[0]] }, /profiles 2 needs a unique id/);
  await refuse({ ...axisSet, scenarios: [{ id: "x", label: "X", inputs: {}, investors: "yes" }] }, /investors must be true or false/);
  await refuse({ ...axisSet, profiles: [{ id: "x", label: "X", version: "a b", inputs: {} }] }, /version must be a short code/);
  await refuse({ ...axisSet, scenarios: {} }, /scenarios must be a list/);
  const v4 = await parseAssumptionSet({ engine: "investor", engineVersion: "investor-v4", version: "2026-12-13", status: "unreconciled", profiles: [], inputs: {} }, "investor").then(
    () => null,
    (e: Error) => e,
  );
  assert.match(v4!.message, /profiles is for investor-v5 sets only/);
});

test("a set with only presets loads unchanged, and scenariosOf reads its presets as scenarios", async () => {
  const set = await parseAssumptionSet(presetSet, "investor-v5");
  for (const f of ["profiles", "scenarios", "investmentCases"] as const) assert.equal(f in set, false, `${f} is absent`);
  assert.equal(set.presets!.length, 2);
  assert.equal(set.defaultPreset, "high");
  assert.deepEqual(scenariosOf(set), [
    { id: "low", label: "Low", inputs: { priceAdjustment: -3 }, investors: false },
    { id: "high", label: "High", inputs: { priceAdjustment: 6, activationRamp: 5 }, investors: true },
  ]);
  assert.deepEqual(presetsFor(set, "investor").map((p) => p.id), ["high"]);
  assert.equal(presetsFor(set, "staff").length, 2);
});
