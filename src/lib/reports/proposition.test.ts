// The Investment Proposition on Our Pitch (Ralph's revision brief, 2026-12-16). Synthetic fixtures only; no figure here is real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AssumptionSet } from "@/lib/scenario/assumption-sets";
import { calculate, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { ServedLab } from "@/lib/scenario/served";
import { parseOpportunity } from "@/lib/engagement/pitch";
import { pitchExhibitsFor, PLAN_CASE } from "@/lib/engagement/pitch-source";
import { PropositionSection, versionTag } from "@/components/engagement/PropositionSection";
import { textOf } from "@/components/reports/SummaryDashboard";
import { revenueRecurringV2, msoMemberPaybackV2 } from "./exhibits/pitch";
import { summaryKpis } from "./exhibits/summary-dashboard";

const upside: Partial<InvestorV5Inputs> = { qualified: (syntheticV5.qualified ?? 0) + 10 };
const set: AssumptionSet<InvestorV5Inputs> = {
  engine: "investor-v5",
  engineVersion: "05.19",
  modelVersion: "05.08",
  version: "test-set-1",
  status: "unreconciled",
  inputs: syntheticV5,
  presets: [
    { id: PLAN_CASE, label: "Plan Case", inputs: {} },
    { id: "upside", label: "Upside Case", inputs: upside },
  ],
  defaultPreset: "upside",
} as AssumptionSet<InvestorV5Inputs>;
const lab: ServedLab = {
  edition: "v5",
  engine: { engine: "investor-v5" },
  set,
  cases: [
    { id: PLAN_CASE, label: "Plan Case" },
    { id: "upside", label: "Upside Case" },
  ],
  opening: { ...syntheticV5, ...upside },
};
const all = () => true;

const MATERIAL = [
  "raise_label: Proposed seed",
  "raise: $X.XM",
  "round: Under review",
  "lead: A synthetic lead line.",
  "metric: Execution horizon | 24 months | Establish and validate",
  "metric: Proposed structure | SAFE | Post-money; terms TBD",
  "strategy_title: Capitalization strategy",
  "phase: Establish | Build the foundation.",
  "phase: Validate | Demonstrate the economics.",
  "phase: Scale | Expand the network.",
  "use: Operating infrastructure | 60%",
  "use: Technology | 40%",
].join("\n");

test("Our Pitch reads the Plan Case, not the lab's default case, and names it in the tag", () => {
  const plan = pitchExhibitsFor(lab, null, all)!;
  assert.equal(plan.scenarioLabel, "Plan Case");
  assert.equal(plan.setVersion, "test-set-1");
  const r = plan.plan.resultFor(summaryKpis);
  assert.deepEqual(r, calculate(syntheticV5));
  assert.notDeepEqual(r, calculate(lab.opening));
  assert.equal(versionTag(plan), `Plan Case | Set test-set-1 | ${plan.versionLine}`);
  assert.match(plan.versionLine, /05\.19/);
});

test("a set without a Plan Case falls back to its default case", () => {
  const noPlan: ServedLab = { ...lab, set: { ...set, presets: [set.presets![1]] }, cases: [lab.cases[1]] } as ServedLab;
  const plan = pitchExhibitsFor(noPlan, null, all)!;
  assert.equal(plan.scenarioLabel, "Upside Case");
  assert.deepEqual(plan.plan.resultFor(summaryKpis), calculate(lab.opening as InvestorV5Inputs));
});

test("the Proposition's figures are the canonical exhibits' figures for the Plan Case, with the version tag", () => {
  const plan = pitchExhibitsFor(lab, null, all)!;
  const result = calculate(syntheticV5);
  const links = { summary: "/investor/lab", lab: "/investor/lab", capital: "/c", scale: "/s", member: "/m" };
  const html = renderToStaticMarkup(createElement(PropositionSection, { o: parseOpportunity(MATERIAL), plan, result, links }));
  for (const [e, id] of [
    [revenueRecurringV2, "live5"],
    [revenueRecurringV2, "arr5"],
    [revenueRecurringV2, "crr5"],
    [summaryKpis, "revenue5"],
    [summaryKpis, "ebitda5"],
    [summaryKpis, "capitalNeeded"],
    [summaryKpis, "fundingSelected"],
    [summaryKpis, "cashPositive"],
    [msoMemberPaybackV2, "annualFee"],
  ] as const) {
    assert.ok(html.includes(textOf(e, id, result)), `${e.exhibitId} ${id}`);
  }
  assert.ok(html.includes(`data-version-tag="">${versionTag(plan)}`));
  // The round's words come from the material; the donut and its percentages do not render (the brief replaces them).
  assert.ok(html.includes("Proposed seed") && html.includes("Post-money; terms TBD"));
  assert.ok(!html.includes("Operating infrastructure"));
  assert.ok(html.includes("Capitalization strategy") && html.includes("Establish."));
  assert.ok(html.includes("Revenue-to-capital ratios over the external capital raised, not investment returns or valuation multiples."));
});

test("the Proposition uses the investor terms: CARR and ARR, never CRR or activated ARR (owner, 2026-12-17)", () => {
  const plan = pitchExhibitsFor(lab, null, all)!;
  const result = calculate(syntheticV5);
  const links = { summary: "/investor/lab", lab: "/investor/lab", capital: "/c", scale: "/s", member: "/m" };
  const html = renderToStaticMarkup(createElement(PropositionSection, { o: parseOpportunity(MATERIAL), plan, result, links }));
  // Visible text only: ids, data attributes and keys such as data-metric="crr5" stay as they are.
  const text = html.replace(/<[^>]*>/g, " ");
  assert.match(text, /\bCARR\b/);
  assert.match(text, /\bARR\b/);
  assert.doesNotMatch(text, /\bCRR\b/);
  assert.doesNotMatch(text, /activated ARR|contracted recurring revenue|recognized revenue/i);
});
