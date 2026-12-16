/**
 * Print Analysis (BP-03 tasks 050 and 052, contract L6, milestone M5).
 *
 * For each mode, every printed exhibit's metric values, series, periods,
 * conclusion and identity equal the lab's for the same inputs; a stored print
 * snapshot reopens (verified) to the same figures and re-renders to identical
 * markup; investors never see R6 or anything staff-only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate, INVESTOR_V5_ENGINE_VERSION, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { exhibitById } from "@/lib/reports/registry";
import { makeSnapshot, outputHash } from "@/lib/reports/snapshot";
import { printPlan, printRecord, PRINT_MODES, PRINT_TITLE, readPrintRecord, type PrintExhibitEntry, type PrintMode, type PrintReportEntry } from "@/lib/reports/print-plan";
import { reportById } from "@/lib/reports/registry";
import { PrintReport, REPORT_ANALYSES, reportConclusion, reportPageCss, reportPageName } from "./print/PrintReport";
import { hasReportHeadline, reportHeadline } from "@/lib/reports/report-headlines";
import { openPrintSnapshot, PRINT_REFUSALS } from "@/lib/reports/print-snapshot";
import type { ExhibitDef } from "@/lib/reports/types";
import { runReport } from "@/components/scenario/investor/report-run";
import { readExhibit, RENDERER_VERSION } from "./ExhibitView";
import { staffPrint } from "@/app/admin/reports/print/staff-print";
import { SYNTHETIC_STAFF_INVESTMENT, syntheticDownside } from "@/lib/reports/r6/fixture";
import { assumptionRegister, cssString, identityLine, printDependencies, PrintAnalysis, type PrintAnalysisProps } from "./print/PrintAnalysis";
import { DATA_TABLES, dataTableById } from "@/lib/reports/data-tables";
import { STAFF_DATA_TABLES } from "@/lib/reports/data-tables/staff";
import { summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import { SUMMARY_DASHBOARD_TITLE } from "./SummaryDashboard";
import { readDataTable } from "./DataTableView";
import type { PrintTableEntry } from "@/lib/reports/print-plan";
import { executiveOverview, exhibitDescriptions, exhibitHeadlines } from "@/lib/reports/executive-overview";

type R = InvestorV5Outputs;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

const LABEL = "Mid-size · Base case";
const VERSION_LINE = "Engine v00.00 | Model v00.00";
const AS_OF = "2026-12-13";

const props = (mode: PrintMode, inputs: InvestorV5Inputs, result: R, extra: Partial<PrintAnalysisProps> = {}): PrintAnalysisProps => ({
  mode,
  viewer: "investor",
  result,
  inputs,
  scenarioLabel: LABEL,
  selections: [{ axis: "Firm profile", label: "Mid-size" }],
  versionLine: VERSION_LINE,
  asOf: AS_OF,
  ...extra,
});

/** One printed page's markup, by the plan entry's key. */
function pageOf(html: string, key: string): string {
  const start = html.indexOf(`data-print-entry="${key.replace(/[^a-z0-9-]/gi, "-")}"`);
  assert.ok(start >= 0, `page ${key} printed`);
  const next = html.indexOf("data-print-entry=", start + 20);
  return html.slice(start, next < 0 ? undefined : next);
}

/** The unrounded figures an exhibit carries for a result (the L6 comparison). */
function carried(e: ExhibitDef<R>, r: R) {
  return {
    metrics: e.metrics.map((m) => ({ id: m.metricId, unit: m.unit, period: m.period, value: m.read(r) })),
    series: e.series.map((s) => ({ id: s.seriesId, unit: s.unit, values: s.values(r) })),
    periods: [...e.periods],
    table: e.table.rows(r),
    conclusion: e.conclusion(r),
  };
}

const INPUTS = [
  ["synthetic", syntheticV5],
  ["catalog", syntheticV5Catalogue],
] as const;

for (const [label, inputs] of INPUTS)
  for (const mode of PRINT_MODES) {
    test(`print ${mode} (${label} inputs): every printed exhibit equals the lab's figures, series and identity`, () => {
      // The lab: the report screens' one engine run for these inputs.
      const lab = runReport(inputs);
      assert.ok(lab.result, lab.error ?? "");
      // The print: a stored snapshot of the same inputs, reopened and verified.
      const snap = JSON.parse(JSON.stringify(makeSnapshot({ engine: "investor-v5", engineVersion: INVESTOR_V5_ENGINE_VERSION, inputs, outputs: calculate(inputs) })));
      const opened = openPrintSnapshot(snap);
      assert.ok(opened.ok);
      const html = renderToStaticMarkup(<PrintAnalysis {...props(mode, opened.inputs, opened.result, { snapshotId: snap.snapshotId })} />);

      // Chapters: the report's own Analysis, as the Analysis tab renders it for the lab's result, verbatim.
      const chapters = printPlan(mode, "investor").filter((e): e is PrintReportEntry => e.kind === "report");
      assert.ok(chapters.length >= 1);
      for (const entry of chapters) {
        const page = pageOf(html, entry.key);
        assert.ok(page.includes(renderToStaticMarkup(<>{REPORT_ANALYSES[entry.reportId](lab.result)}</>)), `${entry.reportId}: the Analysis as on screen`);
        assert.ok(page.includes(`>${esc(reportById(entry.reportId)!.title)}</h2>`), `${entry.reportId}: title`);
        for (const part of [LABEL, VERSION_LINE, AS_OF, snap.snapshotId, `${entry.reportId} v${entry.version}`]) assert.ok(page.includes(esc(part)), `${entry.reportId}: identity ${part}`);
      }
      const entries = printPlan(mode, "investor").filter((e): e is PrintExhibitEntry => e.kind === "exhibit");
      for (const entry of entries) {
        const e = exhibitById(entry.exhibitId, entry.version) as ExhibitDef<R>;
        // Unrounded: metric ids, units, periods, values, series and table equal the lab's.
        assert.deepEqual(carried(e, opened.result), carried(e, lab.result), `${entry.exhibitId}: figures`);
        // As printed: the page shows the lab's formatted figures, conclusion and identity.
        const page = pageOf(html, entry.key);
        assert.match(page, new RegExp(`data-print-exhibit="${entry.exhibitId.replace(/\./g, "\\.")}"`));
        assert.match(page, new RegExp(`data-variant="${entry.variant}"`));
        const read = readExhibit(e, lab.result);
        assert.ok(page.includes(esc(read.conclusion)), `${entry.exhibitId}: conclusion`);
        for (const m of read.metrics) assert.ok(page.includes(esc(m.text)), `${entry.exhibitId}: ${m.id} ${m.text}`);
        for (const row of read.rows) for (const c of row.cells) assert.ok(page.includes(esc(c)), `${entry.exhibitId}: ${row.label} ${c}`);
        // Identity: scenario, snapshot, exhibit id and version, renderer, as-of, version line.
        for (const part of [`Scenario: ${LABEL}`, `Snapshot ${snap.snapshotId}`, `Exhibit ${e.exhibitId} v${e.version}`, `Renderer v${RENDERER_VERSION}`, `As of ${AS_OF}`, VERSION_LINE])
          assert.ok(page.includes(esc(part)), `${entry.exhibitId}: identity ${part}`);
        assert.ok(page.includes(esc(identityLine({ scenarioLabel: LABEL, versionLine: VERSION_LINE, snapshotId: snap.snapshotId, asOf: AS_OF }))), `${entry.exhibitId}: page identity`);
      }
    });
  }

test("each mode renders its cover, its pages in plan order, and the identity on every page", () => {
  const r = calculate(syntheticV5);
  for (const mode of PRINT_MODES) {
    const html = renderToStaticMarkup(<PrintAnalysis {...props(mode, syntheticV5, r, { snapshotId: "0000000000000abcdef01" })} />);
    const plan = printPlan(mode, "investor");
    const keys = [...html.matchAll(/data-print-entry="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(keys, plan.map((e) => e.key.replace(/[^a-z0-9-]/gi, "-")), mode);
    assert.equal((html.match(/data-print-identity=""/g) ?? []).length, plan.length, `${mode}: identity on every page`);
    assert.ok(html.includes(esc(PRINT_TITLE)));
    const cover = pageOf(html, "cover");
    for (const part of [LABEL, "Firm profile", "Mid-size", VERSION_LINE, AS_OF, "0000000000000abcdef01", `v${RENDERER_VERSION}`]) assert.ok(cover.includes(esc(part)), `${mode} cover: ${part}`);
    // No page margin boxes (the browser would print its own header and footer in a margin): a running header and footer instead.
    assert.ok(!html.includes("@bottom-left") && !html.includes("@top-left"), `${mode}: no margin boxes`);
    assert.match(html, /data-print-running="head"[^>]*><span>[^<]+<\/span><span>/);
    assert.ok(html.includes(`data-print-running="foot"`) && html.includes(esc(identityLine({ scenarioLabel: LABEL, versionLine: VERSION_LINE, asOf: AS_OF, snapshotId: "0000000000000abcdef01" }))), `${mode}: running footer`);
    // One h1 (the cover); every page is a labeled section.
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
    if (mode !== "executive") for (const id of Object.keys(REPORT_ANALYSES)) assert.ok(html.includes(`data-print-report="${id}"`), `${mode}: ${id} chapter`);
    if (mode === "detailed") {
      assert.ok(html.includes("Assumptions register") && html.includes("Methodology and disclosures"));
      for (const g of assumptionRegister(syntheticV5)) for (const row of g.rows) assert.ok(html.includes(`data-assumption="${row.key}"`), row.key);
    }
  }
});

test("the assumptions register shows each lab assumption's value as entered", () => {
  const groups = assumptionRegister(syntheticV5);
  const rows = groups.flatMap((g) => g.rows);
  assert.ok(rows.length > 10);
  assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
  for (const row of rows) assert.equal(row.value, (syntheticV5[row.key as keyof InvestorV5Inputs] as number).toLocaleString("en-US", { maximumFractionDigits: 4 }), row.key);
});

test("a stored print snapshot re-renders identically, and a tampered one is refused", () => {
  const record = printRecord("detailed", "investor", RENDERER_VERSION);
  const snap = makeSnapshot({ engine: "investor-v5", engineVersion: INVESTOR_V5_ENGINE_VERSION, inputs: syntheticV5Catalogue, outputs: calculate(syntheticV5Catalogue) }, { lifecycle: "exploratory" });
  // As the store writes and reads it: JSON, with the print record beside it.
  const stored = JSON.parse(JSON.stringify(snap));
  const read = readPrintRecord(JSON.parse(JSON.stringify(record)))!;
  const pins = read.exhibits;
  const tablePins = read.tables;
  const reportPins = read.reports;
  assert.ok(tablePins && tablePins.length > 0);
  assert.ok(reportPins && reportPins.length === Object.keys(REPORT_ANALYSES).length);
  const render = (s: typeof stored) => {
    const opened = openPrintSnapshot(s);
    assert.ok(opened.ok);
    return renderToStaticMarkup(<PrintAnalysis {...props(record.mode, opened.inputs, opened.result, { snapshotId: s.snapshotId, pins, tablePins, reportPins })} />);
  };
  const first = render(stored);
  const again = render(JSON.parse(JSON.stringify(stored)));
  assert.equal(again, first);
  // And it equals the print made straight from the lab's result, before storing.
  assert.equal(renderToStaticMarkup(<PrintAnalysis {...props(record.mode, syntheticV5Catalogue, calculate(syntheticV5Catalogue), { snapshotId: snap.snapshotId })} />), first);
  assert.equal(outputHash(calculate(stored.inputs)), stored.outputHash);

  // Tampered inputs, tampered outputs or another engine version: refused with a plain message.
  const k = "priceAdjustment" as const;
  const tamperedInputs = { ...stored, inputs: { ...stored.inputs, [k]: stored.inputs[k] + 1 } };
  assert.deepEqual(openPrintSnapshot(tamperedInputs), { ok: false, reason: "verify", message: PRINT_REFUSALS.verify });
  assert.deepEqual(openPrintSnapshot({ ...stored, outputHash: outputHash({}) }), { ok: false, reason: "verify", message: PRINT_REFUSALS.verify });
  assert.deepEqual(openPrintSnapshot({ ...stored, engineVersion: "investor-v5-older" }), { ok: false, reason: "engine", message: PRINT_REFUSALS.engine });
  assert.equal(openPrintSnapshot({ ...stored, inputs: null }).ok, false);
});

test("investors never see R6 or staff-only pages; staff prints carry the hook", () => {
  const r = calculate(syntheticV5);
  for (const mode of PRINT_MODES) {
    const html = renderToStaticMarkup(<PrintAnalysis {...props(mode, syntheticV5, r)} />);
    assert.ok(!html.includes("Enterprise and Investment Value"), mode);
    assert.ok(!html.includes("Staff only"), mode);
    assert.ok(!/data-print-exhibit="investment\./.test(html), mode);
    assert.ok(html.includes("Not stored (preview)"), `${mode}: an unstored print says so`);
  }
  // Staff: the R6 pages from the staff registry, with their figures; the same hook passed to an investor print is ignored.
  const hook = staffPrint(SYNTHETIC_STAFF_INVESTMENT, r, calculate(syntheticDownside(syntheticV5)));
  const staff = renderToStaticMarkup(<PrintAnalysis {...props("standard", syntheticV5, r, { staff: hook })} viewer="staff" />);
  assert.match(staff, /data-print-viewer="staff"/);
  for (const e of hook.exhibits) {
    assert.match(staff, new RegExp(`data-print-exhibit="${e.exhibitId.replace(/\./g, "\\.")}"`), e.exhibitId);
    const read = readExhibit(e, hook.results[e.engine]);
    for (const m of read.metrics) assert.ok(staff.includes(esc(m.text)), `${e.exhibitId}: ${m.id}`);
  }
  assert.ok(staff.includes("Staff only"));
  const leaked = renderToStaticMarkup(<PrintAnalysis {...props("detailed", syntheticV5, r, { staff: hook })} />);
  assert.ok(!/data-print-exhibit="investment\./.test(leaked) && !leaked.includes("Staff only"), "an investor print ignores the staff hook");
});

test("CSS strings in the page margin are escaped", () => {
  assert.equal(cssString('a "b" \\ c\n</style>'), '"a \\"b\\" \\\\ c \\3c /style>"');
});

test("each mode prints the executive dashboard first, static: its KPI labels and figures, no buttons, links or collapsed sections", () => {
  const r = calculate(syntheticV5);
  const kpis = readExhibit(summaryKpis, r);
  for (const mode of PRINT_MODES) {
    const html = renderToStaticMarkup(<PrintAnalysis {...props(mode, syntheticV5, r, { snapshotId: "0000000000000abcdef01" })} />);
    const keys = [...html.matchAll(/data-print-entry="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(keys.slice(0, 2), ["cover", "dashboard"], mode);
    const dash = pageOf(html, "dashboard");
    assert.ok(dash.includes("data-summary-dashboard"), `${mode}: dashboard`);
    assert.ok(dash.includes(esc(SUMMARY_DASHBOARD_TITLE)));
    // The streamlined headline cards: simple titles and the KPI figures.
    for (const c of executiveOverview(r).cards) assert.ok(dash.includes(esc(c.label)), `${mode}: card ${c.label}`);
    for (const m of kpis.metrics) assert.ok(dash.includes(esc(m.text)), `${mode}: KPI ${m.text}`);
    assert.ok(dash.includes("Financial Metrics &amp; Supporting Reports"));
    // The refined layout (2026-12-14): no capital strip; exhibits 01 to 07 with their generated headlines and descriptions printed open, the trough panel, the headline table inline.
    assert.doesNotMatch(dash, /data-exhibit="summary\.assessment"/);
    // Block 07 is left out for investors (Ralph's UAT, 2026-12-14).
    for (const [k, d] of Object.entries(exhibitDescriptions(r, "investor"))) if (["recurring", "payback", "operating", "capital", "value", "growth", "risks"].includes(k)) assert.ok(dash.includes(esc(d)), `${mode}: description ${d}`);
    assert.doesNotMatch(dash, /data-exhibit="summary\.investment"/);
    assert.match(dash, /<table[^>]*data-exhibit="summary\.headlines"/);
    for (const [k, h] of Object.entries(exhibitHeadlines(r))) if (["recurring", "payback", "operating", "capital", "value", "growth", "risks"].includes(k)) assert.ok(dash.includes(esc(h)), `${mode}: headline ${h}`);
    // The six pitch exhibits (2026-12-16): one cash chart, no magnified trough.
    assert.doesNotMatch(dash, /data-cash-chart="trough"/);
    // 06's more capital measures are gone (UAT 2026-12-14); 04's firm mix detail prints with the descriptions.
    assert.doesNotMatch(dash, /data-more-capital|More capital measures/);
    assert.match(dash, /data-exhibit-about=""[^]*?Why this matters/);
    // 05's Value Capture Premium box is gone (owner review, 2026-12-16).
    assert.doesNotMatch(dash, /data-vcp-definition=""/);
    // The summary's in-card charts carry no data labels.
    assert.doesNotMatch(dash, /data-labels=""/);
    assert.ok(!dash.includes(">View data<") && !dash.includes(">Assumptions<"), `${mode}: no footer links in print`);
    // Block 07 is left out for investors (Ralph's UAT, 2026-12-14).
    // The dashboard's exhibit ids and versions are recorded on the page.
    assert.ok(dash.includes(`Exhibits summary.kpis v${summaryKpis.version}`));
    // Nothing interactive anywhere in the print.
    for (const tag of ["<button", "<a ", "<details", "<summary", "<input", "<select"]) assert.ok(!html.includes(tag), `${mode}: ${tag}`);
    assert.ok(!dash.includes('tabindex="0"'), `${mode}: focusable region in the dashboard`);
  }
});

test("Standard and Detailed print their data tables' titles and figures, as the Data view reads them", () => {
  const r = calculate(syntheticV5);
  for (const mode of ["standard", "detailed"] as const) {
    const html = renderToStaticMarkup(<PrintAnalysis {...props(mode, syntheticV5, r)} />);
    const entries = printPlan(mode, "investor").filter((e): e is PrintTableEntry => e.kind === "table");
    assert.ok(entries.length >= 5, mode);
    for (const e of entries) {
      const t = dataTableById(e.tableId)!;
      const page = pageOf(html, e.key);
      assert.ok(page.includes(esc(t.title)), `${mode}: ${t.tableId} title`);
      assert.match(page, new RegExp(`data-print-table="${t.tableId.replace(/\./g, "\\.")}" data-print-table-version="${t.version}"`));
      const read = readDataTable(t, r);
      for (const row of read.rows) {
        assert.ok(page.includes(esc(row.label)), `${t.tableId}: ${row.label}`);
        for (const c of row.cells) assert.ok(page.includes(esc(c)), `${t.tableId}: ${row.label} ${c}`);
      }
    }
    if (mode === "detailed") for (const t of DATA_TABLES) assert.ok(html.includes(`data-print-table="${t.tableId}"`), t.tableId);
  }
});

test("monthly tables print in blocks of at most 13 columns (row labels and twelve months)", () => {
  const r = calculate(syntheticV5);
  const html = renderToStaticMarkup(<PrintAnalysis {...props("detailed", syntheticV5, r)} />);
  const monthly = DATA_TABLES.filter((t) => t.period === "month");
  assert.ok(monthly.length > 0);
  for (const t of monthly) {
    const page = pageOf(html, `tables:${t.tableId}`);
    const widths = [...page.matchAll(/data-print-block="\d+" data-columns="(\d+)"/g)].map((m) => Number(m[1]));
    const cols = readDataTable(t, r).columns.length;
    assert.equal(widths.length, Math.ceil(cols / 12), t.tableId);
    assert.ok(widths.every((w) => w <= 13), `${t.tableId}: ${widths.join(",")}`);
    // Each block's header row has as many cells as it says.
    const heads = [...page.matchAll(/<thead><tr[^>]*>(.*?)<\/tr><\/thead>/g)].map((m) => (m[1].match(/<th /g) ?? []).length);
    assert.deepEqual(heads, widths, t.tableId);
    assert.ok(page.includes("M1 to M12") && page.includes("M49 to M60"), `${t.tableId}: block ranges`);
  }
});

test("Detailed ends with the dependencies and qualifications of every printed report", () => {
  const r = calculate(syntheticV5);
  const html = renderToStaticMarkup(<PrintAnalysis {...props("detailed", syntheticV5, r)} />);
  const page = pageOf(html, "dependencies");
  const deps = printDependencies(printPlan("detailed", "investor"));
  assert.deepEqual(deps.map((d) => d.reportId), ["summary", "member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"]);
  for (const d of deps) {
    assert.ok(page.includes(`data-dependencies="${d.reportId}"`), d.reportId);
    assert.ok(d.parameters.length > 0 && d.outputs.length > 0, d.reportId);
    for (const q of d.qualifications) assert.ok(page.includes(esc(q)), `${d.reportId}: ${q}`);
  }
});

test("staff tables print for staff only; an investor print ignores them", () => {
  const r = calculate(syntheticV5);
  const hook = staffPrint(SYNTHETIC_STAFF_INVESTMENT, r, calculate(syntheticDownside(syntheticV5)));
  const staff = renderToStaticMarkup(<PrintAnalysis {...props("detailed", syntheticV5, r, { staff: hook })} viewer="staff" />);
  for (const t of STAFF_DATA_TABLES) assert.ok(staff.includes(`data-print-table="${t.tableId}"`), t.tableId);
  for (const mode of PRINT_MODES) {
    const investor = renderToStaticMarkup(<PrintAnalysis {...props(mode, syntheticV5, r, { staff: hook })} />);
    for (const t of STAFF_DATA_TABLES) assert.ok(!investor.includes(`data-print-table="${t.tableId}"`), `${mode}: ${t.tableId}`);
  }
});

test("a report chapter: title block, its own named page with no page margin, and nothing interactive", () => {
  const r = calculate(syntheticV5);
  for (const id of Object.keys(REPORT_ANALYSES)) {
    const report = reportById(id)!;
    const html = renderToStaticMarkup(<PrintReport reportId={id} result={r} identity={{ scenarioLabel: LABEL, versionLine: VERSION_LINE, asOf: AS_OF }} headingLevel={1} />);
    assert.match(html, new RegExp(`<h1 id="[^"]+" class="pr-heading">${esc(report.title)}</h1>`), id);
    assert.ok(html.includes(esc(report.description)), `${id}: standfirst`);
    // The conclusion line, by the Analysis tab's rule: the report headline, else the first exhibit's conclusion.
    const expected = hasReportHeadline(id) ? reportHeadline(id, r) : exhibitById(report.exhibits[0])!.conclusion(r);
    assert.equal(reportConclusion(id, r), expected, `${id}: conclusion rule`);
    if (expected) assert.ok(html.includes(esc(expected)), `${id}: conclusion printed`);
    assert.ok(html.includes("Not stored (preview)"), `${id}: an unstored print says so`);
    assert.ok(html.includes(`page:${reportPageName(id)}`), `${id}: on its named page`);
    // A thin top margin holding the page number; a margin box with content keeps the browser's own header and footer off.
    assert.match(reportPageCss(id), new RegExp(`^@page ${reportPageName(id)}\\{size:letter portrait;margin:0\\.3in 0 0 0;@top-right\\{content:"Page " counter\\(page\\) " of " counter\\(pages\\);`));
    // Numbered sections with their taglines and leads, as on screen; no links, buttons or expanders.
    assert.ok((html.match(/data-section-lead=""/g) ?? []).length >= 4, `${id}: sections`);
    for (const tag of ["<button", "<a ", "<details", "<summary", "<input", "<select"]) assert.ok(!html.includes(tag), `${id}: ${tag}`);
  }
  assert.equal(renderToStaticMarkup(<PrintReport reportId="summary" result={r} identity={{ scenarioLabel: LABEL, versionLine: VERSION_LINE, asOf: AS_OF }} />), "");
});
