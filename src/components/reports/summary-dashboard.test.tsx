import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { ReportTarget } from "@/lib/reports/types";
import { assessFunding } from "@/lib/reports/funding-assessment";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { SUMMARY_SOURCES, summaryCapital, summaryKpis, summaryTrajectory } from "@/lib/reports/exhibits/summary-dashboard";
import { GROWTH_LEAD, MEMBER_LEAD, memberValueWaterfallV2 as memberValueWaterfall, msoMemberPaybackV2 as msoMemberPayback, NOT_IN_PLAN, PAYBACK_LEAD, LEVERAGE_LEAD, recurringLead, revenueRecurringV2 as revenueRecurring, scaleRevenueDeliveryV2 as scaleRevenueDelivery } from "@/lib/reports/exhibits/pitch";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { investmentSource, STAFF_EXHIBITS } from "@/lib/reports/staff-exhibits";
import { SYNTHETIC_STAFF_INVESTMENT } from "@/lib/reports/r6/fixture";
import { CAPITAL_LEAD, SENSITIVITY_LEAD } from "@/lib/reports/executive-overview";
import { executiveOverview, exhibitDescriptions, exhibitHeadlines, headerSentence } from "@/lib/reports/executive-overview";
import { SUMMARY_NARRATIVE, SUMMARY_NARRATIVE_VERSION, VALUATION_AVAILABILITY } from "@/lib/reports/summary-narrative";
import { ExpandedChart } from "./SummaryModals";
import { readExhibit } from "./ExhibitView";
import { formatUnit, SERIES_COLORS } from "./format";
import { labeledIndices, SvgPlot } from "./SvgChart";
import { FinancialMetrics, SUMMARY_COLORS, SummaryDashboard, SUMMARY_DASHBOARD_TITLE, SUMMARY_REPORT_NAME } from "./SummaryDashboard";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const hrefFor = (t: ReportTarget) => `?report=${t.report}&tab=${t.tab ?? "analysis"}${t.exhibit ? `&exhibit=${t.exhibit}` : ""}`;

const r = calculate(syntheticV5);
const short = calculate({ ...syntheticV5, seedAmount: 1000, fundingMode: 0 });
const negative = calculate({ ...syntheticV5, priceAdjustment: -40 });
// Synthetic three-lever pricing and member inputs, so 05 draws its waterfall and 06 its two cost lines.
const LEVERS = { leverMode: 1, operatingSavings: 20, capabilityPremium: 10, capabilityCostShare: 50, transformationMonths: 12 };
const MEMBER = { newServiceRevenue: 600, newServiceMargin: 30, realizedMarginGain: 90, variableShareBaseline: 60, variableShareMlo: 20 };
const levers = calculate({ ...syntheticV5, ...LEVERS } as InvestorV5Inputs);
const entered = calculate({ ...syntheticV5, ...LEVERS, ...MEMBER } as InvestorV5Inputs);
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

// The six pitch exhibits (owner review, 2026-12-16), then the sensitivities strip.
const ORDER = ["summary.kpis", "revenue.recurring", "mso.member-payback", "scale.revenue-delivery", "summary.capital", "member.value-waterfall", "member.scale-economics", "capital.tornado"];
const EYEBROWS = [
  ["01", "Revenue and growth"],
  ["02", "Unit economics"],
  ["03", "Operating leverage"],
  ["04", "Capital efficiency"],
  ["05", "Member value"],
  ["06", "Member scale economics"],
] as const;
const SHOWN = ["recurring", "payback", "operating", "capital", "value", "growth", "risks"] as const;
const PRIMARY = ORDER.slice(1);

test("renders the assembled layout: header with the metrics button, the six exhibits in pairs, then the sensitivities strip (07 is staff only)", () => {
  const html = render({ identity: { scenarioLabel: "Synthetic", asOf: "2026-12-13", versionLine: "Engine v00.00 | Model v00.00" } });
  assert.ok(html.includes(esc(SUMMARY_REPORT_NAME)));
  assert.ok(html.includes(esc(`${SUMMARY_DASHBOARD_TITLE}.`)));
  const at = ORDER.map((id) => html.indexOf(`data-exhibit="${id}"`));
  for (let i = 0; i < at.length; i++) assert.ok(at[i] >= 0 && (i === 0 || at[i] > at[i - 1]), `${ORDER[i]} in order`);
  for (const [n, name] of EYEBROWS) assert.ok(html.includes(`${n} / ${name}`), `${n} eyebrow`);
  assert.ok(!html.includes("07 / Enterprise &amp; investment value"), "no 07 for investors");
  // Pairs: 01 and 02, 03 and 04, 05 and 06; the sensitivities take the full width.
  for (const [a, b] of [["revenue.recurring", "mso.member-payback"], ["scale.revenue-delivery", "summary.capital"], ["member.value-waterfall", "member.scale-economics"]]) {
    const row = html.slice(html.lastIndexOf('<div class="grid gap-4 lg:grid-cols-2">', html.indexOf(`data-exhibit="${a}"`)));
    const end = row.indexOf('<div class="grid gap-4 lg:grid-cols-2">', 1);
    const pair = end < 0 ? row : row.slice(0, end);
    assert.ok(pair.includes(`data-exhibit="${b}"`), `${a} and ${b} in one row`);
  }
  assert.match(html, /data-exhibit="capital.tornado" data-variant="strip"/);
  // The header: one generated sentence and the four KPI figures, read from summary.kpis.
  const o = executiveOverview(r);
  assert.ok(html.includes(esc(o.narrative)));
  for (const c of o.cards) assert.ok(html.includes(esc(c.label)), c.label);
  for (const m of readExhibit(summaryKpis, r).metrics) assert.ok(html.includes(esc(m.text)), `KPI ${m.id}`);
  assert.match(html, /grid grid-cols-2 gap-2 lg:grid-cols-4/);
  // Every exhibit headline is the generated one.
  const h = exhibitHeadlines(r);
  for (const k of SHOWN) assert.ok(html.includes(esc(h[k])), h[k]);
  assert.doesNotMatch(html, /data-exhibit="summary.assessment"|Capital assessment/);
  // Financial Metrics & Supporting Reports opens from the header's list button; the bottom row is gone.
  const header = html.slice(0, html.indexOf('data-exhibit="revenue.recurring"'));
  assert.match(header, /<button[^>]*aria-label="Financial metrics and supporting reports"[^>]*aria-haspopup="dialog"/);
  assert.doesNotMatch(html, /data-exhibit="summary.headlines"|\(expand\)/);
  assert.doesNotMatch(html, /<details open/);
  assert.ok(html.includes("Exhibits summary.kpis v2"));
  for (const e of [revenueRecurring, msoMemberPayback, scaleRevenueDelivery, memberValueWaterfall]) assert.ok(html.includes(`${e.exhibitId} v${e.version}`), e.exhibitId);
  assert.doesNotMatch(html, /—|SCHEMATIC|NaN/);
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
  "revenue.recurring": "recurring",
  "mso.member-payback": "payback",
  "scale.revenue-delivery": "operating",
  "summary.capital": "capital",
  "member.value-waterfall": "value",
  "member.scale-economics": "growth",
  "capital.tornado": "risks",
  "summary.investment": "investment",
};
/** The blocks an audience sees: 07 is staff only (Ralph's UAT, 2026-12-14). */
const blocksFor = (audience: string) => (audience === "staff" ? ALL : PRIMARY);
const sentences = (t: string) => t.split(/(?<=[.])\s+(?=[A-Z])/).filter(Boolean);

test("every exhibit ends with a collapsed Why this matters: one to three generated sentences and its report link; no View data or Assumptions", () => {
  for (const [audience, props] of [["investor", {}], ["staff", { audience: "staff" as const, staff }]] as const) {
    for (const result of [r, short, negative, levers, entered]) {
      const html = renderFor(result, props);
      const d = exhibitDescriptions(result, audience);
      for (const id of blocksFor(audience)) {
        const b = block(html, id);
        const text = d[KEY[id]];
        assert.match(b, /<details class="group" data-exhibit-about=""><summary aria-controls="about-[^"]+"/, `${id}: collapsed`);
        assert.ok(b.includes("Why this matters"));
        assert.ok(!b.includes("About this exhibit"));
        assert.ok(b.includes(esc(text)), `${id}: description`);
        const n = sentences(text).length;
        assert.ok(n >= 1 && n <= 3, `${id}: ${n} sentences`);
        assert.doesNotMatch(text, /NaN|undefined|Infinity|—/);
        assert.doesNotMatch(text, /\bpartners?\b|\boffer\b|Palantir/i);
        assert.ok(!b.includes(">View data<") && !b.includes(">Assumptions<"), `${id}: no view data or assumptions links`);
        const links = id === "summary.investment" && audience !== "staff" ? [] : SUMMARY_SOURCES[id];
        for (const l of links) {
          // Each opens its report at the top (Ralph, 2026-12-16), not the exhibit.
          assert.ok(b.includes(esc(hrefFor({ report: l.target.report, tab: "analysis" }))), `${id}: ${l.label}`);
          assert.ok(b.includes(`>Open the ${esc(l.label)} report</a>`), `${id}: ${l.label} label`);
        }
        if (links.length === 0) assert.doesNotMatch(b.slice(b.indexOf("data-exhibit-about")), /<a /, `${id}: no link for investors`);
      }
    }
  }
  // 03 links Financial Performance, where revenue against delivery cost moved (owner decision 2026-12-16).
  assert.deepEqual(SUMMARY_SOURCES["scale.revenue-delivery"].map((l) => l.target.report), ["financial-performance"]);
  assert.match(exhibitDescriptions(r, "investor").investment, /shows no figures to investors/);
  assert.doesNotMatch(exhibitDescriptions(r, "investor").investment, /\d/);
});

test("every chart has an expand button with an accessible name; the waterfall is drawn in the card; none in print", () => {
  // 05's waterfall and 06's advantage chart (owner mock, 2026-12-16) are drawn in the card, without an expand button.
  const inCard = ["Member value waterfall", "Member advantage as demand grows"];
  for (const [result, count] of [[r, 4], [entered, 4]] as const) {
    const html = renderFor(result);
    const charts = [...html.matchAll(/data-chart="([^"]+)"/g)].map((m) => m[1]).filter((c) => !inCard.includes(c));
    assert.equal(charts.length, count);
    for (const c of charts) assert.match(html, new RegExp(`<button type="button" aria-label="Expand chart: ${c.replace(/[$()|/]/g, "\\$&")}" aria-haspopup="dialog" class="[^"]*h-8 w-8[^"]*focus-visible:ring-2`), c);
  }
  assert.doesNotMatch(render({ print: true }), /Expand chart|data-chart-expand/);
});
test("print: static, no links, no buttons, no collapsed sections; the headline table prints", () => {
  const html = renderFor(levers, { print: true });
  for (const tag of ["<a ", "<button", "<details", "<summary"]) assert.ok(!html.includes(tag), tag);
  assert.ok(!html.includes(">View data<") && !html.includes(">Assumptions<"));
  assert.doesNotMatch(html, /data-more-capital|More capital measures|Initial 24-month capital requirement/);
  assert.ok(html.includes("Source: Enterprise Scale"));
  // The descriptions print open, and the headline table prints inline at the end.
  const d = exhibitDescriptions(levers, "investor");
  for (const k of SHOWN) assert.ok(html.includes(esc(d[k])), d[k]);
  assert.equal((html.match(/data-exhibit-about=""/g) ?? []).length, 7);
  assert.match(html, /<table[^>]*data-exhibit="summary.headlines"/);
  assert.ok(html.indexOf('data-exhibit="summary.headlines"') > html.indexOf('data-exhibit="capital.tornado"'));
  assert.ok(html.includes("Financial Metrics &amp; Supporting Reports"));
  assert.doesNotMatch(html, /data-exhibit="summary.assessment"|Expand chart|aria-label="Financial metrics/);
});
test("04 follows assessFunding: funded, shortfall and not sustainable", () => {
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
  // Shortfall: the first negative month marked on the one cash chart, the $0 and minimum lines drawn.
  const html = renderFor(short);
  const first = short.network.funding.firstBreachMonth!;
  assert.equal((html.match(new RegExp(`data-marker="First negative M${first}"`, "g")) ?? []).length, 1);
  assert.match(html, /data-reference="\$0"/);
  assert.match(html, /data-reference="Minimum reserve/);
  assert.doesNotMatch(html, /data-cash-chart="trough"/);
  // Funded: no first-negative marker; trough and sustained markers instead.
  const funded = render();
  assert.doesNotMatch(funded, /data-marker="First negative/);
  assert.match(funded, new RegExp(`data-marker="Trough M${r.network.funding.troughMonth}"`));
  assert.match(funded, new RegExp(`data-marker="Sustained M${r.network.funding.firstSustainedPositiveMonth}"`));
});
test("headlines and figures are truthful when EBITDA is negative: the loss stated, no margin claimed, no NaN", () => {
  const html = renderFor(negative);
  assert.ok(negative.network.annual[4].ebitda < 0);
  assert.ok(html.includes(esc(headerSentence(negative))));
  assert.match(headerSentence(negative), /loss/);
  assert.ok(!html.includes(esc("The initial funding carries the plan to self-funding.")));
  assert.ok(html.includes(esc(exhibitHeadlines(negative).operating)));
  assert.match(block(html, "scale.revenue-delivery"), /data-metric="ebitdaMargin5"[^]*?-\d/);
  assert.ok(html.includes("Not within 60 months"));
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
});
test("zero and unavailable values read N/A or Not within 60 months, never NaN", () => {
  const empty = {
    ...r,
    maturity: r.maturity.map((y) => ({ ...y, revenue: 0, cost: 0, gross: 0, margin: null })),
    network: { ...r.network, funding: { ...r.network.funding, firstSustainedPositiveMonth: null, firstBreachMonth: null, gapToZero: 0, gapToMinimum: 0, minimumLiquidity: undefined, fundingToSustainability: undefined } },
  };
  const html = renderFor(empty);
  assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  const capital = block(html, "summary.capital");
  assert.ok(capital.includes(">N/A<"), "no capital need reads N/A");
  assert.doesNotMatch(capital, /Funding gap to zero/);
  assert.ok(html.includes("Not within 60 months"));
  // A missing minimum liquidity draws no minimum line.
  assert.doesNotMatch(capital, /data-reference="Minimum reserve/);
});
test("the cash chart shows every month of the canonical cash series, with the trough marked", () => {
  for (const result of [r, short]) {
    const html = renderFor(result);
    const t = result.network.funding.troughMonth;
    assert.match(html, /data-chart="Monthly cash against the minimum reserve \(\$M\)" data-window="1-60"/);
    const cash = summaryCapital.series[0].values(result).map((v) => formatUnit("usd", v));
    const part = html.slice(html.indexOf('data-chart="Monthly cash against the minimum reserve'));
    const row = part.slice(part.indexOf("<tbody>"), part.indexOf("</tbody>"));
    assert.deepEqual([...row.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1].replace(/&amp;/g, "&")), cash);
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
  const of = (e: typeof revenueRecurring, unit: Parameters<typeof formatUnit>[0], ids: string[]) => ids.map((id) => fmt(unit, e.series.find((s) => s.seriesId === id)!.values(r)));
  assert.deepEqual(table("Contracted (CRR) and activated (ARR) recurring revenue ($M)").map((c) => c[1]), of(revenueRecurring, "usd", ["crr", "arr"]));
  const sizes = ["small", "medium", "large"].filter((id) => msoMemberPayback.series.find((s) => s.seriesId === id)!.values(r).some((v) => v !== null));
  assert.ok(sizes.length > 0);
  assert.deepEqual(table("Cumulative cash of one Firm-MSO, months after signing ($K)").map((c) => c[1]), of(msoMemberPayback, "usd-k", sizes));
  assert.deepEqual(table("Revenue against delivery cost ($M)").map((c) => c[1]), of(scaleRevenueDelivery, "usd", ["revenue", "delivery"]));
});
test("investors never see R6 values, even if a host passes them", () => {
  const texts = r6Texts();
  assert.ok(texts.length > 0, "the staff fixture has R6 figures to look for");
  for (const html of [render(), render({ staff }), render({ audience: "investor-plan", staff }), render({ staff, print: true })]) {
    // Block 07 is left out for investors, on screen and on paper (Ralph's UAT, 2026-12-14).
    assert.ok(!html.includes(VALUATION_AVAILABILITY));
    assert.doesNotMatch(html, /data-exhibit="summary.investment"/);
    assert.ok(!html.includes("07 / Enterprise &amp; investment value"));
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

test("05: the waterfall per $1M of spend in the owner's order, value realization a dashed box until entered", () => {
  // Without the three-lever model the card states what it needs, never a figure.
  assert.match(block(render(), "member.value-waterfall"), new RegExp(esc(memberValueWaterfall.conclusion(r)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const read = (id: string, x: typeof r) => memberValueWaterfall.metrics.find((m) => m.metricId === id)!.read(x);
  const b = block(renderFor(levers), "member.value-waterfall");
  // Owner review (2026-12-16): the premium box is gone; the lead and the three cards in the owner's words.
  assert.doesNotMatch(b, /data-vcp-definition/);
  assert.ok(b.includes(esc(MEMBER_LEAD)));
  for (const t of ["Lower cost of existing operations", "Capability investment", "Net operating savings", "per $1M of current spend", "The economics of member value", "Additional", "Not quantified"]) assert.ok(b.includes(t), t);
  assert.ok(Math.abs(read("netPercent", levers)! - (read("savingsPercent", levers)! - read("premiumPercent", levers)!)) < 1e-9);
  assert.ok(read("premium", levers)! > 0, "the premium is positive, never the net fee change");
  assert.equal(read("valueRealization", levers), null);
  assert.match(b, /<svg[^>]*role="img"[^>]*aria-label="Per \$1M of comparable spend: [^"]*economic value realization not quantified\."/);
  // Entered: the third bar and the total.
  const e = block(renderFor(entered), "member.value-waterfall");
  assert.ok(read("valueRealization", entered) !== null);
  assert.ok(!e.includes("Not quantified"));
  assert.match(e, /aria-label="Per \$1M of comparable spend: [^"]*economic value realization \$/);
});

test("06: a labeled panel until the variable shares are entered, then the advantage today, at +50% and doubled", () => {
  const off = block(render(), "member.scale-economics");
  assert.match(off, /data-not-in-plan=""/);
  assert.ok(off.includes(NOT_IN_PLAN));
  assert.doesNotMatch(off, /<svg[^>]*role="img"/);
  const on = block(renderFor(entered), "member.scale-economics");
  assert.doesNotMatch(on, /data-not-in-plan/);
  assert.match(on, /<svg[^>]*role="img"/);
  // Owner mock (2026-12-16): three cards, the multiple, and the chart's three points.
  assert.ok(on.includes(esc(GROWTH_LEAD)));
  for (const l of ["Today&#x27;s demand", "50% more demand", "Double the demand", "initial advantage", "The economic advantage expands as members grow", "Growth in operating demand", ">Today<", ">+50%<", ">+100%<"]) assert.ok(on.includes(l), l);
  assert.match(on, /data-advantage-multiple=""/);
  assert.doesNotMatch(on, />None</);
});
test("06: no More capital measures, on screen or in print", () => {
  for (const html of [render(), render({ print: true }), renderFor(short)]) {
    const b = block(html, "summary.capital");
    assert.doesNotMatch(b, /More capital measures|data-more-capital|Shortfall to reserve/);
  }
});

test("data labels: none on the summary's in-card charts; the expanded chart modal labels its values", () => {
  assert.doesNotMatch(render(), /data-labels=""/);
  const money = [
    { label: "Revenue", kind: "bar" as const, values: summaryTrajectory.series.find((s) => s.seriesId === "revenue")!.values(r), color: SUMMARY_COLORS.blue },
  ];
  const html = renderToStaticMarkup(<ExpandedChart chart={{ title: "Revenue ($M)", label: "Revenue", periods: summaryTrajectory.periods, series: money, unit: "usd" }} />);
  assert.match(html, /<g aria-hidden="true" data-labels=""/);
  assert.equal((html.match(/data-label="bar-Revenue-\d+"/g) ?? []).length, 5);
  // The values table stays.
  assert.match(html, /<table/);
});

const labelsOf = (svg: string) => [...svg.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="[^"]+" data-label="([^"]+)">([^<]*)<\/text>/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), key: m[3], text: m[4] }));

test("SvgPlot draws data labels only when opted in, with compact unit formats", () => {
  const series = [
    { label: "Revenue", kind: "bar" as const, values: [101_800, 450, null, 1_234], unit: "usd" as const },
    { label: "Margin", kind: "line" as const, values: [33.33, 40, 41.2, null], unit: "percent" as const },
  ];
  const periods = ["Y1", "Y2", "Y3", "Y4"];
  const off = renderToStaticMarkup(<SvgPlot label="t" periods={periods} series={series} unit="usd" />);
  assert.doesNotMatch(off, /data-label/);
  const on = renderToStaticMarkup(<SvgPlot label="t" periods={periods} series={series} unit="usd" dataLabels />);
  assert.match(on, /<g aria-hidden="true" data-labels=""[^>]*fill="#3a3a3a"/);
  const texts = labelsOf(on).map((l) => l.text);
  // Bars are always labeled. The Year 1 margin point sits inside the tall Year 1 bar and its label would cover it
  // or the bar's own label at every candidate position, so it is left out (the values table carries it).
  assert.deepEqual(texts, ["$101.8M", "$450K", "$1.2M", "40.0%", "41.2%"]);
  // Count series read as whole numbers.
  const counts = renderToStaticMarkup(<SvgPlot label="t" periods={["Y1", "Y2"]} series={[{ label: "Firms", kind: "bar", values: [12, 40] }]} unit="count" dataLabels />);
  assert.deepEqual(labelsOf(counts).map((l) => l.text), ["12", "40"]);
});

test("SvgPlot labels a long series only at its first and last values and the marker periods", () => {
  const values = Array.from({ length: 60 }, (_, i) => 1000 - i * 30 + (i > 30 ? (i - 30) * 60 : 0));
  const periods = values.map((_, i) => `M${i + 1}`);
  const markers = [{ index: 30, label: "Trough M31" }, { index: 44, label: "Sustained M45", tone: "good" as const }];
  assert.deepEqual(labeledIndices(values, markers), [0, 30, 44, 59]);
  const svg = renderToStaticMarkup(<SvgPlot label="cash" periods={periods} series={[{ label: "Cash", kind: "line", values }]} unit="usd" markers={markers} dataLabels />);
  assert.deepEqual(labelsOf(svg).map((l) => l.key), ["line-Cash-0", "line-Cash-30", "line-Cash-44", "line-Cash-59"]);
  // Twelve or fewer periods: every value.
  assert.deepEqual(labeledIndices([1, 2, null, 4]), [0, 1, 3]);
});

test("SvgPlot places a positive bar's label above its top and a negative bar's below its end", () => {
  const svg = renderToStaticMarkup(<SvgPlot label="t" periods={["Y1", "Y2"]} series={[{ label: "EBITDA", kind: "bar", values: [-500, 800] }]} unit="usd" dataLabels />);
  const rects = [...svg.matchAll(/<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"/g)].map((m) => ({ y: Number(m[1]), h: Number(m[2]) }));
  const [neg, pos] = labelsOf(svg);
  assert.equal(neg.text, "-$500K");
  assert.ok(neg.y > rects[0].y + rects[0].h, "below the negative bar's end");
  assert.equal(pos.text, "$800K");
  assert.ok(pos.y < rects[1].y, "above the positive bar's top");
  // Two line series meeting at a point: the second label moves below the point.
  const lines = renderToStaticMarkup(
    <SvgPlot label="t" periods={["Y1"]} series={[{ label: "A", kind: "line", values: [100] }, { label: "B", kind: "line", values: [100] }]} unit="usd" dataLabels />,
  );
  const [a, b] = labelsOf(lines);
  assert.ok(b.y > a.y + 9, "nudged clear");
});

test("Why this matters leads with the approved paragraph, the same in every scenario, then In this scenario", () => {
  for (const result of [r, short, negative]) {
    for (const audience of [{}, { audience: "staff" as const, staff }]) {
      const html = renderFor(result, audience);
      for (const n of Object.values(SUMMARY_NARRATIVE)) {
        if (n.exhibitId === "summary.investment" && !("staff" in audience)) continue;
        // Paragraphs for exhibits the pitch layout no longer shows (2026-12-16).
        if (!html.includes(`data-exhibit="${n.exhibitId}"`)) continue;
        const b = block(html, n.exhibitId);
        const about = b.slice(b.indexOf("data-exhibit-about"));
        // A narrative may run to several paragraphs (01, owner wording 2026-12-16); each is shown, in order.
        const paras = n.text.split(/\n\n+/);
        const at = about.indexOf(esc(paras[0]));
        assert.ok(at > 0, `${n.exhibitId}: narrative`);
        for (let i = 1; i < paras.length; i++) assert.ok(about.indexOf(esc(paras[i])) > about.indexOf(esc(paras[i - 1])), `${n.exhibitId}: paragraph ${i + 1}`);
        assert.ok(about.indexOf("In this scenario: ") > at, `${n.exhibitId}: scenario text after the narrative`);
      }
    }
  }
  for (const n of Object.values(SUMMARY_NARRATIVE)) {
    assert.doesNotMatch(n.text, /\u2014|\bpartners?\b|\boffer\b|Palantir/i);
    for (const para of n.text.split(/\n\n+/)) assert.ok(para.split(/(?<=\.)\s+/).length <= 4, `${n.exhibitId}: short paragraphs`);
  }
  assert.ok(render({ identity: { scenarioLabel: "S", asOf: "2026-12-14", versionLine: "v" } }).includes(`Narrative v${SUMMARY_NARRATIVE_VERSION}`));
});

test("the header cards are not repeated in the exhibit cards; each card shows its own figures", () => {
  const html = render();
  for (const id of ["revenue5", "ebitda5", "cashPositive"]) assert.equal((html.match(new RegExp(`data-metric="${id}"`, "g")) ?? []).length, 1, id);
  for (const [id, metrics] of [
    ["revenue.recurring", ["crr5", "arr5", "signed5"]],
    ["mso.member-payback", ["payback", "peakExposure", "annualFee"]],
    ["scale.revenue-delivery", ["grossMargin1", "grossMargin5", "ebitdaMargin5"]],
  ] as const)
    for (const m of metrics) assert.match(block(html, id), new RegExp(`data-metric="${m}"`), `${id}: ${m}`);
});
test("01 and 03 legends name their series", () => {
  const html = render();
  for (const l of ["CRR, contracted", "ARR, activated"]) assert.ok(block(html, "revenue.recurring").includes(l), l);
  for (const l of ["Recognized revenue", "Delivery cost"]) assert.ok(block(html, "scale.revenue-delivery").includes(l), l);
  // 01 states the first year in a sentence.
  // 02: the owner's lead and card labels (2026-12-16).
  const pb = block(html, "mso.member-payback");
  assert.ok(pb.includes(esc(PAYBACK_LEAD)));
  for (const t of ["Investment recovery", "From signing", "total investment", "Annual contracted revenue", "CRR / TMI"]) assert.ok(pb.includes(t), t);
  // Sensitivities (owner review, 2026-12-16): the lead and the two panels, figures from the scenario.
  const sv = block(html, "capital.tornado");
  assert.ok(sv.includes(esc(SENSITIVITY_LEAD)));
  for (const t of ["Understanding and managing capital exposure", "Management lever: ", "Base plan minimum capitalization", "Disciplined capital deployment", "Are operating and financial thresholds met?", "Yes: accelerate", "No: adjust"]) assert.ok(sv.includes(t), t);
  // Five sensitivities, three framework steps and two outcomes; the combined downside is not shown (owner, 2026-12-16).
  assert.equal((sv.match(/<li /g) ?? []).length, Math.min(5, r.tornado.ranked.length) + 3 + 2);
  const m1 = (k: number) => `${"$"}${(Math.abs(k) / 1000).toFixed(1)}M`;
  assert.ok(!/combined downside|Combined downside/.test(sv), "no combined downside");
  assert.ok(!sv.includes(m1(r.tornado.combined.autoRaise60)) || m1(r.tornado.combined.autoRaise60) === m1(r.network.funding.minimumCapitalization!), "no combined requirement figure");
  assert.ok(sv.includes(m1(r.network.funding.minimumCapitalization!)), "base minimum capitalization");
  // 04: the owner's lead and card labels (2026-12-16).
  const cp = block(html, "summary.capital");
  assert.ok(cp.includes(esc(CAPITAL_LEAD)));
  for (const t of ["Required operating capital", "Peak operating need, before reserves", "Selected capitalization", "minimum cash", "Cash-flow sustainability", "Sustained operating cash flow positive"]) assert.ok(cp.includes(t), t);
  // 03: the owner's lead and card notes (2026-12-16).
  const lv = block(html, "scale.revenue-delivery");
  assert.ok(lv.includes(esc(LEVERAGE_LEAD)));
  for (const t of ["Initial economics", "pts expansion", "Enterprise profitability"]) assert.ok(lv.includes(t), t);
  // 01 leads with the owner's sentence, figures from the scenario (2026-12-16), and the CRR growth rate under the CRR figure.
  assert.ok(block(html, "revenue.recurring").includes(`data-first-year="">${esc(recurringLead(r))}<`));
  assert.match(recurringLead(r), /^In Year 1, we sign [a-z]+ new Firm-MSO members? and generate \$[\d.]+M in contracted recurring revenue \(CRR\)\. Contracted recurring revenue grows at a compound annual growth rate of \d+%, reaching \$[\d.]+M by Year 5, with \d+ signed and \d+ operating Firm-MSOs\.$/);
  const crr = block(html, "revenue.recurring").slice(block(html, "revenue.recurring").indexOf('data-metric="crr5"'));
  assert.match(crr.slice(0, crr.indexOf("</div>")), /\d+% CAGR/);
  assert.match(block(html, "revenue.recurring"), /[\d.]+% of CRR activated/);
});
test("the capital conclusion sits under the KPIs and follows the scenario", () => {
  const kinds = [r, short, negative].map((x) => /data-capital-conclusion="([a-z-]+)"/.exec(renderFor(x))?.[1]);
  assert.equal(kinds[0], "sustainable");
  assert.notEqual(kinds[1], "sustainable");
  assert.notEqual(kinds[2], "sustainable");
  const html = render();
  assert.ok(html.indexOf("data-capital-conclusion") > html.indexOf('data-exhibit="summary.kpis"'));
  assert.ok(html.indexOf("data-capital-conclusion") < html.indexOf('data-exhibit="revenue.recurring"'));
});
