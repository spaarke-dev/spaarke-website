import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { exhibitById, reportById } from "@/lib/reports/registry";
import { reportHeadline } from "@/lib/reports/report-headlines";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { reportsFor } from "@/components/scenario/investor/shell-state";
import { REPORT_INTEGER_KEYS, runReport } from "@/components/scenario/investor/report-run";
import { readExhibit } from "./ExhibitView";
import type { DataTableDef, ExhibitDef } from "@/lib/reports/types";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { reportParameters, ReportView, type ReportViewProps } from "./ReportView";
import { executiveOverview, exhibitHeadlines, moneyK } from "@/lib/reports/executive-overview";
import { millions } from "@/components/scenario/format";
import { primarySize } from "@/lib/reports/exhibits/pitch";
import { MsoProfitabilityAnalysis, unitEconomicsFigures } from "./MsoProfitabilityReport";

// React escapes text; compare against the escaped form.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const REPORTS = ["summary", "member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"];

const render = (reportId: string, inputs: InvestorV5Inputs, extra: Partial<ReportViewProps> = {}) =>
  renderToStaticMarkup(
    <ReportView report={reportById(reportId)!} inputs={inputs} run={runReport(inputs)} integerKeys={REPORT_INTEGER_KEYS} onChange={() => undefined} scenarioLabel="Medium · Standard" versionLine="Engine v00.00 | Model v00.00" {...extra} />,
  );

/** What a report shows for a result: each exhibit's conclusion, metric values and table cells. */
/** The figures the Member Value report shows: the first exhibit's conclusion, then each section's cards. */
function memberValueShown(r: ReturnType<typeof calculate>): string[] {
  const text = (e: ExhibitDef<ReturnType<typeof calculate>>, id: string) => readExhibit(e, r).metrics.find((m) => m.id === id)!.text;
  const wf = exhibitById("member.value-waterfall")!;
  const gr = exhibitById("member.scale-economics")!;
  const t = r.alternatives.totals;
  const growth = gr.metrics.find((m) => m.metricId === "advantage0")!.read(r) === null ? [gr.conclusion(r)] : ["advantage0", "advantage50", "advantage100"].map((id) => text(gr, id));
  return [
    wf.conclusion(r),
    ...["savingsPercent", "premiumPercent", "netPercent"].map((id) => text(wf, id)),
    moneyK(r.bridge.comparableBaseline),
    moneyK(r.bridge.total),
    text(exhibitById("member.value-capture")!, "vcpYear1"),
    moneyK(t.statusQuo),
    moneyK(t.mlo),
    ...growth,
  ];
}

/** The figures the Capital Requirements report shows: the first exhibit's conclusion, then each section's cards. */
function capitalShown(r: ReturnType<typeof calculate>): string[] {
  const text = (id: string, metric: string) => readExhibit(exhibitById(id)!, r).metrics.find((m) => m.id === metric)!.text;
  const f = r.network.funding;
  const m = (k: number) => millions(Math.round(k / 100) * 100);
  return [
    exhibitById("capital.funding-summary")!.conclusion(r),
    m(f.fundingToSustainability!),
    m(f.capitalSelected!),
    m(f.autoRaise60),
    text("capital.monthly-cash", "trough"),
    text("capital.monthly-cash", "cash60"),
    f.firstSustainedPositiveMonth === null ? "Not within 60 months" : `Month ${f.firstSustainedPositiveMonth}`,
    text("revenue.recurring", "crr5"),
    text("revenue.recurring", "arr5"),
    text("finance.five-year-summary", "ebitda5"),
    m(r.tornado.combined.autoRaise60),
  ];
}

/** The figures the Financial Performance report shows: the first exhibit's conclusion, then each section's cards. */
function financialPerformanceShown(r: ReturnType<typeof calculate>): string[] {
  const text = (e: ExhibitDef<ReturnType<typeof calculate>>, id: string) => readExhibit(e, r).metrics.find((m) => m.id === id)!.text;
  const five = exhibitById("finance.five-year-summary")!;
  const bridge = exhibitById("finance.contribution-bridge")!;
  const cash = exhibitById("finance.revenue-to-cash")!;
  const lev = exhibitById("scale.revenue-delivery")!;
  const turn = r.network.annual.findIndex((y) => y.ebitda >= 0);
  return [
    five.conclusion(r),
    text(cash, "earned5"),
    text(five, "ebitda5"),
    turn < 0 ? "Not within 5 years" : `Year ${turn + 1}`,
    text(bridge, "contribution5"),
    text(bridge, "centralShare5"),
    ...["grossMargin1", "grossMargin5", "ebitdaMargin5"].map((id) => text(lev, id)),
    ...["collected5", "contractLiabilities5", "receivables5"].map((id) => text(cash, id)),
  ];
}

/** The reports whose Analysis is a set of numbered sections (owner briefs, 2026-12-16) rather than generic exhibits. */
const SECTIONED = ["member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"];

/** The figures the Enterprise Scale report shows: each section's cards, read from the canonical exhibits and engine outputs. */
function enterpriseScaleShown(r: ReturnType<typeof calculate>): string[] {
  const text = (id: string, metric: string) => readExhibit(exhibitById(id)!, r).metrics.find((m) => m.id === metric)!.text;
  const a = r.network.annual;
  const f = r.acquisition.launchFeasibility;
  return [
    exhibitById("revenue.recurring")!.conclusion(r),
    text("revenue.recurring", "crr5"),
    text("revenue.recurring", "arr5"),
    text("revenue.recurring", "signed5"),
    text("revenue.recurring", "live5"),
    text("network.annual-revenue", "revenue5"),
    text("finance.contribution-bridge", "central5"),
    a[4].revenue > 0 ? text("finance.contribution-bridge", "centralShare5") : "Not defined",
    ...(a[0].revenue > 0 && a[0].central > 0 ? [`${(a[4].central / a[0].central).toFixed(1)}\u00d7`] : []),
    text("scale.seasoned-margin", "blended5"),
    text("scale.seasoned-margin", "seasoned5"),
    text("scale.seasoned-margin", "firstYearShare5"),
    String(f.years[4].planned),
    text("scale.launch-feasibility", "beyondHorizon"),
  ];
}

/** The figures the Firm-MSO Profitability report shows: each section's cards, read from the canonical exhibits. */
function msoShown(r: ReturnType<typeof calculate>): string[] {
  const text = (id: string, metric: string) => readExhibit(exhibitById(id)!, r).metrics.find((m) => m.id === metric)!.text;
  const hours = exhibitById("mso.released-hours")!.metrics.find((m) => m.metricId === "releasedHours")!.read(r) as number;
  return [
    readExhibit(exhibitById("mso.member-payback", 1)!, r).metrics.find((m) => m.id === "payback")!.text,
    ...["peakExposure", "annualFee"].map((id) => text("mso.member-payback", id)),
    // Round 2: the launch investment is the engine's launch cost of the main size, never labeled total investment.
    moneyK(r.metrics.bySize[primarySize(r)]!.launchCost),
    ...["msoFee1", "msoMargin1"].map((id) => text("mso.unit-economics", id)),
    moneyK(r.maturity[0].cost),
    moneyK(r.maturity[0].gross),
    ...["msoMargin1", "msoMargin5"].map((id) => text("mso.maturity", id)),
    moneyK(r.maturity[4].gross),
    ...(hours > 0 ? [Math.round(hours).toLocaleString("en-US"), ...["modeledSaving", "modeledReduction"].map((id) => text("mso.released-hours", id))] : [exhibitById("mso.released-hours")!.conclusion(r)]),
  ];
}

function expected(reportId: string, inputs: InvestorV5Inputs) {
  const r = calculate(inputs);
  // R0 in ReportView is still the headline table (the dashboard exhibits render in SummaryDashboard,
  // task 101, mounted by the integrator): its metric values, and the first exhibit's conclusion line.
  if (reportId === "summary") {
    // The streamlined top states the scenario in one narrative sentence in place of the KPI exhibit's conclusion;
    // the headline table opens in a modal from the header (UAT 2026-12-14), so the KPI figures stand for it here.
    return [executiveOverview(r).narrative, ...executiveOverview(r).cards.map((c) => c.value)];
  }
  // R1 is the four-question Member Value report (owner brief, 2026-12-16): its cards' figures and the header's
  // conclusion line; each exhibit's own conclusion and rows are on the Data tab.
  if (reportId === "member-value") return memberValueShown(r);
  // R5 is the four-section Capital Requirements report (owner brief "06 Capital Efficiency", 2026-12-16): its cards'
  // figures and the header's conclusion line; each exhibit's own rows are on the Data tab.
  if (reportId === "capital-requirements") return capitalShown(r);
  // R4 is the four-section Financial Performance report (owner brief, 2026-12-16): its cards' figures and the header's
  // conclusion line; the schedules are on the Data tab.
  if (reportId === "financial-performance") return financialPerformanceShown(r);
  // R3 is the five-section Enterprise Scale report (owner brief, 2026-12-16): its cards' figures and the header's conclusion.
  if (reportId === "enterprise-scale") return enterpriseScaleShown(r);
  // R2 is the four-section Firm-MSO Profitability report (owner brief, 2026-12-16): its cards' figures.
  if (reportId === "mso-profitability") return msoShown(r);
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
    // Methodology and disclosures moved to Assumptions; Analysis links there.
    assert.ok(html.includes("How this is calculated"), "methodology link");
    const level4 = render(id, syntheticV5, { tab: "assumptions" });
    assert.ok(level4.includes(esc(report.methodology)), "methodology");
    for (const d of report.disclosures) assert.ok(level4.includes(esc(d)), "disclosure");
    // The computed conclusion line is the report's own headline (report-headlines.ts) or the first exhibit's.
    // On R0 the dashboard carries the conclusion itself, so the header does not repeat it.
    const line = html.match(/data-report-conclusion=""[^>]*>([^<]*)</)?.[1];
    if (id === "summary") assert.equal(line, undefined, "no repeated conclusion on R0");
    else assert.equal(line, esc(reportHeadline(id, r) ?? exhibitById(report.exhibits[0])!.conclusion(r)), "conclusion line");
    // R0 is the executive dashboard, with the headline table collapsed below it (task 101).
    if (id === "summary") {
      assert.ok(html.includes(esc(executiveOverview(r).narrative)) && html.includes("<table"), "summary dashboard and chart tables");
      // The refined layout (2026-12-14): generated exhibit headlines; each exhibit's Why this matters opens its report, never Data or Assumptions.
      // Block 07 is left out for investors (Ralph's UAT, 2026-12-14).
      // The six pitch exhibits and the sensitivities strip (2026-12-16).
      for (const [k, h] of Object.entries(exhibitHeadlines(r))) if (["recurring", "payback", "operating", "capital", "value", "growth", "risks"].includes(k)) assert.ok(html.includes(esc(h)), h);
      assert.equal((html.match(/data-exhibit-about=""/g) ?? []).length, 7, "exhibit descriptions (07 is staff only)");
      assert.ok(!html.includes(">View data</a>"), "no view data links in the cards");
      assert.ok(html.includes(">Open the Capital Requirements report</a>") && html.includes("report=capital-requirements"), "report link targets");
      assert.match(html, /aria-label="Financial metrics and supporting reports"/);
    }
    for (const e of id === "summary" ? [] : report.exhibits) {
      if (SECTIONED.includes(id)) assert.ok(html.includes(`id="exhibit-${e}"`) && html.includes(`data-exhibit="${e}"`), `${e} section`);
      else assert.ok(html.includes(`data-exhibit="${e}" data-variant="interactive"`), `${e} interactive`);
    }
    if (id === "member-value") for (const t of memberValueShown(r)) assert.ok(html.includes(esc(t)), t);
    if (id === "capital-requirements") {
      for (const t of capitalShown(r)) assert.ok(html.includes(esc(t)), t);
      // Four sections in the brief's order; all eight sensitivity cases by name; no controls on Analysis.
      assert.deepEqual([...html.matchAll(/>Report (0[1-4])</g)].map((x) => x[1]), ["01", "02", "03", "04"]);
      assert.equal((html.match(/data-sensitivities=""[\s\S]*?<\/ul>/)?.[0].match(/<li /g) ?? []).length, r.tornado.ranked.length, "every case");
      assert.doesNotMatch(html.split('data-evidence=')[0], /<input|<select/, "no controls in the sections");
    }
    if (id === "financial-performance") {
      assert.equal((html.match(/data-financial-performance=""/g) ?? []).length, 1, "four-section analysis");
      assert.equal((html.match(/<h3 id="fp-0[1-4]"/g) ?? []).length, 4, "four sections");
      assert.ok(html.includes('id="exhibit-scale.revenue-delivery"') && html.includes('data-chart="Revenue against delivery cost"'), "revenue against delivery cost and margins section");
      assert.ok(html.includes("report=capital-requirements") && html.includes("report=enterprise-scale"), "links to the related reports");
      // Engine 05.19: with no capex or tax entered, no free cash flow, net income or FCF-basis Rule of 40 is claimed.
      assert.doesNotMatch(html, /free cash flow is|data-metric="fcf5"|FCF basis/, "no unsupported cash metrics");
    }
    if (id === "enterprise-scale") {
      // Five numbered sections, then the two analyses held in other reports; no empty target card.
      assert.equal((html.match(/data-section-lead=""/g) ?? []).length, 5, "five sections");
      assert.ok(html.includes("data-moved=") && html.includes("No revenue target is set in this scenario."), "relocated analysis");
      for (const k of ["data-activation-gap", "data-network-gap", "data-central-share", "data-execution-gap"]) assert.ok(html.includes(k), k);
      assert.doesNotMatch(html, /\bpartners?\b|\boffer\b|NaN|undefined|Infinity|~/);
    }
    if (id === "mso-profitability") {
      // Each section names its basis; the margin section keeps the contract-year view apart; no realized-cash claim.
      assert.equal((html.match(/data-basis=""/g) ?? []).length >= 4, true, "bases");
      assert.ok(html.includes('id="exhibit-mso.contract-year"') && html.includes("is a different metric and is on the Data tab"), "contract-year basis kept apart");
      assert.doesNotMatch(html, /in contract year 1/, "no recognized-fee margin on the Analysis tab");
      assert.ok(!html.includes("Realized cash savings"), "no realized-cash claim");
      // Round 2 (owner review, 2026-12-16): sections 01 and 02.
      assert.ok(html.includes("Modest initial investment. Substantial recurring economic value.") && html.includes("A profitable recurring operating relationship."), "taglines");
      assert.ok(html.includes('data-metric="launchInvestment"') && !html.includes('data-metric="tmi"') && !/>Total member investment</.test(html), "launch investment, never total investment");
      assert.ok(html.includes("not a full payback") && html.includes("acquisition spend"), "recovery scope stated");
      assert.ok(html.includes("Full-scope first-contract-year run rate; not recognized annual P&amp;L."), "run-rate note");
      // Sections 01 and 02 as seen (the screen-reader tables aside): $M at one decimal or whole $K, never "$3,691.7K".
      const seen = html.split('id="exhibit-mso.maturity"')[0].replace(/<div class="sr-only" data-chart-table=""[\s\S]*?<\/table><\/div>/g, "");
      assert.doesNotMatch(seen, /\$\d{1,3},\d{3}(\.\d)?K|\$\d+\.\dK/, "no $3,691.7K-style labels");
    }
    // No assumptions pane beside the exhibits (UAT 2026-12-14): the Assumptions view holds them.
    assert.doesNotMatch(html, /Assumptions for |role="group"/, "no assumptions pane on Analysis");
    for (const text of expected(id, syntheticV5)) assert.ok(html.includes(esc(text)), `${id} shows ${text}`);
    // Identity: the scenario bar's labels, current inputs and the lab's version line.
    assert.ok(html.includes("Scenario: Medium · Standard"));
    assert.ok(html.includes("As of Current inputs"));
    assert.ok(html.includes("Engine v00.00 | Model v00.00"));
    // Every chart has its table; inputs are labeled.
    assert.equal((html.match(/<svg[^>]*role="img"/g) ?? []).length <= (html.match(/<table/g) ?? []).length, true);
    for (const m of html.matchAll(/<input id="([^"]+)"/g)) assert.ok(html.includes(`for="${m[1]}"`), `input ${m[1]} labeled`);
    // Owner decision (2026-12-16): no Evidence section; the reports cover the models.
    assert.ok(!html.includes("data-evidence=") && !html.includes("with its assumptions") && !/>Evidence: /.test(html), "no Evidence section");
    assert.doesNotMatch(html, /<details open/);
    assert.doesNotMatch(html, /—/);
  });
}

test("headings run in order: h2 report, h3 exhibits, h4 within, on every view", () => {
  for (const [id, tab] of REPORTS.flatMap((r) => (["analysis", "data", "assumptions"] as const).map((t) => [r, t] as const))) {
    const levels = [...render(id, syntheticV5, { tab, dataTables: [synthetic(id)] }).matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
    assert.equal(levels[0], 2, id);
    for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, `${id}: h${levels[i - 1]} then h${levels[i]}`);
  }
});

test("R0 links each headline's report and shows the same values as that report", () => {
  const html = render("summary", syntheticV5);
  const r = calculate(syntheticV5);
  for (const h of SUMMARY_HEADLINES) {
    // The exhibit cards link each headline's report (the metrics table itself opens in a modal).
    assert.ok(html.includes(`href="?report=${h.reportId}`), h.reportId);
    const v = h.metric.read(r);
    // Round 2: the Firm-MSO report shows its gross profit card in $M or whole $K (the exhibit keeps its released format).
    const shown = v === null ? "N/A" : h.reportId === "mso-profitability" && h.metric.metricId === "msoGross" ? moneyK(v) : h.metric.format(v);
    assert.ok(render(h.reportId, syntheticV5).includes(esc(shown)), `${h.metric.metricId} in ${h.reportId}`);
  }
  assert.doesNotMatch(html, /investment-value/);
});

test("the Analysis view has no assumptions pane; the Assumptions view still lists and edits the report's parameters", () => {
  for (const id of REPORTS.filter((r) => r !== "summary")) {
    const analysis = render(id, syntheticV5);
    assert.doesNotMatch(analysis, /Assumptions for /, `${id}: no pane`);
    assert.doesNotMatch(analysis, /<input /, `${id}: no assumption fields on Analysis`);
    const view = render(id, syntheticV5, { tab: "assumptions" });
    // Only the parameters that apply to these inputs (the launch switch, 2026-12-15).
    const params = reportParameters(id, syntheticV5).flatMap((g) => g.entries);
    assert.ok(params.length > 0, `${id} has parameters`);
    assert.equal((view.match(/<li data-param=/g) ?? []).length, params.length, `${id}: every parameter that applies is listed`);
    assert.match(view, /<input /, `${id}: editable fields`);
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

// ----- The three views (executive summary design v02) -----

/** A synthetic data table: invented figures only, with a total, a subtotal and a negative. */
const synthetic = (reportId: string): DataTableDef<InvestorV5Outputs> => ({
  tableId: `${reportId}.synthetic`,
  version: 3,
  reportId,
  title: "Synthetic schedule",
  period: "year",
  columns: () => ["Line", "Year 1", "Year 2"],
  rows: () => [
    { label: "Fees", cells: [1200, 3400], unit: "usd-k" },
    { label: "Delivery cost", cells: [-800, -1500], unit: "usd-k", note: "Shown as a negative" },
    { label: "Gross profit", cells: [400, 1900], unit: "usd-k", emphasis: "subtotal" },
    { label: "Margin", cells: [12.5, null], unit: "percent" },
    { label: "EBITDA", cells: [-250, 700], unit: "usd-k", emphasis: "total" },
  ],
  dependsOn: { outputs: ["synthetic.output"], parameters: ["priceAdjustment"] },
  notes: ["Synthetic note for the test."],
  audiences: ["investor"],
  engine: "investor-v5",
});

test("Analysis is the default view; the tablist carries its ARIA", () => {
  const html = render("member-value", syntheticV5);
  assert.match(html, /data-tab="analysis"/);
  assert.match(html, /role="tablist"/);
  const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
  assert.equal(tabs.length, 3);
  for (const t of tabs) {
    assert.match(t, /aria-selected="(true|false)"/);
    const controls = t.match(/aria-controls="([^"]+)"/)?.[1];
    assert.ok(controls && html.includes(`id="${controls}"`), "each tab controls a panel");
  }
  assert.match(tabs[0], /aria-selected="true"/);
  assert.match(tabs[0], /tabindex="0"/);
  assert.match(tabs[1], /tabindex="-1"/);
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 3);
  assert.equal((html.match(/role="tabpanel"[^>]*hidden/g) ?? []).length, 2, "the other two panels are empty and hidden");
  // Exhibits carry stable ids for ?exhibit=.
  for (const e of reportById("member-value")!.exhibits) assert.ok(html.includes(`id="exhibit-${e}"`), e);
});

test("a breadcrumb leads back to the summary on every report but the summary", () => {
  const html = render("member-value", syntheticV5, { tab: "data", dataTables: [] });
  assert.match(html, /<nav aria-label="Breadcrumb"/);
  assert.ok(html.includes('aria-label="Back to Summary"'));
  assert.match(html, /aria-current="page"[^>]*>Data</);
  assert.ok(html.includes(esc(reportById("member-value")!.title)));
  assert.doesNotMatch(render("summary", syntheticV5), /aria-label="Breadcrumb"/);
});

test("Data shows each table with its units, emphasis, negatives, notes and the export slot", () => {
  const table = synthetic("member-value");
  const html = render("member-value", syntheticV5, { tab: "data", dataTables: [table], renderExport: (ids) => <span data-export={ids.join(" ")}>Export</span> });
  assert.match(html, /data-tab="data"/);
  assert.ok(html.includes('id="table-member-value.synthetic"'));
  assert.ok(html.includes("Synthetic schedule"));
  assert.ok(html.includes("Annual"));
  assert.ok(html.includes(">Unit<"));
  assert.ok(html.includes(">USD K<") && html.includes(">%<"), "units per row");
  assert.ok(html.includes(">Year 1<") && html.includes(">Year 2<") && html.includes(">Line<"), "columns");
  assert.ok(html.includes("-$800.0K") && html.includes("-$250.0K"), "negatives keep their minus sign");
  assert.ok(html.includes("12.5%") && html.includes(">N/A<"), "percent and a missing figure");
  assert.match(html, /data-emphasis="total"[^>]*font-semibold/);
  assert.match(html, /data-emphasis="subtotal"[^>]*font-semibold/);
  assert.ok(html.includes("Synthetic note for the test."));
  assert.ok(html.includes("Shown as a negative"));
  assert.ok(html.includes('data-export="member-value.synthetic"'));
  assert.match(html, /sticky left-0/);
  assert.doesNotMatch(html, /data-exhibit=/, "Analysis is not rendered");
});

test("Data without tables says so; Analysis keeps the exhibits", () => {
  const html = render("capital-requirements", syntheticV5, { tab: "data", dataTables: [] });
  assert.ok(html.includes("No supporting tables for this report yet."));
  assert.ok(render("summary", syntheticV5, { tab: "data", dataTables: [synthetic("summary")] }).includes("Synthetic schedule"), "R0 shows its own tables");
});

test("Assumptions shows current against preset, a Changed badge and a reset for a changed field", () => {
  const changed: InvestorV5Inputs = { ...syntheticV5, priceAdjustment: syntheticV5.priceAdjustment + 5 };
  const html = render("member-value", changed, { tab: "assumptions", baseline: syntheticV5, dataTables: [synthetic("member-value")] });
  assert.match(html, /data-tab="assumptions"/);
  const item = html.match(/<li data-param="priceAdjustment"[\s\S]*?<\/li>/)?.[0] ?? "";
  assert.ok(item, "the price is one of the report's parameters");
  assert.match(item, /data-changed=""/);
  assert.ok(item.includes(">Changed<"));
  assert.ok(item.includes(`data-current="">${syntheticV5.priceAdjustment + 5}%<`), "current value");
  assert.ok(item.includes(`data-preset="">${syntheticV5.priceAdjustment}%<`), "preset value");
  assert.ok(item.includes("Reset to preset"));
  assert.ok(item.includes("<input"), "editable in place");
  // Only the changed field carries the badge.
  assert.equal((html.match(/>Changed</g) ?? []).length, 1);
  assert.ok(html.includes("One is changed."));
  // Methodology, dependencies and versions, for exhibits and tables.
  for (const e of reportById("member-value")!.exhibits) assert.ok(html.includes(`data-depends="${e}"`), e);
  assert.ok(html.includes('data-depends="member-value.synthetic"'));
  assert.ok(html.includes("synthetic.output"));
  assert.match(html, /data-versions="">Engine v00\.00 \| Model v00\.00 · Report member-value v\d+ · Exhibit /);
  assert.ok(html.includes("Table member-value.synthetic v3"));
  // No baseline: no preset column and no badge.
  const plain = render("member-value", changed, { tab: "assumptions" });
  assert.doesNotMatch(plain, />Changed</);
  assert.doesNotMatch(plain, /data-preset=/);
});

test("the summary's Assumptions view lists every family; a report lists its own parameters", () => {
  const all = reportParameters("summary").flatMap((g) => g.entries.map((e) => e.id));
  for (const id of REPORTS.slice(1)) for (const g of reportParameters(id)) for (const e of g.entries) assert.ok(all.includes(e.id), `${e.id} in the summary`);
  const html = render("summary", syntheticV5, { tab: "assumptions", baseline: syntheticV5 });
  // Of those, the ones that apply to the inputs (the launch switch, 2026-12-15).
  assert.equal((html.match(/<li data-param=/g) ?? []).length, reportParameters("summary", syntheticV5).flatMap((g) => g.entries).length);
  assert.doesNotMatch(html, />Changed</);
  assert.doesNotMatch(html, /—/);
});

test("in the lab the report's identity, drill links and notes sit behind an (i) at the right of the report menu, not at the foot", () => {
  const reports = REPORTS.map((id) => reportById(id)!);
  for (const id of ["summary", "enterprise-scale"]) {
    const html = render(id, syntheticV5, { reports, onReport: () => undefined, notes: ["A test note."] });
    assert.match(html, /data-report-details=""/);
    assert.match(html, /aria-label="About this report: scenario, versions and notes"/);
    // Closed until opened: no drill paragraph or summary footer on the page.
    assert.doesNotMatch(html, /data-drill=""/);
    assert.doesNotMatch(html, /<footer[^>]*data-exhibit-identity=""/);
    assert.ok(html.indexOf("data-report-details") < html.indexOf('role="tabpanel"'), `${id}: beside the report menu`);
  }
  // Outside the lab the links stay at the foot.
  assert.match(render("enterprise-scale", syntheticV5), /data-drill=""/);
});

test("in the lab no question or introduction sits between the views and the first section (Ralph's review, 2026-12-16)", () => {
  const reports = REPORTS.map((id) => reportById(id)!);
  for (const id of REPORTS) {
    const report = reportById(id)!;
    const html = render(id, syntheticV5, { reports, onReport: () => undefined });
    assert.doesNotMatch(html, /data-report-intro=""|data-report-conclusion=""/, id);
    assert.ok(!html.includes(`>${esc(report.question)}<`), `${id}: no question`);
  }
});

test("every report section's anchor clears the held headers on desktop", () => {
  for (const id of REPORTS.slice(1)) {
    const html = render(id, syntheticV5);
    for (const m of html.matchAll(/<[a-z]+ id="exhibit-[^"]+"[^>]*>/g)) assert.match(m[0], /md:scroll-mt-\[calc\(var\(--site-h/, `${id}: ${m[0].slice(0, 60)}`);
  }
});

test("financial-performance and capital-requirements show free cash flow when capex and tax are entered (engine 05.19)", () => {
  const entered: InvestorV5Inputs = { ...syntheticV5, capex1: 600, capex3: 1200, depreciationLife: 3, taxRate: 21, badDebtRate: 1 };
  const fp = render("financial-performance", entered);
  for (const k of ['data-metric="fcf5"', 'data-metric="netIncome5"', 'data-metric="ruleOf40Fcf5"', "free cash flow is", "Bad debt of 1% of billed revenue"]) assert.ok(fp.includes(k), k);
  assert.doesNotMatch(fp, /NaN|undefined|Infinity|\bpartners?\b|\boffer\b/);
  const cr = render("capital-requirements", entered);
  assert.ok(cr.includes("also deduct capital expenditure and income tax paid"), "capital basis names capex and tax");
});

// Round 2 (owner review, 2026-12-16): Firm-MSO Profitability sections 01 and 02.
const MSO_LEVERS: Partial<InvestorV5Inputs> = { leverMode: 1, operatingSavings: 15, capabilityPremium: 5, capabilityCostShare: 40, transformationReduction: 30, transformationMonths: 10, ongoingEfficiency: 6, deliveryFloor: 60 };
const msoCases: [string, InvestorV5Inputs][] = [
  ["syntheticV5", syntheticV5],
  ["syntheticV5Mix", syntheticV5Mix],
  ["syntheticV5 with the levers", { ...syntheticV5, ...MSO_LEVERS } as InvestorV5Inputs],
  ["syntheticV5Mix with the levers", { ...syntheticV5Mix, ...MSO_LEVERS } as InvestorV5Inputs],
];

test("mso-profitability 02: the fee less each delivery cost line reconciles to gross profit and margin from unrounded values", () => {
  for (const [name, inputs] of msoCases) {
    const r = calculate(inputs);
    const y = r.maturity[0];
    const f = unitEconomicsFigures(r);
    const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${name}: ${a} != ${b}`);
    near(f.fee, y.revenue);
    near(f.cost, y.cost);
    near(f.fee - f.lines.reduce((t, l) => t + l.k, 0), y.gross);
    near(f.gross, y.gross);
    if (y.margin !== null) near(f.margin!, y.margin);
    if (r.levers !== null) assert.deepEqual(f.lines.map((l) => l.label), ["Existing operations", "New capabilities"], `${name}: the four-step waterfall`);
  }
});

test("mso-profitability 01 and 02: cards, qualifications and the focal recovery line", () => {
  for (const [name, inputs] of msoCases) {
    const r = calculate(inputs);
    const html = renderToStaticMarkup(<MsoProfitabilityAnalysis result={r} />);
    const e = r.metrics.bySize[primarySize(r)]!;
    const card = (id: string) => html.match(new RegExp(`data-metric="${id}"[\\s\\S]*?<dd[^>]*>([^<]*)<`))?.[1];
    assert.equal(card("launchInvestment"), moneyK(e.launchCost), name);
    assert.equal(card("msoGross"), moneyK(r.maturity[0].gross), name);
    assert.equal(card("msoCost1"), moneyK(r.maturity[0].cost), name);
    assert.equal((html.match(/data-focal=""/g) ?? []).length, 1, `${name}: one focal line`);
    assert.equal(html.includes("data-recovery-marker"), e.paybackAge !== null && e.paybackAge <= 18, `${name}: recovery marker`);
    if (e.tmi !== e.launchCost) assert.ok(html.includes(`total member investment of ${moneyK(e.tmi)}`), `${name}: launch cost against TMI`);
    if (r.levers !== null) assert.ok(html.includes("not the Value Capture Premium") && html.includes("which is not zero"), `${name}: lever cost lines qualified`);
    assert.doesNotMatch(html, /—|\bpartners?\b|\boffer\b|NaN|undefined|~/, name);
  }
});

test("mso-profitability 01: the chart runs past 18 months to show a later recovery", () => {
  const r = calculate(syntheticV5);
  const e = r.metrics.bySize.medium!;
  const late = { ...r, metrics: { ...r.metrics, bySize: { ...r.metrics.bySize, medium: { ...e, paybackAge: 24 } } } } as typeof r;
  const html = renderToStaticMarkup(<MsoProfitabilityAnalysis result={late} />);
  assert.ok(html.includes("Medium: month 24 recovery"), "milestone");
  assert.ok(html.includes('data-periods="30"'), "30 months");
  assert.ok(renderToStaticMarkup(<MsoProfitabilityAnalysis result={r} />).includes('data-periods="18"'), "the exhibit's 18 months otherwise");
});
