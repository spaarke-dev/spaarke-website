import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { exhibitById, reportById } from "@/lib/reports/registry";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { reportsFor } from "@/components/scenario/investor/shell-state";
import { REPORT_INTEGER_KEYS, runReport } from "@/components/scenario/investor/report-run";
import { readExhibit } from "./ExhibitView";
import { assumptionFamilies, ReportView } from "./ReportView";

// React escapes text; compare against the escaped form.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const REPORTS = ["summary", "member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"];

const render = (reportId: string, inputs: InvestorV5Inputs) =>
  renderToStaticMarkup(
    <ReportView report={reportById(reportId)!} inputs={inputs} run={runReport(inputs)} integerKeys={REPORT_INTEGER_KEYS} onChange={() => undefined} scenarioLabel="Medium · Standard" versionLine="Engine v00.00 | Model v00.00" />,
  );

/** What a report shows for a result: each exhibit's conclusion, metric values and table cells. */
function expected(reportId: string, inputs: InvestorV5Inputs) {
  const r = calculate(inputs);
  // R0 in ReportView is still the headline table (the dashboard exhibits render in SummaryDashboard,
  // task 101, mounted by the integrator): its metric values, and the first exhibit's conclusion line.
  if (reportId === "summary") {
    const read = readExhibit(exhibitById("summary.headlines")!, r);
    return [exhibitById(reportById(reportId)!.exhibits[0])!.conclusion(r), ...read.metrics.map((m) => m.text), ...read.rows.flatMap((row) => row.cells)];
  }
  return reportById(reportId)!.exhibits.flatMap((id) => {
    const read = readExhibit(exhibitById(id)!, r);
    return [read.conclusion, ...read.metrics.map((m) => m.text), ...read.rows.flatMap((row) => row.cells)];
  });
}

test("investors see R0 to R5, and R6 is not among them", () => {
  assert.deepEqual(reportsFor("investor").map((r) => r.reportId), REPORTS);
});

for (const id of REPORTS) {
  test(`${id}: renders its anatomy, exhibits, conclusions and metric values for syntheticV5`, () => {
    const report = reportById(id)!;
    const html = render(id, syntheticV5);
    const r = calculate(syntheticV5);
    assert.match(html, new RegExp(`<h2[^>]*>${esc(report.title)}</h2>`));
    assert.ok(html.includes(esc(report.question)), "question");
    assert.ok(html.includes(esc(report.methodology)), "methodology");
    for (const d of report.disclosures) assert.ok(html.includes(esc(d)), "disclosure");
    // The computed conclusion line is the first exhibit's.
    const line = html.match(/data-report-conclusion=""[^>]*>([^<]*)</)?.[1];
    assert.equal(line, esc(exhibitById(report.exhibits[0])!.conclusion(r)), "conclusion line");
    // R0 is one table (Ralph's UAT, 2026-12-13): measure, report link, value; no tiles and no assumption panel.
    if (id === "summary") assert.ok(html.includes(`data-exhibit="summary.headlines"`) && html.includes("<table"), "summary table");
    for (const e of id === "summary" ? [] : report.exhibits) {
      assert.ok(html.includes(`data-exhibit="${e}" data-variant="interactive"`), `${e} interactive`);
      assert.ok(html.includes(`aria-label="Assumptions for ${esc(exhibitById(e)!.title)}"`), `${e} assumptions`);
    }
    for (const text of expected(id, syntheticV5)) assert.ok(html.includes(esc(text)), `${id} shows ${text}`);
    // Identity: the scenario bar's labels, current inputs and the lab's version line.
    assert.ok(html.includes("Scenario: Medium · Standard"));
    assert.ok(html.includes("As of Current inputs"));
    assert.ok(html.includes("Engine v00.00 | Model v00.00"));
    // Every chart has its table; inputs are labeled.
    assert.equal((html.match(/<svg[^>]*role="img"/g) ?? []).length <= (html.match(/<table/g) ?? []).length, true);
    for (const m of html.matchAll(/<input id="([^"]+)"/g)) assert.ok(html.includes(`for="${m[1]}"`), `input ${m[1]} labeled`);
    // Evidence models as collapsed expanders.
    for (const ev of report.evidence) assert.ok(html.includes(`data-evidence="${report.evidence.join(" ")}"`), ev);
    assert.doesNotMatch(html, /<details open/);
    assert.doesNotMatch(html, /—/);
  });
}

test("headings run in order: h2 report, h3 exhibits, h4 within", () => {
  for (const id of REPORTS) {
    const levels = [...render(id, syntheticV5).matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
    assert.equal(levels[0], 2, id);
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, `${id}: h${levels[i - 1]} then h${levels[i]}`);
  }
});

test("R0 links each headline's report and shows the same values as that report", () => {
  const html = render("summary", syntheticV5);
  const r = calculate(syntheticV5);
  for (const h of SUMMARY_HEADLINES) {
    assert.ok(html.includes(`href="?report=${h.reportId}" data-report-link="${h.reportId}"`), h.reportId);
    const v = h.metric.read(r);
    const shown = v === null ? "N/A" : h.metric.format(v);
    assert.ok(render(h.reportId, syntheticV5).includes(esc(shown)), `${h.metric.metricId} in ${h.reportId}`);
  }
  assert.doesNotMatch(html, /investment-value/);
});

test("each exhibit's assumptions are catalog inputs of the report, grouped by family", () => {
  for (const id of REPORTS) {
    for (const e of reportById(id)!.exhibits) {
      const fams = assumptionFamilies(id, exhibitById(e)!);
      assert.ok(fams.length > 0, `${e} has assumptions`);
      for (const f of fams) assert.ok(f.fields.length > 0);
    }
  }
});

test("all reports update after an input change", () => {
  const changed: InvestorV5Inputs = { ...syntheticV5, launches3: syntheticV5.launches3 + 4 };
  const priced: InvestorV5Inputs = { ...syntheticV5, priceAdjustment: syntheticV5.priceAdjustment + 10 };
  for (const id of REPORTS) {
    const before = render(id, syntheticV5);
    // A change to launches moves the network reports; a change to the price moves every report.
    for (const next of [changed, priced]) {
      const want = expected(id, next);
      const html = render(id, next);
      for (const text of want) assert.ok(html.includes(esc(text)), `${id} shows ${text} after the change`);
    }
    assert.notEqual(render(id, priced), before, `${id} changes with the price`);
  }
  for (const id of ["summary", "enterprise-scale", "financial-performance", "capital-requirements"]) assert.notEqual(render(id, changed), render(id, syntheticV5), `${id} changes with launches3`);
});

test("invalid inputs show the reason instead of figures", () => {
  const html = render("summary", { ...syntheticV5, launches1: -5 });
  assert.match(html, /role="alert"/);
  assert.doesNotMatch(html, /data-exhibit=/);
});
