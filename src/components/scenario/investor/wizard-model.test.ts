import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { CATALOG, keysOfAxis } from "@/lib/scenario/catalog";
import { calculate } from "@/lib/scenario/investor-v5";
import type { AxisSet } from "@/lib/scenario/axis-options";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { runReport } from "./report-run";
import { axisChoices } from "./shell-state";
import { allInvestorFieldsV5 } from "./views-v5";
import { WIZARD_STEPS_V5 } from "./wizard-steps-v5";
import {
  advancedKeys,
  canGenerate,
  generate,
  openDraft,
  optionSummary,
  outcomeStrip,
  ownChanges,
  primaryKeys,
  selectionChanges,
  stepFlags,
  stepKeys,
  STRIP_METRICS,
  wizardAxes,
  wizardChanges,
  wizardReducer,
  mixError,
  mixSizesAvailable,
  type WizardDraft,
} from "./wizard-model";

type Values = Record<string, number>;

// Invented options over synthetic inputs: one key per axis.
const pKey = keysOfAxis("profile")[0];
const sKey = keysOfAxis("scenario")[0];
const set: AxisSet = {
  inputs: syntheticV5,
  profiles: [
    { id: "small", label: "Small", inputs: { [pKey]: syntheticV5[pKey] + 1 } },
    { id: "medium", label: "Medium", inputs: {} },
  ],
  scenarios: [
    { id: "standard", label: "Standard", inputs: {} },
    { id: "premium", label: "Premium", inputs: { [sKey]: syntheticV5[sKey] + 3 } },
  ],
  investmentCases: [{ id: "case", label: "Illustrative case", inputs: {} }],
};
const base = syntheticV5 as unknown as Values;
const fields = new Map(allInvestorFieldsV5.map((f) => [f.key as string, f]));
const NONE = { profile: null, scenario: null, investment: null };

test("six steps, numbered 1 to 6, from the starting point to the review", () => {
  assert.deepEqual(
    WIZARD_STEPS_V5.map((s) => [s.number, s.id]),
    [
      [1, "start"],
      [2, "member"],
      [3, "delivery"],
      [4, "scale"],
      [5, "capital"],
      [6, "review"],
    ],
  );
});

test("each catalog input is asked in the step its wizardStep names, once", () => {
  const owner = new Map<string, number>();
  for (const s of WIZARD_STEPS_V5)
    for (const k of stepKeys(s)) {
      assert.ok(!owner.has(k) || owner.get(k) === s.number, `${k} in steps ${owner.get(k)} and ${s.number}`);
      owner.set(k, s.number);
    }
  for (const e of CATALOG) {
    if (typeof e.wizardStep === "number") assert.equal(owner.get(e.id), e.wizardStep, `${e.id} belongs to step ${e.wizardStep}`);
  }
  // The "advanced" inputs the steps add are catalog "advanced"; the rest are the steady-state illustrations outside the axes.
  for (const s of WIZARD_STEPS_V5) for (const k of s.advancedExtra ?? []) assert.equal(CATALOG.find((e) => e.id === k)?.wizardStep, "advanced", k);
  const left = CATALOG.filter((e) => !owner.has(e.id));
  // Release 05.07: the firm cost structure is set-owned and never asked (builder.hidden). 05.08: the levers are asked in the Builder only.
  assert.ok(left.every((e) => e.wizardStep === "advanced" && (e.axis === "base" || e.builder.hidden || e.builder.visibleWhen?.key === "leverMode")), left.map((e) => e.id).join(", "));
  // Every input a step shows has a field control.
  for (const s of WIZARD_STEPS_V5) for (const k of stepKeys(s)) assert.ok(fields.has(k), `${s.id}: ${k}`);
});

test("primary inputs stay open, the rest of a step's inputs are collapsed", () => {
  const member = WIZARD_STEPS_V5.find((s) => s.id === "member")!;
  assert.ok(primaryKeys(member).includes("comparableBaseline"));
  assert.ok(!advancedKeys(member).includes("comparableBaseline"));
  assert.ok(advancedKeys(member).includes("baseFee"), "catalog quote components are under More assumptions");
  assert.ok(advancedKeys(member).includes("avoidedInvestment"), "member alternatives are under More assumptions");
  const scale = WIZARD_STEPS_V5.find((s) => s.id === "scale")!;
  assert.deepEqual(primaryKeys(scale).slice(0, 5), ["launches1", "launches2", "launches3", "launches4", "launches5"]);
});

test("the wording: one or two sentences a step, no em dashes, US spelling, members not partners", () => {
  for (const s of WIZARD_STEPS_V5) {
    const text = `${s.title} ${s.explain}`;
    assert.ok(s.explain.split(/(?<=[.?!])\s+/).length <= 2, `${s.id}: ${s.explain}`);
    assert.doesNotMatch(text, /—/, s.id);
    assert.doesNotMatch(text, /\b(colour|centre|organis|licence|judgement|programme)/i, s.id);
    assert.doesNotMatch(text, /\bpartner (firm|network)s?\b|network partners?/i, s.id);
  }
});

test("the investment case is hidden in the Wizard until R6 is released", () => {
  const choices = axisChoices(set, "investor");
  assert.ok(choices.some((c) => c.axis === "investment"), "the set offers an investment case");
  assert.deepEqual(wizardAxes(choices, false).map((c) => c.axis), ["profile", "scenario"]);
  assert.deepEqual(wizardAxes(choices, true).map((c) => c.axis), ["profile", "scenario", "investment"]);
});

test("draft isolation: the Wizard edits a copy; the lab's inputs and selection never change", () => {
  const lab = Object.freeze({ ...base, [pKey]: base[pKey] + 7 });
  const labSelection = Object.freeze({ profile: "medium", scenario: "standard", investment: null });
  let d: WizardDraft = openDraft(lab, labSelection);
  d = wizardReducer(set, d, { type: "set", patch: { comparableBaseline: base.comparableBaseline + 100 } });
  d = wizardReducer(set, d, { type: "axis", axis: "scenario", id: "premium" });
  d = wizardReducer(set, d, { type: "reset", keys: ["comparableBaseline"] });
  d = wizardReducer(set, d, { type: "clear" });
  assert.equal(lab[pKey], base[pKey] + 7, "the lab's inputs are untouched");
  assert.equal(lab.comparableBaseline, base.comparableBaseline);
  assert.deepEqual(labSelection, { profile: "medium", scenario: "standard", investment: null });
  const out = generate(d);
  assert.notEqual(out.inputs, d.inputs, "Use hands over a copy");
  assert.deepEqual(out.selection, { profile: "medium", scenario: "premium", investment: null });
});

test("choosing an option replaces only its axis's inputs; the investor's other changes stay", () => {
  const start = openDraft({ ...base, comparableBaseline: base.comparableBaseline + 50, [sKey]: base[sKey] + 9 }, NONE);
  const d = wizardReducer(set, start, { type: "axis", axis: "scenario", id: "premium" });
  assert.equal(d.selection.scenario, "premium");
  assert.equal(d.inputs[sKey], base[sKey] + 3, "the scenario's own input takes the option's value");
  assert.equal(d.inputs.comparableBaseline, base.comparableBaseline + 50, "a profile change stays");
  assert.deepEqual(ownChanges(set, d), ["comparableBaseline"]);
  const p = wizardReducer(set, d, { type: "axis", axis: "profile", id: "small" });
  assert.equal(p.inputs[sKey], base[sKey] + 3, "the scenario stays when the profile changes");
  assert.equal(p.inputs[pKey], base[pKey] + 1);
  const cleared = wizardReducer(set, p, { type: "clear" });
  assert.deepEqual(ownChanges(set, cleared), []);
});

test("the strip shows year-5 revenue, EBITDA, the cash trough and the raise, as R0's headline metrics read them", () => {
  assert.deepEqual([...STRIP_METRICS], ["revenue5", "ebitda5", "trough", "raise"]);
  const strip = outcomeStrip(runReport(syntheticV5))!;
  const r = calculate(syntheticV5);
  for (const s of strip) {
    const m = SUMMARY_HEADLINES.find((h) => h.metric.metricId === s.id)!.metric;
    assert.equal(s.label, m.label);
    assert.equal(s.text, m.format(m.read(r)!));
  }
  assert.equal(outcomeStrip(runReport({ ...syntheticV5, partners: -1 })), null, "no figures for inputs the engine refuses");
});

test("flags: unsupported savings, a funnel shortfall and negative cash warn; none blocks Generate", () => {
  const flags = (step: "delivery" | "scale" | "capital", patch: Partial<InvestorV5Inputs>) => {
    const a = { ...syntheticV5, ...patch };
    return stepFlags(step, a as unknown as Values, runReport(a));
  };
  assert.match(flags("delivery", { costDecline: 5, realization: 0 }).join(" "), /^Savings not supported/);
  assert.deepEqual(flags("delivery", { costDecline: 0, realization: 0 }), [], "no planned decline, nothing to support");
  assert.match(flags("scale", { qualified: 0 }).join(" "), /^Shortfall: planned launches exceed/);
  const cash = { fundingMode: 0, seedAmount: 0, openingCash: 0 };
  assert.match(flags("capital", cash).join(" "), /Cash falls below zero/);
  assert.equal(canGenerate(runReport({ ...syntheticV5, ...cash })), true, "negative cash is allowed");
  assert.equal(canGenerate(runReport({ ...syntheticV5, partners: -1 })), false, "invalid inputs block Generate");
});

test("the review lists every change against the starting point by catalog name, and the selections", () => {
  const start = openDraft(base, { profile: "medium", scenario: "standard", investment: null });
  let d = wizardReducer(set, start, { type: "set", patch: { comparableBaseline: base.comparableBaseline + 100 } });
  d = wizardReducer(set, d, { type: "axis", axis: "scenario", id: "premium" });
  const rows = wizardChanges(set, start, d, fields);
  const names = rows.map((r) => r.name);
  assert.ok(names.includes("Comparable baseline spend"));
  assert.ok(names.includes(CATALOG.find((e) => e.id === sKey)!.name));
  const cb = rows.find((r) => r.key === "comparableBaseline")!;
  assert.equal(cb.before, `$${base.comparableBaseline.toLocaleString("en-US")}K`);
  assert.equal(cb.default, cb.before, "the default for the selections");
  assert.deepEqual(selectionChanges(set, start.selection, d.selection), [{ axis: "scenario", label: "Business scenario", before: "Standard", after: "Premium" }]);
  assert.deepEqual(wizardChanges(set, start, start, fields), [], "nothing changed, nothing listed");
});

test("step 1 says what an option changes, by catalog name", () => {
  assert.match(optionSummary(set.profiles![0]), /^Sets /);
  assert.equal(optionSummary(set.profiles![1]), "Keeps the published values.");
  assert.match(optionSummary(undefined), /published values/);
});

// ----- Engine 05.04: the firm mix and the launch driver -----

test("step 1 asks the firm mix; step 4 asks the launch driver and the revenue target", () => {
  const start = WIZARD_STEPS_V5.find((s) => s.id === "start")!;
  assert.deepEqual(primaryKeys(start), ["mixSmall", "mixMedium", "mixLarge"]);
  const scale = WIZARD_STEPS_V5.find((s) => s.id === "scale")!;
  assert.ok(primaryKeys(scale).includes("launchDriver") && primaryKeys(scale).includes("revenueTarget5"));
  assert.ok(!advancedKeys(scale).includes("revenueTarget5"), "the target is shown open, usable as the cross-check with any driver");
});

test("the custom firm mix: the three shares must add up to 100, and a size needs its terms", () => {
  const terms = { ...base, firmSizes: { small: { costOther: 1 }, large: { costOther: 2 } } } as unknown as Values;
  assert.deepEqual(mixSizesAvailable(terms), { small: true, large: true });
  assert.deepEqual(mixSizesAvailable(base), { small: false, large: false });
  assert.equal(mixError({ ...terms, mixSmall: 70, mixMedium: 25, mixLarge: 5 }), null);
  assert.equal(mixError({ ...terms, mixSmall: 70, mixMedium: 25, mixLarge: 10 }), "The three shares must add up to 100%; they add up to 105%.");
  assert.equal(mixError({ ...terms, mixSmall: Number.NaN, mixMedium: 25, mixLarge: 5 }), "Enter each share as a percentage from 0 to 100.");
  assert.equal(mixError({ ...base, mixSmall: 30, mixMedium: 70, mixLarge: 0 }), "This scenario has no small firm terms, so small firms cannot have a share.");
  assert.equal(mixError({ ...base, mixSmall: 0, mixMedium: 100, mixLarge: 0 }), null);
});

test("a firm mix option on step 1 sets the mix; the review lists it under Firm mix", () => {
  const mixSet: AxisSet = {
    ...set,
    firmSizes: { small: { costOther: (syntheticV5.costOther ?? 0) + 1 }, large: { costOther: (syntheticV5.costOther ?? 0) + 2 } },
    profiles: [{ id: "small-focus", label: "Small focus", inputs: { mixSmall: 70, mixMedium: 25, mixLarge: 5 } }],
  };
  const start = openDraft(base, NONE);
  const next = wizardReducer(mixSet, start, { type: "axis", axis: "profile", id: "small-focus" });
  assert.equal(next.inputs.mixSmall, 70);
  assert.deepEqual((next.inputs as unknown as { firmSizes: unknown }).firmSizes, mixSet.firmSizes, "the set's terms travel with the draft");
  assert.ok(canGenerate(runReport(next.inputs as never)));
  assert.deepEqual(selectionChanges(mixSet, NONE, next.selection).map((x) => x.label), ["Firm mix"]);
  const bad = wizardReducer(mixSet, next, { type: "set", patch: { mixLarge: 10 } });
  assert.equal(canGenerate(runReport(bad.inputs as never)), false, "the engine refuses a mix that does not add up to 100");
});
