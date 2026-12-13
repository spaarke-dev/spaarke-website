import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { AxisSet } from "@/lib/scenario/axis-options";
import { BUILDER_STAGES } from "@/lib/scenario/builder";
import { CATALOG, keysOfAxis } from "@/lib/scenario/catalog";
import { axisChoices } from "../investor/shell-state";
import { InvestorLab } from "../investor/InvestorLab";
import { ScenarioBuilder, type ScenarioBuilderProps } from "./ScenarioBuilder";
import { builderReducer, openBuilder, parseSaved, stageKeys, toSaved } from "./builder-state";
import { currencyUnit, formatEntry, parseEntry } from "./BuilderControl";

const sKey = keysOfAxis("scenario")[0];
const set: AxisSet = {
  inputs: syntheticV5,
  profiles: [{ id: "medium", label: "Medium", inputs: {} }],
  scenarios: [
    { id: "standard", label: "Standard", inputs: {} },
    { id: "premium", label: "Premium", inputs: { [sKey]: syntheticV5[sKey] + 3 } },
  ],
};
const selection = { profile: "medium", scenario: "standard", investment: null };
const entry = (id: string) => CATALOG.find((e) => e.id === id)!;

function render(stage: number, current: InvestorV5Inputs = syntheticV5, extra: Partial<ScenarioBuilderProps> = {}) {
  return renderToStaticMarkup(
    <ScenarioBuilder
      baseline={syntheticV5}
      current={current}
      axes={{ set, choices: axisChoices(set, "investor"), selection }}
      onUse={() => assert.fail("rendering never uses the draft")}
      onClose={() => undefined}
      initialStage={stage}
      {...extra}
    />,
  );
}

/** The Continue button's markup. */
const continueButton = (html: string) => /<button[^>]*data-builder-continue=""[^>]*>/.exec(html)?.[0] ?? "";
const hasInput = (html: string, key: string) => new RegExp(`id="[^"]*-in-${key}"`).test(html);

test("the rail lists the seven named stages, the current one with aria-current", () => {
  const html = render(3);
  for (const s of BUILDER_STAGES) assert.ok(html.includes(s.title.replace("&", "&amp;")), s.title);
  const current = html.match(/<button[^>]*aria-current="step"[^>]*>[\s\S]*?<\/button>/g) ?? [];
  assert.equal(current.length, 1);
  assert.match(current[0], /Service Economics/);
  assert.match(html, /Stage 3 of 7/);
  assert.match(html, /aria-label="Scenario Builder stages"/);
});

test("each stage from 1 to 6 shows its header, Understand, Configure and the impact", () => {
  for (const s of BUILDER_STAGES.filter((x) => x.number <= 6)) {
    const html = render(s.number);
    assert.match(html, new RegExp(`0${s.number} / `), s.id);
    assert.match(html, new RegExp(`<h2[^>]*>${s.question.replace(/[?]/g, "\\?").replace(/,/g, ",")}</h2>`), s.id);
    assert.match(html, />Understand</, s.id);
    assert.match(html, />Configure</, s.id);
    assert.match(html, />See the impact</, s.id);
    // The decision and material inputs a stage asks are on it (stage 1's mix sits in its own fieldset).
    for (const e of CATALOG.filter((x) => x.builder.stage === s.number && x.builder.tier !== "detailed" && !x.builder.visibleWhen && !x.id.startsWith("mix")))
      assert.ok(hasInput(html, e.id), `${s.id}: ${e.id}`);
  }
});

test("the summary strip shows once: Year 5 revenue, Year 5 EBITDA and minimum cash", () => {
  const html = render(2);
  assert.equal(html.match(/aria-label="Scenario summary"/g)?.length, 1);
  for (const label of ["Year 5 revenue", "Year 5 EBITDA", "Minimum cash"]) assert.ok(html.includes(label), label);
});

test("detailed assumptions sit under Explore further, one collapsed details per group", () => {
  const html = render(2);
  assert.match(html, />Explore further</);
  assert.match(html, /<details[^>]*><summary[^>]*>Alternatives to Spaarke<\/summary>/);
  assert.doesNotMatch(html, /<details[^>]* open/);
});

test("visibility follows the draft: the launch schedule or the revenue target driver, the seed only with a fixed seed", () => {
  const plan = render(4, { ...syntheticV5, launchDriver: 0 });
  assert.ok(hasInput(plan, "launches1") && hasInput(plan, "launches5"), "schedule with the launch plan");
  assert.match(plan, /Year 5<\/th>/, "the schedule is one annual table");
  const funnel = render(4, { ...syntheticV5, launchDriver: 1 });
  assert.ok(!hasInput(funnel, "launches1"), "no schedule when the funnel sets the launches");
  assert.ok(hasInput(funnel, "revenueTarget5"), "the revenue target is always asked");
  assert.ok(hasInput(render(5, { ...syntheticV5, fundingMode: 0 }), "seedAmount"));
  assert.ok(!hasInput(render(5, { ...syntheticV5, fundingMode: 1 }), "seedAmount"), "no seed amount with the auto-sized raise");
  assert.ok(!hasInput(render(2, { ...syntheticV5, pricingBasis: 0 }), "baseFee"), "no catalog base fee when priced against today's spend");
});

test("choices show their labels and descriptions, never numeric codes", () => {
  const html = render(5, { ...syntheticV5, fundingMode: 0 });
  assert.match(html, /Fixed seed/);
  assert.match(html, /Auto-sized 24-month raise/);
  assert.match(html, /type="radio"/);
  assert.doesNotMatch(html, /0 fixed seed, 1 auto-sized raise/);
  const growth = render(4);
  assert.match(growth, /Acquisition funnel/);
  assert.doesNotMatch(growth, /0 launch plan, 1 funnel/);
});

test("inputs carry their scope badge, the preset value and a reset only once changed", () => {
  const html = render(3);
  assert.match(html, /This firm profile/);
  assert.match(html, /Preset: \$/);
  assert.doesNotMatch(html, /Reset Delivery personnel/i);
  const changed = render(3, { ...syntheticV5, costPersonnel: syntheticV5.costPersonnel + 10 }, { baseline: syntheticV5 });
  // The preset comes from the selections, so the changed working copy shows a reset for that input.
  assert.match(changed, /aria-label="Reset [^"]*personnel[^"]* to the preset"/i);
  assert.match(render(4), /Spaarke enterprise/);
  assert.match(render(4), /Member portfolio/);
});

test("currency is entered in its unit and formatted; stored values are unchanged", () => {
  assert.equal(currencyUnit(entry("costPersonnel")), "$K");
  assert.equal(formatEntry(entry("costPersonnel"), 1250), "$1,250K");
  assert.equal(formatEntry(entry("fundingMode"), 0), "Fixed seed");
  assert.equal(formatEntry(entry("readinessLag"), 6), "6 months");
  assert.equal(parseEntry("$1,250K"), 1250);
  assert.ok(Number.isNaN(parseEntry("")));
  const html = render(3, { ...syntheticV5, costPersonnel: 1250 });
  assert.match(html, /value="1,250"/);
  assert.match(html, /K \(thousands\)/);
});

test("stage 1 offers the starting point and, with firm size terms, the custom mix that must add up to 100", () => {
  const html = render(1);
  assert.match(html, /Starting point/);
  assert.match(html, /Firm mix/);
  assert.match(html, /Business scenario/);
  const mix = render(1, { ...syntheticV5Mix, mixSmall: 60, mixMedium: 30, mixLarge: 5 });
  assert.match(mix, /Small firms, %/);
  assert.match(mix, /The three shares must add up to 100%; they add up to 95%\./);
  assert.match(continueButton(mix), /disabled=""/);
});

test("stage 6 for investors explains the stage and asks for no investment inputs", () => {
  const html = render(6);
  assert.match(html, /Investment economics are not yet available to investors/);
  assert.equal(stageKeys(6).length, 0);
  assert.doesNotMatch(html, /-in-/);
  assert.doesNotMatch(html, /Skip this stage/);
  assert.match(render(6, syntheticV5, { audience: "staff" }), /staff tools/);
});

test("Continue is blocked by an invalid input, not by a cash breach", () => {
  const invalid = render(2, { ...syntheticV5, partners: 0 });
  assert.match(continueButton(invalid), /disabled=""/);
  assert.match(invalid, /role="alert"/);
  const breach = render(5, { ...syntheticV5, fundingMode: 0, seedAmount: 0 });
  assert.doesNotMatch(continueButton(breach), /disabled=""/);
  assert.match(breach, /Review /, "the cash warning links to its assumptions");
});

test("stage 7 renders the review contract", () => {
  const html = render(7);
  assert.match(html, /data-builder-review=""/);
  assert.match(html, /View Financial Analysis/);
  assert.doesNotMatch(html, /Generate Financial Presentation/, "printing only where the host offers it");
  assert.match(render(7, syntheticV5, { onPrint: () => assert.fail("rendering never prints") }), /Generate Financial Presentation/);
});

test("the reducer navigates, skips, resets and resumes without touching other inputs", () => {
  const start = openBuilder(syntheticV5, selection);
  assert.equal(start.stage, 1);
  let s = builderReducer(set, start, { type: "continue" });
  assert.deepEqual([s.stage, s.completed, s.visited], [2, [1], [1, 2]]);
  s = builderReducer(set, s, { type: "skip" });
  assert.deepEqual([s.stage, s.completed], [3, [1]], "skip does not complete the stage");
  s = builderReducer(set, s, { type: "edit", patch: { costPersonnel: 1 } });
  assert.equal(s.draft.inputs.costPersonnel, 1);
  assert.equal(syntheticV5.costPersonnel === 1, false, "the lab's object is untouched");
  s = builderReducer(set, s, { type: "resetStage" });
  assert.equal(s.draft.inputs.costPersonnel, syntheticV5.costPersonnel);
  s = builderReducer(set, s, { type: "go", stage: 99 });
  assert.equal(s.stage, 7);
  s = builderReducer(set, s, { type: "back" });
  assert.equal(s.stage, 6);
  s = builderReducer(set, s, { type: "edit", patch: { partners: NaN } });
  const saved = parseSaved(JSON.stringify(toSaved(s)));
  assert.ok(saved);
  const resumed = builderReducer(set, openBuilder(syntheticV5, selection), { type: "resume", saved: saved! });
  assert.equal(resumed.stage, 6);
  assert.deepEqual(resumed.completed, [1]);
  assert.ok(Number.isNaN(resumed.draft.inputs.partners), "an empty entry stays invalid after a reload");
  assert.equal(parseSaved("not json"), null);
  assert.equal(parseSaved(JSON.stringify({ v: 0 })), null);
  const all = builderReducer(set, builderReducer(set, start, { type: "edit", patch: { costOther: 1, partners: 2 } }), { type: "resetAll" });
  assert.equal(all.draft.inputs.costOther, syntheticV5.costOther);
  assert.equal(all.draft.inputs.partners, syntheticV5.partners);
});

test("the v5 lab opens the Scenario Builder; the v4 lab keeps the walkthrough", () => {
  const v5 = renderToStaticMarkup(
    <InvestorLab edition="v5" value={syntheticV5} baseline={syntheticV5} onChange={() => assert.fail("the lab does not change on open")} status="reconciled" startGuided />,
  );
  assert.match(v5, /data-scenario-builder=""/);
  assert.match(v5, /Who are we selling to\?/);
  assert.doesNotMatch(v5, /Wizard/);
  const v4 = renderToStaticMarkup(<InvestorLab value={syntheticV5 as never} baseline={syntheticV5 as never} onChange={() => undefined} status="reconciled" startGuided />);
  assert.match(v4, /Guided walkthrough · Getting started/);
});

test("Builder copy follows the voice rules", () => {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
  // The catalog's definitions are checked by the catalog's own tests; this checks the Builder's copy.
  let html = [1, 2, 3, 4, 5, 6, 7].map((n) => render(n)).join("");
  for (const e of CATALOG) html = html.split(esc(e.definition)).join("");
  assert.doesNotMatch(html, /—/);
  assert.doesNotMatch(html, /palantir/i);
  assert.doesNotMatch(html, /\boffer(s|ed)?\b/i);
});
