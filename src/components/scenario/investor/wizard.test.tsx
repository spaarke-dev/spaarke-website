import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { AxisSet } from "@/lib/scenario/axis-options";
import { keysOfAxis } from "@/lib/scenario/catalog";
import { runReport } from "./report-run";
import { axisChoices } from "./shell-state";
import { allInvestorFieldsV5 } from "./views-v5";
import { Walkthrough, walkthroughScreens, WALKTHROUGH_V4, WizardReview } from "./Walkthrough";
import { InvestorLab } from "./InvestorLab";
import { wizardV5 } from "./wizard-steps-v5";
import { openDraft, outcomeStrip, selectionChanges, wizardChanges, wizardReducer } from "./wizard-model";

type Values = Record<string, number>;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

const sKey = keysOfAxis("scenario")[0];
const set: AxisSet = {
  inputs: syntheticV5,
  profiles: [{ id: "medium", label: "Medium", inputs: {} }],
  scenarios: [
    { id: "standard", label: "Standard", inputs: {} },
    { id: "premium", label: "Premium", inputs: { [sKey]: syntheticV5[sKey] + 3 } },
  ],
  investmentCases: [{ id: "case", label: "Illustrative case", inputs: {} }],
};
const selection = { profile: "medium", scenario: "standard", investment: null };
const content = wizardV5();

function render(screen: number, opts: { showInvestment?: boolean; onUse?: () => void; onPrint?: () => void } = {}) {
  return renderToStaticMarkup(
    <Walkthrough
      baseline={syntheticV5}
      current={syntheticV5}
      content={opts.showInvestment ? wizardV5({ showInvestment: true }) : content}
      axes={{ set, choices: axisChoices(set, "investor"), selection }}
      onUse={opts.onUse ?? (() => assert.fail("rendering never uses the draft"))}
      onPrint={opts.onPrint}
      onClose={() => undefined}
      initialScreen={screen}
    />,
  );
}

test("the Wizard has six screens; the v4 walkthrough keeps its parts", () => {
  assert.deepEqual(
    walkthroughScreens(content).map((s) => (s.kind === "step" ? s.step.id : s.kind)),
    ["start", "member", "delivery", "scale", "capital", "review"],
  );
  const v4 = walkthroughScreens(WALKTHROUGH_V4);
  assert.equal(v4[0].kind, "start");
  assert.equal(v4.filter((s) => s.kind === "result").length, 2);
  assert.equal(v4.length, WALKTHROUGH_V4.steps.length + 3);
});

test("every step shows the outcome strip, recalculated from the draft", () => {
  const strip = outcomeStrip(runReport(syntheticV5))!;
  for (let i = 0; i < 6; i++) {
    const html = render(i);
    assert.match(html, new RegExp(`Step ${i + 1} of 6`));
    assert.match(html, /aria-label="Outcome of this scenario"/);
    for (const s of strip) {
      assert.ok(html.includes(esc(s.label)), `step ${i + 1}: ${s.label}`);
      assert.ok(html.includes(esc(s.text)), `step ${i + 1}: ${s.text}`);
    }
  }
});

test("step 1 offers the firm mix and business scenario, not the investment case, for investors", () => {
  const html = render(0);
  assert.match(html, /Firm mix/);
  assert.match(html, /Business scenario/);
  assert.doesNotMatch(html, /Investment case/);
  assert.match(render(0, { showInvestment: true }), /Investment case/, "shown once R6 is released");
});

test("the steps show their inputs with the default and the advanced inputs collapsed", () => {
  const member = render(1);
  assert.match(member, /Member economics/);
  assert.match(member, /Comparable baseline spend/);
  assert.match(member, /Default: \$/);
  assert.match(member, /<details[^>]*><summary[^>]*>More assumptions \(\d+\)<\/summary>/);
  assert.doesNotMatch(member, /<details[^>]* open/);
  assert.match(render(3), /Member firms by the end of Year 5/);
  assert.match(render(3), /Shortfall: planned launches exceed/, "the funnel flag shows on the scale step");
});

test("the review with no changes says so, and offers Use", () => {
  const html = render(5);
  assert.match(html, /Review and generate/);
  assert.match(html, /You have not changed anything yet/);
  assert.match(html, /Use this scenario/);
  // Printing is offered only where the host can store and print the analysis.
  assert.doesNotMatch(html, /Use and print/);
  assert.match(render(5, { onPrint: () => assert.fail("rendering never prints") }), /Use and print/);
});

test("the review lists each changed assumption and selection by name", () => {
  const fields = new Map(allInvestorFieldsV5.map((f) => [f.key as string, f]));
  const start = openDraft(syntheticV5 as unknown as Values, selection);
  let d = wizardReducer(set, start, { type: "set", patch: { comparableBaseline: syntheticV5.comparableBaseline + 100 } });
  d = wizardReducer(set, d, { type: "axis", axis: "scenario", id: "premium" });
  const html = renderToStaticMarkup(
    <WizardReview uid="t" explain="x" selections={selectionChanges(set, start.selection, d.selection)} changes={wizardChanges(set, start, d, fields)} flags={[]} error={null} />,
  );
  assert.match(html, /2 assumptions changed/);
  assert.match(html, /Comparable baseline spend/);
  assert.match(html, /Business scenario<\/th><td[^>]*>Standard<\/td><td[^>]*>Premium/);
  assert.match(html, /replaces your current scenario/);
  const blocked = renderToStaticMarkup(<WizardReview uid="t" explain="x" selections={[]} changes={[]} flags={[]} error="Partners must be positive" />);
  assert.match(blocked, /role="alert"/);
});

test("the v5 lab opens the Wizard; the v4 lab keeps the walkthrough", () => {
  const v5 = renderToStaticMarkup(
    <InvestorLab edition="v5" value={syntheticV5} baseline={syntheticV5} onChange={() => assert.fail("the lab does not change on open")} status="reconciled" startGuided />,
  );
  assert.match(v5, /Wizard · Step 1 of 6/);
  assert.match(v5, /Starting point/);
  const v4 = renderToStaticMarkup(<InvestorLab value={syntheticV5 as never} baseline={syntheticV5 as never} onChange={() => undefined} status="reconciled" startGuided />);
  assert.match(v4, /Guided walkthrough · Getting started/);
});

test("rendering a Wizard step never hands the draft to the lab", () => {
  let used = 0;
  for (let i = 0; i < 6; i++) render(i, { onUse: () => used++ });
  assert.equal(used, 0);
  void (syntheticV5 satisfies InvestorV5Inputs);
});

test("step 1 offers a custom firm mix when the set has small or large firm terms, with an inline error", () => {
  assert.doesNotMatch(render(0), /Custom firm mix/, "no terms, no custom mix");
  const withTerms = { ...syntheticV5, firmSizes: { small: { costOther: syntheticV5.costOther + 1 } }, mixSmall: 60, mixMedium: 30, mixLarge: 5 } as InvestorV5Inputs;
  const html = renderToStaticMarkup(
    <Walkthrough
      baseline={syntheticV5}
      current={withTerms}
      content={content}
      axes={{ set, choices: axisChoices(set, "investor"), selection }}
      onUse={() => assert.fail("rendering never uses the draft")}
      onClose={() => undefined}
      initialScreen={0}
    />,
  );
  assert.match(html, /Custom firm mix: the share of Firm-MSOs by member firm size/);
  assert.match(html, /Small firms, %/);
  assert.match(html, /The three shares must add up to 100%; they add up to 95%\./);
});

test("step 4 shows what sets the launches and the Year 5 revenue target", () => {
  const html = render(3);
  assert.ok(html.includes(esc("What sets the launches (0 launch plan, 1 funnel, 2 revenue target)")));
  assert.ok(html.includes(esc("Year 5 revenue target (0 not set)")));
});
