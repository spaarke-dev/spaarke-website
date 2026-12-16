import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { capitalAssessment, summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import { readExhibit } from "@/components/reports/ExhibitView";
import { runReport } from "@/components/scenario/investor/report-run";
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

test("shows the headline metrics, key assumptions and the financial result; the foot of the review is gone", () => {
  const html = render(syntheticV5);
  const run = runReport(syntheticV5);
  assert.ok(run.result);
  for (const m of readExhibit(summaryKpis, run.result).metrics.filter((m) => m.id !== "fundingSelected")) assert.ok(html.includes(esc(m.text)), `KPI value ${m.id}`);
  assert.ok(html.includes(esc(capitalAssessment(run.result).headline)));
  assert.match(html, /Your key assumptions/);
  assert.match(html, /data-assumption="improvement"/);
  // Ralph, 2026-12-16: no comparison, action box, report readiness or closing note; the actions are Report tools.
  for (const gone of ["data-compare", "data-review-actions", "Report readiness", "Start again at The Market", "Explore Full Financial Analysis", "Generate Financial Presentation"]) assert.ok(!html.includes(gone), gone);
  for (const a of ["view-analysis", "generate", "save"]) assert.equal(button(html, a), undefined, a);
});

test("Save from Report tools shows the save form at the top of the case", () => {
  assert.doesNotMatch(render(syntheticV5), /data-save-panel/);
  const html = render(syntheticV5, { saveOpen: true, onSaveClose: noop });
  assert.match(html, /data-save-panel=""/);
  assert.ok(html.indexOf("data-save-panel") < html.indexOf(`data-exhibit="${summaryKpis.exhibitId}"`), "above the metrics");
  assert.match(html, /data-save-name=""/);
  assert.ok(!/ disabled=""/.test(button(html, "save")!));
  assert.doesNotMatch(render(syntheticV5, { saveOpen: true, onSave: undefined }), /data-save-panel/, "no form without a host");
});

test("an invalid input shows the error; the save form cannot save it", () => {
  const inputs = { ...syntheticV5, mixSmall: 50 };
  const run = runReport(inputs);
  assert.ok(run.error);
  const html = render(inputs, { saveOpen: true });
  assert.ok(html.includes("These assumptions cannot be calculated"));
  assert.ok(html.includes(esc(run.error!)));
  assert.match(button(html, "save")!, / disabled=""/);
  assert.ok(!html.includes(`data-exhibit="${summaryKpis.exhibitId}"`), "no outcomes");
});

test("a cash breach is the financial result, said once", () => {
  const html = render({ ...syntheticV5, fundingMode: 0, seedAmount: 50 });
  assert.match(html, /data-assessment="(additional-funding|not-sustainable)"/);
  assert.doesNotMatch(html, /data-warning="funding"/);
});
