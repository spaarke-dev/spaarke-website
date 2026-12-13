import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { readExhibit } from "@/components/reports/ExhibitView";
import { exhibitById, reportById } from "./registry";
import { INVESTOR_REPORT_ORDER } from "./reports";
import { SUMMARY_HEADLINES, summaryHeadlines } from "./exhibits/summary";

// syntheticV5Mix (engine 05.04): the headlines read the mix-weighted firm, as the reports do.
const FIXTURES = { syntheticV5, syntheticV5Catalogue, syntheticV5Mix };

test("summary.headlines is registered and is the summary report's exhibit", () => {
  assert.equal(exhibitById("summary.headlines"), summaryHeadlines);
  // The executive dashboard's exhibits first (task 101); the headline table last.
  assert.deepEqual(reportById("summary")?.exhibits, ["summary.kpis", "summary.trajectory", "summary.network", "summary.unit-economics", "summary.operating-leverage", "summary.capital", "summary.headlines"]);
  assert.equal(summaryHeadlines.status, "approved");
});

test("one or more headlines for each report R1 to R5, each linking to a report that lists its exhibit", () => {
  const investorReports = INVESTOR_REPORT_ORDER.filter((id) => id !== "summary" && id !== "investment-value");
  assert.deepEqual([...new Set(SUMMARY_HEADLINES.map((h) => h.reportId))], investorReports);
  for (const h of SUMMARY_HEADLINES) {
    const report = reportById(h.reportId);
    assert.ok(report?.exhibits.includes(h.exhibitId), `${h.metric.metricId}: ${h.exhibitId} in ${h.reportId}`);
    assert.equal(h.reportTitle, report?.title);
  }
});

test("headline metrics are the source exhibits' own metric definitions", () => {
  for (const h of SUMMARY_HEADLINES) {
    const source = exhibitById(h.exhibitId);
    assert.ok(source?.metrics.includes(h.metric), `${h.metric.metricId} is the same object as in ${h.exhibitId}`);
  }
  assert.deepEqual(summaryHeadlines.metrics, SUMMARY_HEADLINES.map((h) => h.metric));
});

for (const [name, inputs] of Object.entries(FIXTURES)) {
  const r = calculate(inputs);

  test(`${name}: every summary value equals the same metric in its source report's exhibit`, () => {
    const summary = readExhibit(summaryHeadlines, r);
    for (const h of SUMMARY_HEADLINES) {
      const source = readExhibit(exhibitById(h.exhibitId)!, r);
      const there = source.metrics.find((m) => m.id === h.metric.metricId);
      const here = summary.metrics.find((m) => m.id === h.metric.metricId);
      assert.ok(there && here, h.metric.metricId);
      assert.equal(here.text, there.text, `${h.metric.metricId} displayed value`);
      assert.equal(here.label, there.label, `${h.metric.metricId} label`);
      assert.equal(h.metric.read(r), exhibitById(h.exhibitId)!.metrics.find((m: { metricId: string }) => m.metricId === h.metric.metricId)!.read(r));
      const row = summary.rows.find((x) => x.label === h.metric.label);
      assert.equal(row?.cells[1], there.text, `${h.metric.metricId} table value`);
    }
  });

  test(`${name}: conclusion, table shape and dependencies`, () => {
    const c = summaryHeadlines.conclusion(r);
    assert.match(c, /Year 5/);
    assert.doesNotMatch(c, /—|partner/i);
    const read = readExhibit(summaryHeadlines, r);
    for (const row of read.rows) assert.equal(row.cells.length + 1, read.headers.length);
  });
}

test("the conclusion states unfavorable results plainly", () => {
  const base = calculate(syntheticV5);
  const f = base.network.funding;
  const shortfall = { ...base, network: { ...base.network, funding: { ...f, firstBreachMonth: 7, gapToZero: 1500 } } };
  assert.match(summaryHeadlines.conclusion(shortfall), /Shortfall/);
  const breach = { ...base, network: { ...base.network, funding: { ...f, firstBreachMonth: null, minimumBreaches: 3 } } };
  assert.match(summaryHeadlines.conclusion(breach), /Reserve breach/);
  const loss = { ...base, network: { ...base.network, annual: base.network.annual.map((y) => ({ ...y, ebitda: -1200 })) } };
  assert.match(summaryHeadlines.conclusion(loss), /loss of/);
  const noRevenue = { ...base, network: { ...base.network, annual: base.network.annual.map((y) => ({ ...y, revenue: 0 })) } };
  assert.match(summaryHeadlines.conclusion(noRevenue), /no recognized revenue/);
  const unit = { ...base, maturity: base.maturity.map((y) => ({ ...y, gross: -10 })) };
  assert.match(summaryHeadlines.conclusion(unit), /does not cover its delivery cost/);
  // A real scenario with no funding: cash goes below zero.
  const unfunded = calculate({ ...syntheticV5, fundingMode: 0, seedAmount: 0, openingCash: 0 });
  if (unfunded.network.funding.firstBreachMonth !== null) assert.match(summaryHeadlines.conclusion(unfunded), /Shortfall/);
});
