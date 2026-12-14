import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { readExhibit } from "@/components/reports/ExhibitView";
import { exhibitById, reportById } from "./registry";
import { assessFunding } from "./funding-assessment";
import { staffExhibitById } from "./staff-exhibits";
import { networkAnnualRevenue } from "./exhibits/network-annual-revenue";
import { financeFiveYearSummary } from "./exhibits/finance-five-year-summary";
import { msoUnitEconomics } from "./exhibits/mso-unit-economics";
import {
  capitalAssessment,
  derivedShare,
  KPI_SOURCES,
  SUMMARY_DASHBOARD_EXHIBITS,
  SUMMARY_SOURCES,
  summaryCapital,
  summaryKpis,
  summaryNetwork,
  summaryOperatingLeverage,
  summaryTrajectory,
  summaryUnitEconomics,
  summaryUnitEconomicsV1,
  assumptionsTarget,
  dataTarget,
} from "./exhibits/summary-dashboard";

const FIXTURES = { syntheticV5, syntheticV5Catalogue, syntheticV5Mix };
const IDS = ["summary.kpis", "summary.trajectory", "summary.network", "summary.unit-economics", "summary.operating-leverage", "summary.capital"];

const series = (e: (typeof SUMMARY_DASHBOARD_EXHIBITS)[number], id: string, r: ReturnType<typeof calculate>) => e.series.find((s) => s.seriesId === id)!.values(r);
const metric = (e: (typeof SUMMARY_DASHBOARD_EXHIBITS)[number], id: string, r: ReturnType<typeof calculate>) => e.metrics.find((m) => m.metricId === id)!.read(r);

test("the dashboard exhibits are registered, approved, and listed first in the summary report", () => {
  assert.deepEqual(SUMMARY_DASHBOARD_EXHIBITS.map((e) => e.exhibitId), IDS);
  for (const e of SUMMARY_DASHBOARD_EXHIBITS) {
    assert.equal(exhibitById(e.exhibitId), e);
    assert.equal(e.status, "approved");
    assert.ok(e.variants.includes("card"), `${e.exhibitId} has a card variant`);
    assert.deepEqual(e.audiences, ["investor", "investor-plan", "staff"]);
  }
  assert.deepEqual(reportById("summary")?.exhibits, [...IDS, "summary.headlines"]);
});

test("headline KPIs reuse the reports' own metric definitions", () => {
  const [firms, revenue, ebitda] = summaryKpis.metrics;
  assert.equal(firms, networkAnnualRevenue.metrics.find((m) => m.metricId === "firms5"));
  assert.equal(revenue, networkAnnualRevenue.metrics.find((m) => m.metricId === "revenue5"));
  assert.equal(ebitda, financeFiveYearSummary.metrics.find((m) => m.metricId === "ebitda5"));
  for (const id of ["msoFee1", "msoCost1", "msoGross", "msoMargin1"]) {
    assert.equal(summaryUnitEconomics.metrics.find((m) => m.metricId === id), msoUnitEconomics.metrics.find((m) => m.metricId === id), id);
  }
});

test("derived ratios are labeled derived; the Value Capture Premium is labeled analysis", () => {
  for (const e of SUMMARY_DASHBOARD_EXHIBITS) {
    for (const m of e.metrics) if (/margin|share/i.test(m.metricId) && ["ebitdaMargin5", "centralShare5"].includes(m.metricId)) assert.match(m.label, /derived/, m.metricId);
    for (const s of e.series) if (["ebitdaMargin", "centralShare"].includes(s.seriesId)) assert.match(s.label, /derived/, s.seriesId);
  }
  const vcp = summaryUnitEconomics.metrics.find((m) => m.metricId === "vcpYear1")!;
  assert.equal(vcp.analysis, true);
  assert.match(vcp.label, /analysis, not revenue/);
  assert.equal(derivedShare(5, 0), null);
  assert.equal(derivedShare(-5, 10), -50);
});

for (const [name, inputs] of Object.entries(FIXTURES)) {
  const r = calculate(inputs);
  const a = r.network.annual;
  const fu = r.network.funding;

  test(`${name}: KPIs equal the engine's Year 5 fields; the margin is ebitda5 / revenue5`, () => {
    assert.equal(metric(summaryKpis, "firms5", r), a[4].live);
    assert.equal(metric(summaryKpis, "revenue5", r), a[4].revenue);
    assert.equal(metric(summaryKpis, "ebitda5", r), a[4].ebitda);
    assert.equal(metric(summaryKpis, "ebitdaMargin5", r), (a[4].ebitda / a[4].revenue) * 100);
  });

  test(`${name}: trajectory, network and leverage series select the annual schedules`, () => {
    assert.deepEqual(series(summaryTrajectory, "revenue", r), a.map((y) => y.revenue));
    assert.deepEqual(series(summaryTrajectory, "gross", r), a.map((y) => y.gross));
    assert.deepEqual(series(summaryTrajectory, "ebitda", r), a.map((y) => y.ebitda));
    assert.deepEqual(series(summaryTrajectory, "grossMargin", r), a.map((y) => y.margin));
    assert.deepEqual(series(summaryTrajectory, "ebitdaMargin", r), a.map((y) => (y.revenue > 0 ? (y.ebitda / y.revenue) * 100 : null)));
    assert.deepEqual(series(summaryNetwork, "launches", r), a.map((y) => y.launches));
    assert.deepEqual(series(summaryNetwork, "live", r), a.map((y) => y.live));
    assert.deepEqual(series(summaryNetwork, "fullScope", r), a.map((y) => y.fullScope));
    assert.deepEqual(series(summaryOperatingLeverage, "deliveryMargin", r), a.map((y) => y.margin));
    assert.deepEqual(series(summaryOperatingLeverage, "centralShare", r), a.map((y) => (y.revenue > 0 ? (y.central / y.revenue) * 100 : null)));
    // Units never mix within a chart group: every series is money, percent or count.
    for (const e of [summaryTrajectory, summaryNetwork, summaryOperatingLeverage, summaryUnitEconomics, summaryCapital]) for (const s of e.series) assert.equal(s.values(r).length, e.periods.length, `${e.exhibitId}.${s.seriesId}`);
  });

  test(`${name}: unit economics select the representative Firm-MSO`, () => {
    assert.equal(metric(summaryUnitEconomics, "msoFee1", r), r.maturity[0].revenue);
    assert.equal(metric(summaryUnitEconomics, "msoCost1", r), r.maturity[0].cost);
    assert.equal(metric(summaryUnitEconomics, "msoGross", r), r.maturity[0].gross);
    assert.equal(metric(summaryUnitEconomics, "msoMargin1", r), r.maturity[0].margin);
    assert.equal(metric(summaryUnitEconomics, "msoMargin5", r), r.maturity[4].margin);
    assert.equal(metric(summaryUnitEconomics, "vcpYear1", r), r.member[0].vcp);
    assert.deepEqual(series(summaryUnitEconomics, "margin", r), r.maturity.map((y) => y.margin));
    assert.match(summaryUnitEconomics.metrics.find((m) => m.metricId === "msoMargin5")!.label, /target/);
  });

  test(`${name}: capital sufficiency selects the funding summary and the 60-month cash line`, () => {
    assert.equal(metric(summaryCapital, "capitalSelected", r), fu.capitalSelected);
    assert.equal(metric(summaryCapital, "raise", r), fu.autoRaise24);
    assert.equal(metric(summaryCapital, "fundingToSustainability", r), fu.fundingToSustainability);
    assert.equal(metric(summaryCapital, "trough", r), fu.troughCash);
    assert.equal(metric(summaryCapital, "troughMonth", r), fu.troughMonth);
    assert.equal(metric(summaryCapital, "firstNegativeMonth", r), fu.firstBreachMonth);
    assert.equal(metric(summaryCapital, "minimumLiquidity", r), fu.minimumLiquidity);
    assert.equal(metric(summaryCapital, "gapToZero", r), fu.gapToZero);
    assert.equal(metric(summaryCapital, "gapToMinimum", r), fu.gapToMinimum);
    assert.equal(metric(summaryCapital, "sustainedMonth", r), fu.firstSustainedPositiveMonth);
    assert.deepEqual(series(summaryCapital, "cash", r), r.network.rows.map((m) => m.cash));
    assert.equal(series(summaryCapital, "cash", r).length, 60);
    assert.deepEqual(capitalAssessment(r), assessFunding(fu, a[4].ebitda));
  });

  test(`${name}: conclusions, tables and copy rules`, () => {
    for (const e of SUMMARY_DASHBOARD_EXHIBITS) {
      const read = readExhibit(e, r);
      assert.ok(read.conclusion.length > 0, e.exhibitId);
      for (const row of read.rows) assert.equal(row.cells.length + 1, read.headers.length, `${e.exhibitId}: ${row.label}`);
      const text = [read.conclusion, e.title, e.question, e.methodology, ...e.metrics.map((m) => m.label), ...e.series.map((s) => s.label)].join(" ");
      assert.doesNotMatch(text, /—|partner|\boffer\b/i, e.exhibitId);
    }
  });
}

test("capital assessment: a funded case and a breach case", () => {
  const funded = calculate(syntheticV5);
  assert.equal(capitalAssessment(funded).status, "funded");
  const short = calculate({ ...syntheticV5, seedAmount: 1000 });
  assert.notEqual(short.network.funding.firstBreachMonth, null, "the small seed breaches zero");
  const a = capitalAssessment(short);
  assert.equal(a.status, assessFunding(short.network.funding, short.network.annual[4].ebitda).status);
  assert.notEqual(a.status, "funded", "never green on a breach, whatever Year 5 EBITDA");
  assert.match(summaryCapital.conclusion(short), /below zero/);
});

test("every source link points at a report that lists the exhibit", () => {
  const links = [...Object.values(SUMMARY_SOURCES).flat(), ...Object.values(KPI_SOURCES)];
  for (const l of links) {
    assert.equal(l.target.tab, "analysis");
    const report = reportById(l.target.report);
    assert.ok(report, l.target.report);
    assert.ok(report.exhibits.includes(l.target.exhibit!), `${l.target.report} lists ${l.target.exhibit}`);
    const resolved = l.target.report === "investment-value" ? staffExhibitById(l.target.exhibit!) : exhibitById(l.target.exhibit!);
    assert.ok(resolved, l.target.exhibit);
  }
  for (const id of IDS.filter((i) => i !== "summary.kpis")) assert.ok(SUMMARY_SOURCES[id]?.length, `${id} has a source`);
  for (const m of summaryKpis.metrics) assert.ok(KPI_SOURCES[m.metricId], `${m.metricId} has a source`);
});

test("summary.unit-economics version 2 adds the derived cost share and margin change; version 1 stays registered", () => {
  assert.equal(summaryUnitEconomics.version, 2);
  assert.equal(exhibitById("summary.unit-economics", 1), summaryUnitEconomicsV1);
  assert.equal(exhibitById("summary.unit-economics"), summaryUnitEconomics);
  for (const inputs of Object.values(FIXTURES)) {
    const r = calculate(inputs);
    const y1 = r.maturity[0];
    assert.equal(metric(summaryUnitEconomics, "msoCostShare1", r), y1.revenue > 0 ? (y1.cost / y1.revenue) * 100 : null);
    assert.equal(metric(summaryUnitEconomics, "msoMarginChange", r), y1.margin === null || r.maturity[4].margin === null ? null : r.maturity[4].margin - y1.margin);
  }
  for (const id of ["msoCostShare1", "msoMarginChange"]) assert.match(summaryUnitEconomics.metrics.find((m) => m.metricId === id)!.label, /derived/);
  assert.equal(summaryUnitEconomics.metrics.find((m) => m.metricId === "msoMarginChange")!.format(19.53), "+19.5 percentage points");
  assert.equal(summaryUnitEconomics.metrics.find((m) => m.metricId === "msoMarginChange")!.format(-2), "-2.0 percentage points");
});

test("footer targets: Data and Assumptions views of the source report, the scenario left to the host", () => {
  const t = { report: "capital-requirements", tab: "analysis" as const, exhibit: "capital.monthly-cash" };
  assert.deepEqual(dataTarget(t), { report: "capital-requirements", tab: "data" });
  assert.deepEqual(assumptionsTarget(t), { report: "capital-requirements", tab: "assumptions" });
});