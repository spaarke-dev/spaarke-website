import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { ReportTarget } from "@/lib/reports/types";
import { assessFunding } from "@/lib/reports/funding-assessment";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { summaryCapital, summaryKpis, summaryTrajectory } from "@/lib/reports/exhibits/summary-dashboard";
import { investmentSource, STAFF_EXHIBITS } from "@/lib/reports/staff-exhibits";
import { SYNTHETIC_STAFF_INVESTMENT } from "@/lib/reports/r6/fixture";
import { readExhibit } from "./ExhibitView";
import { SERIES_COLORS } from "./format";
import { SvgPlot } from "./SvgChart";
import { SummaryDashboard, SUMMARY_DASHBOARD_TITLE } from "./SummaryDashboard";
import { executiveOverview, OVERVIEW_FOOTNOTE } from "@/lib/reports/executive-overview";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const hrefFor = (t: ReportTarget) => `?report=${t.report}&tab=${t.tab ?? "analysis"}${t.exhibit ? `&exhibit=${t.exhibit}` : ""}`;

const r = calculate(syntheticV5);
const staff = { exhibits: STAFF_EXHIBITS, result: investmentSource(SYNTHETIC_STAFF_INVESTMENT, { outputs: r }) };
const render = (props: Partial<Parameters<typeof SummaryDashboard>[0]> = {}) =>
  renderToStaticMarkup(<SummaryDashboard result={r} audience="investor" hrefFor={hrefFor} {...props} />);

/** The R6 values a staff render shows that no other block shows. */
function r6Texts(): string[] {
  const kpis = readExhibit(summaryKpis, r).metrics.map((m) => m.text);
  return STAFF_EXHIBITS.flatMap((e) => readExhibit(e, staff.result).metrics.map((m) => m.text)).filter((t) => !kpis.includes(t) && /\d/.test(t));
}

test("renders the dashboard: title, KPIs, blocks in order, collapsed metrics table", () => {
  const html = render({ identity: { scenarioLabel: "Synthetic", asOf: "2026-12-13", versionLine: "Engine v00.00 | Model v00.00" } });
  assert.ok(html.includes(esc(SUMMARY_DASHBOARD_TITLE)));
  const order = ["summary.kpis", "summary.assessment", "summary.trajectory", "summary.network", "summary.unit-economics", "summary.operating-leverage", "summary.capital", "summary.investment", "summary.headlines"];
  const at = order.map((id) => html.indexOf(`data-exhibit="${id}"`));
  for (let i = 0; i < at.length; i++) assert.ok(at[i] >= 0 && (i === 0 || at[i] > at[i - 1]), `${order[i]} in order`);
  for (const m of readExhibit(summaryKpis, r).metrics) assert.ok(html.includes(esc(m.text)), `KPI ${m.id}`);
  assert.match(html, /grid grid-cols-2 gap-3 lg:grid-cols-4/);
  // The streamlined top (Ralph's UAT, 2026-12-13): a narrative, simple card titles, the assessment and the footnote.
  const o = executiveOverview(r);
  assert.ok(html.includes(esc(o.narrative)));
  for (const c of o.cards) assert.ok(html.includes(esc(c.label)), c.label);
  assert.ok(html.includes(esc(o.assessment.headline)));
  assert.ok(html.includes(esc(OVERVIEW_FOOTNOTE)));
  // Financial Metrics & Supporting Reports: collapsed, the headline values, each linked.
  assert.match(html, /<details[^>]*data-exhibit="summary.headlines"/);
  assert.doesNotMatch(html, /<details open/);
  for (const h of SUMMARY_HEADLINES) {
    const v = h.metric.read(r);
    assert.ok(html.includes(esc(v === null ? "N/A" : h.metric.format(v))), h.metric.metricId);
    assert.ok(html.includes(esc(hrefFor({ report: h.reportId, tab: "analysis", exhibit: h.exhibitId }))), `${h.metric.metricId} link`);
  }
  assert.ok(html.includes("Exhibits summary.kpis v1"));
  assert.doesNotMatch(html, /—/);
  // Headings never skip a level.
  const levels = [...html.matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
  assert.equal(levels[0], 3);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, `h${levels[i - 1]} then h${levels[i]}`);
});

test("every block links to its report's Analysis view and its Data view; the headline cards carry no links", () => {
  const html = render();
  assert.ok(html.includes(esc("?report=enterprise-scale&tab=analysis&exhibit=network.annual-revenue")));
  assert.ok(html.includes(esc("?report=financial-performance&tab=analysis&exhibit=finance.five-year-summary")));
  assert.ok(html.includes(esc("?report=capital-requirements&tab=analysis&exhibit=capital.monthly-cash")));
  assert.ok(html.includes(esc("?report=mso-profitability&tab=analysis&exhibit=mso.unit-economics")));
  assert.ok(html.includes(esc("?report=enterprise-scale&tab=analysis&exhibit=scale.operating-leverage")));
  for (const report of ["enterprise-scale", "financial-performance", "capital-requirements", "mso-profitability", "member-value"]) assert.ok(html.includes(esc(`?report=${report}&tab=data`)), `${report} data`);
  const kpiBlock = html.slice(html.indexOf('data-exhibit="summary.kpis"'), html.indexOf('data-exhibit="summary.assessment"'));
  const cards = [...kpiBlock.matchAll(/data-metric="(firms5|revenue5|ebitda5|ebitdaMargin5)"[\s\S]*?<\/div>/g)];
  assert.equal(cards.length, 4);
  for (const k of cards) assert.doesNotMatch(k[0], /<a /, k[1]);
  assert.doesNotMatch(html.slice(html.indexOf('data-exhibit="summary.assessment"'), html.indexOf('data-exhibit="summary.trajectory"')), /<a /);
});

test("the capital banner's status matches assessFunding: funded and breach cases", () => {
  const funded = assessFunding(r.network.funding, r.network.annual[4].ebitda);
  assert.equal(funded.status, "funded");
  assert.match(render(), /data-exhibit="summary.assessment" data-status="funded"/);
  const short = calculate({ ...syntheticV5, seedAmount: 1000 });
  const a = assessFunding(short.network.funding, short.network.annual[4].ebitda);
  assert.notEqual(a.status, "funded");
  const html = renderToStaticMarkup(<SummaryDashboard result={short} audience="investor" hrefFor={hrefFor} />);
  assert.match(html, new RegExp(`data-exhibit="summary.assessment" data-status="${a.status}"`));
  assert.ok(html.includes(esc(a.headline)));
  // The cash chart marks the first month below zero and draws the zero and minimum lines.
  assert.match(html, new RegExp(`data-marker="Below zero from month ${short.network.funding.firstBreachMonth}"`));
  assert.match(html, /data-reference="Zero"/);
  assert.match(html, /data-reference="Minimum liquidity/);
  assert.doesNotMatch(render(), /data-marker=/, "no marker when cash never goes below zero");
});

test("investors never see R6 values, even if a host passes them", () => {
  const texts = r6Texts();
  assert.ok(texts.length > 0, "the staff fixture has R6 figures to look for");
  for (const html of [render(), render({ staff }), render({ audience: "investor-plan", staff })]) {
    assert.ok(html.includes("Not yet available to investors"));
    assert.doesNotMatch(html, /data-exhibit="investment\./);
    assert.doesNotMatch(html, /investment-value/);
    for (const t of texts) assert.ok(!html.includes(esc(t)), `R6 value ${t} hidden`);
  }
});

test("staff see the R6 exhibits in compact form", () => {
  const html = render({ audience: "staff", staff });
  for (const e of STAFF_EXHIBITS) assert.ok(html.includes(`data-exhibit="${e.exhibitId}"`), e.exhibitId);
  for (const t of r6Texts()) assert.ok(html.includes(esc(t)), `R6 value ${t}`);
  assert.doesNotMatch(html, /Not yet available to investors/);
  assert.ok(html.includes(esc("?report=investment-value&tab=analysis")));
  // Staff without an investment result: a labeled panel, no invented figure.
  assert.match(render({ audience: "staff" }), /Not computed for this view/);
});

test("negative EBITDA bars are drawn below zero", () => {
  const usd = readExhibit(summaryTrajectory, r).series.filter((s) => s.unit === "usd");
  const ebitda = usd.findIndex((s) => s.label === "Operating EBITDA");
  assert.ok(usd[ebitda].values[0]! < 0, "synthetic Year 1 EBITDA is negative");
  const svg = renderToStaticMarkup(<SvgPlot label="t" periods={summaryTrajectory.periods} series={usd} unit="usd" />);
  const zero = Number(svg.match(/<line x1="[^"]+" x2="[^"]+" y1="([^"]+)" y2="[^"]+" stroke="rgba\(10,10,10,0.45\)"/)![1]);
  const rects = [...svg.matchAll(/<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)" rx="2" fill="([^"]+)"/g)].filter((m) => m[3] === SERIES_COLORS[ebitda]);
  assert.equal(rects.length, 5);
  usd[ebitda].values.forEach((v, i) => {
    const y = Number(rects[i][1]);
    const h = Number(rects[i][2]);
    if (v! < 0) assert.equal(y, zero, `Year ${i + 1} starts at zero and runs down`);
    else assert.ok(Math.abs(y + h - zero) < 0.02, `Year ${i + 1} ends at zero`);
  });
});

test("SvgPlot keeps its old output without references or markers, and draws them when given", () => {
  const series = readExhibit(summaryCapital, r).series;
  const plain = renderToStaticMarkup(<SvgPlot label="cash" periods={summaryCapital.periods} series={series} unit="usd" />);
  assert.doesNotMatch(plain, /data-reference|data-marker|<desc>/);
  const top = 1e9;
  const marked = renderToStaticMarkup(
    <SvgPlot label="cash" periods={summaryCapital.periods} series={series} unit="usd" references={[{ value: top, label: "High line", tone: "warning" }]} markers={[{ index: 9, label: "M10 marker" }]} description="A description" />,
  );
  assert.match(marked, /<svg[^>]*role="img"[^>]*aria-label="cash/);
  assert.match(marked, /<desc>A description<\/desc>/);
  assert.match(marked, /data-reference="High line"/);
  assert.match(marked, /data-marker="M10 marker"/);
  // The axis range includes the reference line: its y sits inside the plot, not above it.
  const y = Number(marked.match(/data-reference="High line"><line x1="[^"]+" x2="[^"]+" y1="([^"]+)"/)![1]);
  assert.ok(y >= 10, `reference at y=${y} inside the plot`);
});
