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
      start={syntheticV5}
      run={runReport(inputs)}
      published={syntheticV5}
      scenarioLabel="Synthetic scenario"
      audience="investor"
      onRevise={noop}
      onViewAnalysis={noop}
      onGenerate={noop}
      onSave={async () => null}
      {...extra}
    />,
  );
}

const button = (html: string, action: string) => html.match(new RegExp(`<button[^>]*data-action="${action}"[^>]*>`))?.[0];

test("shows the headline metrics, key assumptions, the financial result, readiness and the three actions", () => {
  const html = render(syntheticV5);
  const run = runReport(syntheticV5);
  assert.ok(run.result);
  for (const m of readExhibit(summaryKpis, run.result).metrics) assert.ok(html.includes(esc(m.text)), `KPI value ${m.id}`);
  assert.ok(html.includes(esc(capitalAssessment(run.result).headline)));
  assert.match(html, /Your key assumptions/);
  assert.match(html, /data-assumption="improvement"/);
  for (const r of INVESTOR_REPORTS.filter((x) => x.reportId !== "summary")) assert.match(html, new RegExp(`data-report="${r.reportId}"`), r.reportId);
  assert.match(html, /data-report="investment-value" data-status="unavailable"/);
  for (const a of ["view-analysis", "generate", "save"]) {
    const b = button(html, a);
    assert.ok(b, a);
    assert.ok(!/ disabled=""/.test(b!), a);
  }
  assert.ok(html.includes("Every assumption matches the published case."));
  assert.match(html, /data-outcome-compare=""/);
});

test("staff see R6 as terms required", () => {
  assert.match(render(syntheticV5, { audience: "staff" }), /data-report="investment-value" data-status="terms-required"/);
});

test("a changed input appears in the comparison with the published case", () => {
  const html = render({ ...syntheticV5, priceAdjustment: 12 });
  const row = html.slice(html.indexOf('data-difference="priceAdjustment"'));
  const cells = row.slice(0, row.indexOf("</tr>"));
  assert.ok(cells.includes("8%") && cells.includes("12%"), "published and your value with units");
  assert.match(html, /1 assumption differs from the published case/);
  assert.match(html, /Change to member savings, every firm size:<\/span> <span[^>]*>-4 points/);
});

test("an invalid input shows the error and disables every action", () => {
  const inputs = { ...syntheticV5, mixSmall: 50 };
  const run = runReport(inputs);
  assert.ok(run.error);
  const html = render(inputs);
  assert.ok(html.includes("These assumptions cannot be calculated"));
  assert.ok(html.includes(esc(run.error!)));
  for (const a of ["view-analysis", "generate", "save"]) assert.match(button(html, a)!, / disabled=""/, a);
  assert.ok(!html.includes(`data-exhibit="${summaryKpis.exhibitId}"`), "no outcomes");
});

test("a cash breach is the financial result, said once, never a blocked action", () => {
  const html = render({ ...syntheticV5, fundingMode: 0, seedAmount: 50 });
  assert.match(html, /data-assessment="(additional-funding|not-sustainable)"/);
  assert.doesNotMatch(html, /data-warning="funding"/);
  assert.ok(!/ disabled=""/.test(button(html, "view-analysis")!));
});

test("Preparing while generating; no Save Scenario without a host", () => {
  const html = render(syntheticV5, { generating: true, onSave: undefined });
  assert.ok(html.includes("Preparing…"));
  assert.match(button(html, "generate")!, / disabled=""/);
  assert.equal(button(html, "save"), undefined);
});
