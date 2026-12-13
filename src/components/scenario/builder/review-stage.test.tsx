import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { capitalAssessment, summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import { readExhibit } from "@/components/reports/ExhibitView";
import { runReport } from "@/components/scenario/investor/report-run";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { ReviewStage, type ReviewStageProps } from "./ReviewStage";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const noop = () => {};

function render(inputs: InvestorV5Inputs, extra: Partial<ReviewStageProps> = {}) {
  return renderToStaticMarkup(
    <ReviewStage
      inputs={inputs}
      run={runReport(inputs)}
      baseline={syntheticV5}
      published={syntheticV5}
      scenarioLabel="Synthetic scenario"
      audience="investor"
      onRevise={noop}
      onViewAnalysis={noop}
      onGenerate={noop}
      {...extra}
    />,
  );
}

/** The opening tag of the button with this data-action. */
const button = (html: string, action: string) => html.match(new RegExp(`<button[^>]*data-action="${action}"[^>]*>`))?.[0];

test("shows the header, KPIs, capital assessment, readiness and both actions", () => {
  const html = render(syntheticV5);
  assert.ok(html.includes("07 / Your Investment Analysis"));
  assert.ok(html.includes("What do your assumptions add up to?"));
  const run = runReport(syntheticV5);
  assert.ok(run.result);
  for (const m of readExhibit(summaryKpis, run.result).metrics) {
    assert.ok(html.includes(esc(m.label)), `KPI label ${m.id}`);
    assert.ok(html.includes(esc(m.text)), `KPI value ${m.id}`);
  }
  assert.ok(html.includes(esc(capitalAssessment(run.result).headline)));
  assert.ok(html.includes("Minimum cash balance"));
  assert.ok(html.includes("Synthetic scenario"));
  // Readiness: every investor report, R6 not yet available.
  for (const r of INVESTOR_REPORTS.filter((x) => x.reportId !== "summary")) assert.match(html, new RegExp(`data-report="${r.reportId}"`), r.reportId);
  assert.match(html, /data-report="investment-value" data-status="unavailable"/);
  assert.ok(html.includes("Not yet available"));
  assert.match(html, /data-report="capital-requirements" data-status="ready"/);
  // Actions, enabled.
  const view = button(html, "view-analysis")!;
  const gen = button(html, "generate")!;
  assert.ok(view && gen);
  assert.ok(html.includes("View Financial Analysis") && html.includes("Generate Financial Presentation"));
  assert.ok(!/ disabled=""/.test(view) && !/ disabled=""/.test(gen));
  assert.ok(html.includes("Same as the published scenario."));
});

test("staff see R6 as terms required", () => {
  const html = render(syntheticV5, { audience: "staff" });
  assert.match(html, /data-report="investment-value" data-status="terms-required"/);
});

test("a changed input appears in the differences with a Revise control", () => {
  const html = render({ ...syntheticV5, priceAdjustment: 12 });
  assert.match(html, /data-difference="priceAdjustment"/);
  const row = html.slice(html.indexOf('data-difference="priceAdjustment"'));
  const end = row.indexOf("</tr>");
  const cells = row.slice(0, end);
  assert.ok(cells.includes("8%") && cells.includes("12%"), "published and your value with units");
  assert.match(cells, /<button[^>]*>Revise<\/button>/);
  assert.ok(!html.includes("Same as the published scenario."));
});

test("counts own changes separately when the baseline differs from the published set", () => {
  const baseline = { ...syntheticV5, priceAdjustment: 12 };
  const html = render({ ...baseline, costPersonnel: 1600 }, { baseline });
  assert.ok(html.includes("2 assumptions differ from the published scenario."));
  assert.ok(html.includes("1 is your own change"));
});

test("an invalid input shows the error and disables both actions", () => {
  const inputs = { ...syntheticV5, mixSmall: 50 };
  const run = runReport(inputs);
  assert.ok(run.error);
  const html = render(inputs);
  assert.ok(html.includes("These assumptions cannot be calculated"));
  assert.ok(html.includes(esc(run.error!)));
  assert.match(button(html, "view-analysis")!, / disabled=""/);
  assert.match(button(html, "generate")!, / disabled=""/);
  assert.ok(!html.includes(`data-exhibit="${summaryKpis.exhibitId}"`), "no outcome exhibits");
  assert.match(html, /data-status="invalid"/);
  assert.ok(html.includes('aria-label="Revise Small firms in the mix"'));
});

test("a cash breach shows a risk warning and keeps the actions enabled", () => {
  const html = render({ ...syntheticV5, fundingMode: 0, seedAmount: 50 });
  assert.match(html, /data-warning="funding" data-severity="risk"/);
  assert.ok(!/ disabled=""/.test(button(html, "view-analysis")!));
  assert.ok(!/ disabled=""/.test(button(html, "generate")!));
});

test("Preparing while generating", () => {
  const html = render(syntheticV5, { generating: true });
  assert.ok(html.includes("Preparing…"));
  assert.match(button(html, "generate")!, / disabled=""/);
  assert.ok(!/ disabled=""/.test(button(html, "view-analysis")!));
});
