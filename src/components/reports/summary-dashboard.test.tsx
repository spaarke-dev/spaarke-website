import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { ReportTarget } from "@/lib/reports/types";
import { assessFunding } from "@/lib/reports/funding-assessment";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { SUMMARY_SOURCES, summaryCapital, summaryKpis, summaryNetwork, summaryTrajectory } from "@/lib/reports/exhibits/summary-dashboard";
import { investmentSource, STAFF_EXHIBITS } from "@/lib/reports/staff-exhibits";
import { SYNTHETIC_STAFF_INVESTMENT } from "@/lib/reports/r6/fixture";
import { executiveOverview, exhibitDescriptions, exhibitHeadlines, troughWindow } from "@/lib/reports/executive-overview";
import { readExhibit } from "./ExhibitView";
import { formatUnit, SERIES_COLORS } from "./format";
import { SvgPlot } from "./SvgChart";
import { FinancialMetrics, SUMMARY_COLORS, SummaryDashboard, SUMMARY_DASHBOARD_TITLE, SUMMARY_REPORT_NAME } from "./SummaryDashboard";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const hrefFor = (t: ReportTarget) => `?report=${t.report}&tab=${t.tab ?? "analysis"}${t.exhibit ? `&exhibit=${t.exhibit}` : ""}`;

const r = calculate(syntheticV5);
const short = calculate({ ...syntheticV5, seedAmount: 1000, fundingMode: 0 });
const negative = calculate({ ...syntheticV5, priceAdjustment: -40 });
const staff = { exhibits: STAFF_EXHIBITS, result: investmentSource(SYNTHETIC_STAFF_INVESTMENT, { outputs: r }) };
const render = (props: Partial<Parameters<typeof SummaryDashboard>[0]> = {}) =>
  renderToStaticMarkup(<SummaryDashboard result={r} audience="investor" hrefFor={hrefFor} {...props} />);
const renderFor = (result: typeof r, props: Partial<Parameters<typeof SummaryDashboard>[0]> = {}) =>
  renderToStaticMarkup(<SummaryDashboard result={result} audience="investor" hrefFor={hrefFor} {...props} />);

/** The markup of one block, from its data-exhibit attribute to the next block's. */
function block(html: string, id: string): string {
  const start = html.indexOf(`data-exhibit="${id}"`);
  assert.ok(start >= 0, id);
  const open = html.lastIndexOf("<section", start);
  // Blocks are sibling sections; the block ends where the next top-level card or table begins.
  const next = html.slice(start + 1).search(/<section class="border-line rounded-2xl border bg-white flex|<details class="border-line rounded-2xl|<section class="border-line rounded-2xl border bg-white group/);
  return html.slice(open, next < 0 ? undefined : start + 1 + next);
}

/** The R6 values a staff render shows that no other block shows. */
function r6Texts(): string[] {
  const kpis = readExhibit(summaryKpis, r).metrics.map((m) => m.text);
  return STAFF_EXHIBITS.flatMap((e) => readExhibit(e, staff.result).metrics.map((m) => m.text)).filter((t) => !kpis.includes(t) && /\d/.test(t));
}

const ORDER = [
  "summary.kpis",
  "summary.network",
  "summary.trajectory",
  "member.value-capture",
  "summary.unit-economics",
  "summary.operating-leverage",
  "summary.capital",
  "summary.investment",
];
const PRIMARY = ["summary.network", "summary.trajectory", "member.value-capture", "summary.unit-economics", "summary.operating-leverage", "summary.capital"];

test("renders the assembled layout: header with the metrics button, 01 to 07 in order, no capital strip and no metrics row", () => {
  const html = render({ identity: { scenarioLabel: "Synthetic", asOf: "2026-12-13", versionLine: "Engine v00.00 | Model v00.00" } });
  assert.ok(html.includes(esc(SUMMARY_REPORT_NAME)));
  assert.ok(html.includes(esc(`${SUMMARY_DASHBOARD_TITLE}.`)));
  const at = ORDER.map((id) => html.indexOf(`data-exhibit="${id}"`));
  for (let i = 0; i < at.length; i++) assert.ok(at[i] >= 0 && (i === 0 || at[i] > at[i - 1]), `${ORDER[i]} in order`);
  for (const [n, name] of [
    ["01", "Commercial scale"],
    ["02", "Financial performance"],
    ["03", "Member value"],
    ["04", "Firm-MSO unit economics"],
    ["05", "Operating leverage"],
    ["06", "Capital &amp; sustainability"],
    ["07", "Enterprise &amp; investment value"],
  ])
    assert.ok(html.includes(`${n} / ${name}`), `${n} eyebrow`);
  // The header: one generated sentence and the four KPI figures, read from summary.kpis.
  const o = executiveOverview(r);
  assert.ok(html.includes(esc(o.narrative)));
  for (const c of o.cards) assert.ok(html.includes(esc(c.label)), c.label);
  for (const m of readExhibit(summaryKpis, r).metrics) assert.ok(html.includes(esc(m.text)), `KPI ${m.id}`);
  assert.match(html, /grid grid-cols-2 gap-2 lg:grid-cols-4/);
  // Every exhibit headline is the generated one.
  for (const h of Object.values(exhibitHeadlines(r))) assert.ok(html.includes(esc(h)), h);
  // The capital assessment strip is gone (UAT 2026-12-14); the header sentence keeps its capital clause.
  assert.doesNotMatch(html, /data-exhibit="summary.assessment"|Capital assessment/);
  // Financial Metrics & Supporting Reports opens from the header's list button; the bottom row is gone.
  const header = html.slice(0, html.indexOf('data-exhibit="summary.network"'));
  assert.match(header, /<button[^>]*aria-label="Financial metrics and supporting reports"[^>]*aria-haspopup="dialog"/);
  assert.doesNotMatch(html, /data-exhibit="summary.headlines"|\(expand\)/);
  assert.doesNotMatch(html, /<details open/);
  assert.ok(html.includes("Exhibits summary.kpis v1"));
  assert.ok(html.includes("summary.unit-economics v2"));
  assert.doesNotMatch(html, /—|SCHEMATIC/);
  // Headings never skip a level.
  const levels = [...html.matchAll(/<h([1-6])/g)].map((m) => Number(m[1]));
  assert.equal(levels[0], 3);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, `h${levels[i - 1]} then h${levels[i]}`);
});

test("the headline table (modal body): the headline values, each linked to its report, the supporting reports", () => {
  const html = renderToStaticMarkup(<FinancialMetrics result={r} audience="investor" level={3} nav={{ hrefFor }} />);
  assert.match(html, /<table[^>]*data-exhibit="summary.headlines"/);
  for (const h of SUMMARY_HEADLINES) {
    const v = h.metric.read(r);
    assert.ok(html.includes(esc(v === null ? "N/A" : h.metric.format(v))), h.metric.metricId);
    assert.ok(html.includes(esc(hrefFor({ report: h.reportId, tab: "analysis", exhibit: h.exhibitId }))), `${h.metric.metricId} link`);
  }
  assert.ok(html.includes("Supporting reports"));
  assert.doesNotMatch(html, /investment-value/);
});

const ALL = [...PRIMARY, "summary.investment"];
const KEY: Record<string, keyof ReturnType<typeof exhibitDescriptions>> = {
  "summary.network": "commercial",
  "summary.trajectory": "financial",
  "member.value-capture": "member",
  "summary.unit-economics": "unitEconomics",
  "summary.operating-leverage": "leverage",
  "summary.capital": "capital",
  "summary.investment": "investment",
};
const sentences = (t: string) => t.split(/(?<=[.])\s+(?=[A-Z])/).filter(Boolean);

test("every exhibit ends with a collapsed About this exhibit: one to three generated sentences and its report link; no View data or Assumptions", () => {
  for (const [audience, props] of [["investor", {}], ["staff", { audience: "staff" as const, staff }]] as const) {
    for (const result of [r, short, negative]) {
      const html = renderFor(result, props);
      const d = exhibitDescriptions(result, audience);
      for (const id of ALL) {
        const b = block(html, id);
        const text = d[KEY[id]];
        assert.match(b, /<details class="group" data-exhibit-about=""><summary aria-controls="about-[^"]+"/, `${id}: collapsed`);
        assert.ok(b.includes("About this exhibit"));
        assert.ok(b.includes(esc(text)), `${id}: description`);
        const n = sentences(text).length;
        assert.ok(n >= 1 && n <= 3, `${id}: ${n} sentences`);
        assert.doesNotMatch(text, /NaN|undefined|Infinity|—/);
        assert.doesNotMatch(text, /\bpartners?\b|\boffer\b|Palantir/i);
        assert.ok(!b.includes(">View data<") && !b.includes(">Assumptions<"), `${id}: no view data or assumptions links`);
        const links = id === "summary.investment" && audience !== "staff" ? [] : SUMMARY_SOURCES[id];
        for (const l of links) {
          assert.ok(b.includes(esc(hrefFor(l.target))), `${id}: ${l.label}`);
          assert.ok(b.includes(`>Open the ${esc(l.label)} report</a>`), `${id}: ${l.label} label`);
        }
        if (links.length === 0) assert.doesNotMatch(b.slice(b.indexOf("data-exhibit-about")), /<a /, `${id}: no link for investors`);
      }
    }
  }
  // 05 links both of its reports.
  assert.deepEqual(SUMMARY_SOURCES["summary.operating-leverage"].map((l) => l.target.report), ["enterprise-scale", "mso-profitability"]);
  assert.match(exhibitDescriptions(r, "investor").investment, /not yet available to investors/);
  assert.doesNotMatch(exhibitDescriptions(r, "investor").investment, /\d/);
});

test("every chart has its own row and an expand button with an accessible name; none in print", () => {
  const html = render();
  const charts = [...html.matchAll(/data-chart="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(charts.length, 8);
  for (const c of charts) assert.match(html, new RegExp(`<button type="button" aria-label="Expand chart: ${c.replace(/[$()|/]/g, "\\$&")}" aria-haspopup="dialog" class="[^"]*h-8 w-8[^"]*focus-visible:ring-2`), c);
  // Charts never share a row: the containers holding them are single-column.
  const stacks = [...html.matchAll(/<div class="([^"]*)" data-charts="">/g)].map((m) => m[1]);
  assert.equal(stacks.length, 4);
  for (const c of stacks) assert.doesNotMatch(c, /grid-cols/);
  assert.doesNotMatch(render({ print: true }), /Expand chart|data-chart-expand/);
});

test("print: static, no links, no buttons, no collapsed sections; the more capital measures print open", () => {
  const html = render({ print: true });
  for (const tag of ["<a ", "<button", "<details", "<summary"]) assert.ok(!html.includes(tag), tag);
  assert.ok(!html.includes(">View data<") && !html.includes(">Assumptions<"));
  assert.match(html, /data-more-capital=""/);
  assert.ok(html.includes("Initial 24-month capital requirement"));
  assert.ok(html.includes("Source: Enterprise Scale"));
  // The descriptions print open, and the headline table prints inline at the end.
  for (const t of Object.values(exhibitDescriptions(r, "investor"))) assert.ok(html.includes(esc(t)), t);
  assert.equal((html.match(/data-exhibit-about=""/g) ?? []).length, 7);
  assert.match(html, /<table[^>]*data-exhibit="summary.headlines"/);
  assert.ok(html.indexOf('data-exhibit="summary.headlines"') > html.indexOf('data-exhibit="summary.investment"'));
  assert.ok(html.includes("Financial Metrics &amp; Supporting Reports"));
  assert.doesNotMatch(html, /data-exhibit="summary.assessment"|Expand chart|aria-label="Financial metrics/);
});

test("06 follows assessFunding: funded, shortfall and not sustainable", () => {
  for (const [result, status, label] of [
    [r, "funded", "Funded through sustainability"],
    [short, "additional-funding", "Additional funding required"],
    [negative, "not-sustainable", "Sustainability not achieved"],
  ] as const) {
    assert.equal(assessFunding(result.network.funding, result.network.annual[4].ebitda).status, status);
    const html = renderFor(result);
    assert.equal(executiveOverview(result).assessment.label, label);
    assert.doesNotMatch(html, /data-exhibit="summary.assessment"/);
    assert.ok(html.includes(esc(exhibitHeadlines(result).capital)));
    assert.ok(html.includes(esc(exhibitDescriptions(result).capital)));
    assert.doesNotMatch(html, /near fully|modest/i);
  }
  // Shortfall: the first negative month marked on both charts, the $0 and minimum lines drawn.
  const html = renderFor(short);
  const first = short.network.funding.firstBreachMonth!;
  assert.equal((html.match(new RegExp(`data-marker="First negative M${first}"`, "g")) ?? []).length, troughWindow(short.network.funding.troughMonth).start <= first ? 2 : 1);
  assert.match(html, /data-reference="\$0"/);
  assert.match(html, /data-reference="Minimum liquidity/);
  // Funded: no first-negative marker; trough and sustained markers instead.
  const funded = render();
  assert.doesNotMatch(funded, /data-marker="First negative/);
  assert.match(funded, new RegExp(`data-marker="Trough M${r.network.funding.troughMonth}"`));
  assert.match(funded, new RegExp(`data-marker="Sustained M${r.network.funding.firstSustainedPositiveMonth}"`));
});

test("headlines and figures are truthful when EBITDA is negative: losses below zero, red loss bar, no NaN", () => {
  const html = renderFor(negative);
  assert.ok(html.includes("Growth has not yet reached operating earnings."));
  assert.ok(!html.includes("Growth translates into operating earnings."));
  assert.ok(!html.includes("The path to financial sustainability."));
  assert.ok(negative.maturity[0].gross < 0);
  assert.match(html, /data-split-bar="loss"/);
  assert.ok(html.includes("Gross loss"));
  assert.ok(html.includes(`fill="${SUMMARY_COLORS.red}"`), "negative bars in red");
  assert.ok(html.includes("Not within 60 months"));
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
});

test("zero and unavailable values read N/A, None or Not within 60 months, never NaN", () => {
  const empty = {
    ...r,
    maturity: r.maturity.map((y) => ({ ...y, revenue: 0, cost: 0, gross: 0, margin: null })),
    network: { ...r.network, funding: { ...r.network.funding, firstSustainedPositiveMonth: null, firstBreachMonth: null, gapToZero: 0, gapToMinimum: 0, minimumLiquidity: undefined, fundingToSustainability: undefined } },
  };
  const html = renderFor(empty);
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  const capital = block(html, "summary.capital");
  assert.ok(capital.includes(">None<"), "no gap reads None");
  assert.ok(capital.includes("Not within 60 months"));
  assert.ok(capital.includes(">N/A<"), "a missing figure reads N/A");
  assert.ok(block(html, "summary.unit-economics").includes("No Year 1 fee"));
});

test("the magnified trough shows the same monthly values as the full chart, around the trough", () => {
  for (const result of [r, short]) {
    const html = renderFor(result);
    const t = result.network.funding.troughMonth;
    const w = troughWindow(t);
    assert.ok(w.start <= t && t <= w.end);
    assert.match(html, new RegExp(`data-cash-chart="trough"><figure[^>]*data-window="${w.start}-${w.end}"`));
    assert.match(html, /data-cash-chart="full"><figure[^>]*data-window="1-60"/);
    // The charts' value tables: the window's cells equal the full series' cells for the same months.
    const cash = summaryCapital.series[0].values(result).map((v) => formatUnit("usd", v));
    const rowOf = (kind: string) => {
      const part = html.slice(html.indexOf(`data-cash-chart="${kind}"`));
      const row = part.slice(part.indexOf("<tbody>"), part.indexOf("</tbody>"));
      return [...row.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
    };
    assert.deepEqual(rowOf("full"), cash);
    assert.deepEqual(rowOf("trough"), cash.slice(w.start - 1, w.end));
    assert.match(html, new RegExp(`data-marker="Trough M${t}"`));
  }
});

test("chart values reconcile to the canonical exhibits' series", () => {
  const html = render();
  const table = (chart: string) => {
    const part = html.slice(html.indexOf(`data-chart="${esc(chart)}"`));
    const body = part.slice(part.indexOf("<tbody>"), part.indexOf("</tbody>"));
    return [...body.matchAll(/<tr><th scope="row">([^<]*)<\/th>([\s\S]*?)<\/tr>/g)].map((m) => [m[1], [...m[2].matchAll(/<td>([^<]*)<\/td>/g)].map((c) => c[1])] as const);
  };
  const fmt = (unit: Parameters<typeof formatUnit>[0], vs: (number | null)[]) => vs.map((v) => esc(formatUnit(unit, v)));
  const counts = table("Firm-MSOs (count)");
  assert.deepEqual(counts.map((c) => c[1]), ["launches", "live", "fullScope"].map((id) => fmt("count", summaryNetwork.series.find((s) => s.seriesId === id)!.values(r))));
  assert.deepEqual(table("Recognized revenue ($M)")[0][1], fmt("usd", networkAnnualRevenue.series.find((s) => s.seriesId === "revenue")!.values(r)));
  const money = table("Revenue / gross profit / EBITDA ($M)");
  assert.deepEqual(money.map((m) => m[1]), ["revenue", "gross", "ebitda"].map((id) => fmt("usd", summaryTrajectory.series.find((s) => s.seriesId === id)!.values(r))));
  const margins = table("Margin trend (%)");
  assert.deepEqual(margins.map((m) => m[1]), ["grossMargin", "ebitdaMargin"].map((id) => fmt("percent", summaryTrajectory.series.find((s) => s.seriesId === id)!.values(r))));
});

test("investors never see R6 values, even if a host passes them", () => {
  const texts = r6Texts();
  assert.ok(texts.length > 0, "the staff fixture has R6 figures to look for");
  for (const html of [render(), render({ staff }), render({ audience: "investor-plan", staff }), render({ staff, print: true })]) {
    assert.ok(html.includes("Not yet available to investors"));
    assert.match(html, /data-exhibit="summary.investment" data-variant="unavailable"/);
    assert.ok(html.includes("07 / Enterprise &amp; investment value"));
    assert.doesNotMatch(html, /data-exhibit="investment\./);
    assert.doesNotMatch(html, /investment-value/);
    assert.doesNotMatch(html, /x EBITDA|Illustrative EV/);
    for (const t of texts) assert.ok(!html.includes(esc(t)), `R6 value ${t} hidden`);
  }
});

test("staff see Year 5 EBITDA and the valuation matrix's multiples, the middle one highlighted", () => {
  const html = render({ audience: "staff", staff });
  const matrix = STAFF_EXHIBITS.find((e) => e.exhibitId === "investment.valuation-matrix")!;
  const multiples = matrix.table.rows(staff.result)[0].cells as number[];
  const ev = matrix.series.find((s) => s.seriesId === "evScenario")!.values(staff.result);
  multiples.forEach((m, i) => {
    assert.ok(html.includes(`${formatUnit("multiple", m)} EBITDA`), `${m}x`);
    assert.ok(html.includes(esc(formatUnit("usd", ev[i]))), `EV at ${m}x`);
  });
  assert.match(html, new RegExp(`data-multiple="${multiples[1]}" class="[^"]*border-\\[#2f4bc0\\]`));
  assert.ok(html.includes("Illustrative EV = EBITDA x multiple"));
  assert.ok(html.includes("Hypothetical multiples only; not market evidence, forecast or investor proceeds."));
  for (const e of STAFF_EXHIBITS) assert.ok(html.includes(`data-exhibit="${e.exhibitId}"`), e.exhibitId);
  for (const t of r6Texts()) assert.ok(html.includes(esc(t)), `R6 value ${t}`);
  assert.doesNotMatch(html, /Not yet available to investors/);
  assert.ok(html.includes(esc("?report=investment-value&tab=analysis")));
  assert.ok(!html.includes(esc("?report=investment-value&tab=assumptions")), "no assumptions link in the card");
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
  // A semantic color and a negative color: the loss bars take the negative color.
  const colored = renderToStaticMarkup(<SvgPlot label="t" periods={summaryTrajectory.periods} series={[{ ...usd[ebitda], color: "#111111", negativeColor: "#990000" }]} unit="usd" compact zeroLine />);
  const fills = [...colored.matchAll(/<rect [^>]*fill="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(fills, usd[ebitda].values.map((v) => (v! < 0 ? "#990000" : "#111111")));
});

test("SvgPlot keeps its old output without references or markers, and draws them when given", () => {
  const series = readExhibit(summaryCapital, r).series;
  const plain = renderToStaticMarkup(<SvgPlot label="cash" periods={summaryCapital.periods} series={series} unit="usd" />);
  assert.doesNotMatch(plain, /data-reference|data-marker|<desc>/);
  const top = 1e9;
  const marked = renderToStaticMarkup(
    <SvgPlot label="cash" periods={summaryCapital.periods} series={series} unit="usd" references={[{ value: top, label: "High line", tone: "warning" }]} markers={[{ index: 9, label: "M10 marker" }, { index: 20, label: "M21 marker", tone: "good" }]} description="A description" />,
  );
  assert.match(marked, /<svg[^>]*role="img"[^>]*aria-label="cash/);
  assert.match(marked, /<desc>A description<\/desc>/);
  assert.match(marked, /data-reference="High line"/);
  assert.match(marked, /data-marker="M10 marker"><line[^>]*stroke="#8b2525"/);
  assert.match(marked, /data-marker="M21 marker"><line[^>]*stroke="#14573a"/);
  // The axis range includes the reference line: its y sits inside the plot, not above it.
  const y = Number(marked.match(/data-reference="High line"><line x1="[^"]+" x2="[^"]+" y1="([^"]+)"/)![1]);
  assert.ok(y >= 10, `reference at y=${y} inside the plot`);
});
