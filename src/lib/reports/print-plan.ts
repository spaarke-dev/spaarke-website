/**
 * Print Analysis: which exhibits print, in what order, for each mode (BP-03
 * task 050, design "Print Analysis", decision M11).
 *
 * Pure and figure-free. The plan only names registry exhibits and the variant
 * each prints in; the renderer (components/reports/print) reads every figure
 * from the engine result through the exhibit's own selections.
 *
 * The four-level hierarchy (design, "Executive summary and progressive
 * drill-down", Print and export, task 105):
 *
 *   Executive  cover, the R0 executive dashboard, the Member Value report
 *   Standard   cover, the dashboard, then each report R1 to R5 as it reads on
 *              screen (R6's exhibits for staff), each with one key data table
 *   Detailed   Standard, every data table of the printed reports, the
 *              methodology, the assumptions register, and the dependencies
 *              and qualifications (R6 adds its detailed schedules for staff)
 *
 * Reports R1 to R5 print as chapters (2026-12-16, owner: "build the print to
 * the current layout"): the report's own Analysis sections, typeset for the
 * page by components/reports/print/PrintReport.tsx. A print stored before
 * chapters pinned no reports, so it reprints its pinned exhibits as before.
 *
 * Enterprise and Investment Value (R6) is staff-only until its terms are
 * approved and counsel has reviewed it (decision M6). Its exhibits live in
 * the staff registry (staff-exhibits.ts), which only staff routes import, so
 * this module never imports it: a staff host passes the R6 exhibits in
 * (`staffExhibits`, see app/admin/reports/print/staff-print.ts) and the plan prints them for staff
 * only. Investor prints ignore them.
 */
import { exhibitById, reportById } from "./registry";
import { INVESTOR_REPORTS } from "./reports";
import { DATA_TABLES, dataTablesFor } from "./data-tables";
import type { DataTableDef, ExhibitDef } from "./types";
import { isPrintMode, type PrintMode } from "./print-modes";

export { isPrintMode, printAddress, PRINT_MODES, PRINT_MODE_LABELS, PRINT_MODE_NOTES, PRINT_TITLE, type PrintMode } from "./print-modes";

/** Who the analysis is printed for. Only staff see R6 (M6). */
export type PrintViewer = "investor" | "staff";

export const INVESTMENT_REPORT_ID = "investment-value";

/** An exhibit id and the version a print pinned. */
export type PrintPin = { exhibitId: string; version: number };

/** A data table id and the version a print pinned. */
export type PrintTablePin = { tableId: string; version: number };

/** A report printed as a chapter, and the version a print pinned. */
export type PrintReportPin = { reportId: string; version: number };

/** The reports that print as chapters of their on-screen Analysis, in report order. */
export const CHAPTER_REPORTS = ["member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"] as const;

export type PrintSection = "main" | "supporting" | "schedules";
export type PrintTableSection = "main" | "tables";

/** The exhibits the R0 executive dashboard composes (task 101), in block order. */
export const DASHBOARD_EXHIBITS = ["summary.kpis", "summary.trajectory", "summary.network", "summary.unit-economics", "summary.operating-leverage", "summary.capital"] as const;

/** The one key data table each report prints in Standard, after its principal exhibits. */
export const KEY_TABLES: Readonly<Record<string, string>> = {
  "member-value": "member.cost-comparison",
  "mso-profitability": "mso.revenue-cost",
  "enterprise-scale": "scale.annual-activation",
  "financial-performance": "finance.annual-pl",
  "capital-requirements": "capital.funding-summary",
  "investment-value": "investment.valuation-matrix",
};

export type PrintEntry =
  | { kind: "cover"; key: "cover" }
  | {
      kind: "exhibit";
      key: string;
      exhibitId: string;
      version: number;
      variant: "exhibit" | "detailed";
      reportId: string;
      /** The page's heading (the design's page names). */
      heading: string;
      section: PrintSection;
      /** Printed as a target, not a result (Technology-Led Margin Expansion). */
      target?: boolean;
      /** R6: printed for staff only. */
      staffOnly?: boolean;
    }
  | { kind: "dashboard"; key: "dashboard"; exhibits: PrintPin[] }
  | {
      kind: "report";
      key: string;
      reportId: string;
      version: number;
      /** The report's title, the chapter's heading. */
      heading: string;
    }
  | {
      kind: "table";
      key: string;
      tableId: string;
      version: number;
      reportId: string;
      heading: string;
      section: PrintTableSection;
      period: "year" | "month" | "point";
      /** R6: printed for staff only. */
      staffOnly?: boolean;
    }
  | { kind: "methodology"; key: "methodology" }
  | { kind: "assumptions"; key: "assumptions" }
  | { kind: "dependencies"; key: "dependencies" };

export type PrintExhibitEntry = Extract<PrintEntry, { kind: "exhibit" }>;
export type PrintTableEntry = Extract<PrintEntry, { kind: "table" }>;
export type PrintDashboardEntry = Extract<PrintEntry, { kind: "dashboard" }>;
export type PrintReportEntry = Extract<PrintEntry, { kind: "report" }>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTable = DataTableDef<any>;

/** Options of a print plan: a stored print's table and report pins, and the staff host's R6 tables. */
export type PrintPlanOptions = { tablePins?: readonly PrintTablePin[]; reportPins?: readonly PrintReportPin[]; staffTables?: readonly AnyTable[] };

type Slot = { exhibitId: string; heading: string; target?: boolean };

/**
 * Prints stored before chapters (legacy): after the dashboard, Executive
 * printed only what the dashboard does not already show: its trajectory,
 * unit economics and 60-month cash line replace the headline table and the
 * monthly cash exhibit, so no chart prints twice.
 */
const EXECUTIVE: Slot[] = [{ exhibitId: "member.fee-bridge", heading: "Member Value" }];

/**
 * Prints stored before chapters (legacy): the design's Standard report
 * pages, in order, after the dashboard (which carries the Executive
 * Financial Summary and its headline table); R6 follows Risk and
 * Sensitivities for staff.
 */
const STANDARD: Slot[] = [
  { exhibitId: "member.fee-bridge", heading: "Member Value Proposition" },
  { exhibitId: "member.value-capture", heading: "The Capability Dividend" },
  { exhibitId: "mso.unit-economics", heading: "Firm-MSO Unit Economics" },
  { exhibitId: "mso.maturity", heading: "Technology-Led Margin Expansion", target: true },
  { exhibitId: "network.annual-revenue", heading: "Network and Revenue Growth" },
  { exhibitId: "scale.operating-leverage", heading: "Enterprise Operating Leverage" },
  { exhibitId: "finance.five-year-summary", heading: "Consolidated Financial Performance" },
  { exhibitId: "capital.monthly-cash", heading: "Capital and Cash Requirements" },
  { exhibitId: "capital.tornado", heading: "Risk and Sensitivities" },
];

/** Prints stored before chapters (legacy): Detailed added these supporting exhibits (no diligence-class material). */
const SUPPORTING: Slot[] = [
  { exhibitId: "member.alternatives", heading: "Supporting: member alternatives" },
  { exhibitId: "mso.released-hours", heading: "Supporting: released hours and cash savings" },
  { exhibitId: "scale.launch-feasibility", heading: "Supporting: launch feasibility" },
  { exhibitId: "finance.revenue-to-cash", heading: "Supporting: revenue to cash" },
  { exhibitId: "capital.funding-summary", heading: "Supporting: funding summary" },
];

/** The investor report that lists an exhibit, or the R6 report for its exhibits. */
export function reportOfExhibit(exhibitId: string): string | null {
  return INVESTOR_REPORTS.find((r) => r.exhibits.includes(exhibitId))?.reportId ?? (exhibitId.startsWith("investment.") ? INVESTMENT_REPORT_ID : null);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;

/**
 * The staff-only R6 hook: of the exhibits a staff host passes in, those of
 * the investment-value report, in the report's order. Draft exhibits print
 * (R6 is draft until M6); retired ones do not.
 */
export function investmentExhibits(staffExhibits: readonly AnyExhibit[]): AnyExhibit[] {
  const order = reportById(INVESTMENT_REPORT_ID)?.exhibits ?? [];
  const latest = new Map<string, AnyExhibit>();
  for (const e of staffExhibits) {
    if (e.status === "retired" || reportOfExhibit(e.exhibitId) !== INVESTMENT_REPORT_ID) continue;
    const had = latest.get(e.exhibitId);
    if (!had || e.version > had.version) latest.set(e.exhibitId, e);
  }
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...latest.values()].sort((a, b) => rank(a.exhibitId) - rank(b.exhibitId));
}

/** An exhibit from the shared registry or, for staff, the exhibits the host passed in. */
export function resolvePrintExhibit(exhibitId: string, version: number | undefined, staffExhibits: readonly AnyExhibit[] = []): AnyExhibit | null {
  const shared = version !== undefined ? exhibitById(exhibitId, version) : exhibitById(exhibitId);
  if (shared) return shared;
  const own = staffExhibits.filter((e) => e.exhibitId === exhibitId && (version === undefined ? e.status !== "retired" : e.version === version));
  return own.sort((a, b) => b.version - a.version)[0] ?? null;
}

function mayPrint(e: AnyExhibit, reportId: string, viewer: PrintViewer, variant: "exhibit" | "detailed"): boolean {
  if (!e.variants.includes(variant)) return false;
  if (viewer === "staff") return true;
  const report = reportById(reportId);
  return reportId !== INVESTMENT_REPORT_ID && e.audiences.includes("investor") && (report?.audiences.includes("investor") ?? false);
}

/**
 * The ordered pages of one print. `pins` (from a stored print) fixes the
 * exhibit versions and the set of exhibits, so a reprint renders what was
 * printed and nothing registered since. Exhibits that are
 * not registered, not offered in the variant, or not for the viewer are left
 * out, never replaced.
 */
export function printPlan(mode: PrintMode, viewer: PrintViewer, pins: readonly PrintPin[] = [], staffExhibits: readonly AnyExhibit[] = [], options: PrintPlanOptions = {}): PrintEntry[] {
  const pinMap = new Map(pins.map((p) => [p.exhibitId, p.version]));
  const tablePins = options.tablePins ?? [];
  const tablePinMap = new Map(tablePins.map((p) => [p.tableId, p.version]));
  const reportPinMap = new Map((options.reportPins ?? []).map((p) => [p.reportId, p.version]));
  // A stored print (any pin) reprints exactly what it printed: an older print without table pins prints no tables.
  const stored = pinMap.size > 0 || tablePinMap.size > 0 || reportPinMap.size > 0;
  // Reports print as chapters, except in a print stored before chapters, which reprints its pinned exhibits.
  const chapters = !stored || reportPinMap.size > 0;
  // Investors never print staff exhibits, whatever a host passes.
  const staffOwn = viewer === "staff" ? staffExhibits : [];
  const resolve = (id: string, pinned: Map<string, number>) => resolvePrintExhibit(id, pinned.get(id), staffOwn);
  const out: PrintEntry[] = [{ kind: "cover", key: "cover" }];
  const add = (slot: Slot, section: PrintSection, variant: "exhibit" | "detailed", staffOnly = false) => {
    // A stored print reprints exactly what it printed: nothing it did not pin.
    if (pinMap.size > 0 && !pinMap.has(slot.exhibitId)) return;
    const reportId = reportOfExhibit(slot.exhibitId);
    const e = resolve(slot.exhibitId, pinMap);
    if (!reportId || !e || !mayPrint(e, reportId, viewer, variant)) return;
    out.push({
      kind: "exhibit",
      key: `${section}:${e.exhibitId}`,
      exhibitId: e.exhibitId,
      version: e.version,
      variant,
      reportId,
      heading: slot.heading,
      section,
      ...(slot.target ? { target: true } : {}),
      ...(staffOnly ? { staffOnly: true } : {}),
    });
  };

  const r6: Slot[] =
    viewer === "staff" && mode !== "executive"
      ? investmentExhibits(staffOwn).map((e) => ({ exhibitId: e.exhibitId, heading: `Enterprise and Investment Value: ${e.title}` }))
      : [];

  // Level 1: the R0 executive dashboard, whole or not at all.
  const dashboard: PrintPin[] = [];
  for (const id of DASHBOARD_EXHIBITS) {
    if (stored && !pinMap.has(id)) break;
    const e = resolve(id, pinMap);
    if (!e || !mayPrint(e, "summary", viewer, "exhibit")) break;
    dashboard.push({ exhibitId: e.exhibitId, version: e.version });
  }
  if (dashboard.length === DASHBOARD_EXHIBITS.length) out.push({ kind: "dashboard", key: "dashboard", exhibits: dashboard });

  // Level 3: data tables. Investors get the investor tables their audience may see; staff also the R6 tables the host passes.
  const audience = viewer === "staff" ? "staff" : "investor";
  const staffTables = viewer === "staff" ? (options.staffTables ?? []).filter((t) => t.reportId === INVESTMENT_REPORT_ID && t.audiences.includes("staff")) : [];
  const tablesOf = (reportId: string): AnyTable[] => (reportId === INVESTMENT_REPORT_ID ? [...staffTables] : dataTablesFor(reportId, audience));
  const addTable = (t: AnyTable, section: PrintTableSection) => {
    if (stored && tablePinMap.get(t.tableId) !== t.version) return;
    if (out.some((e) => e.kind === "table" && e.tableId === t.tableId)) return;
    out.push({
      kind: "table",
      key: `${section}:${t.tableId}`,
      tableId: t.tableId,
      version: t.version,
      reportId: t.reportId,
      heading: section === "main" ? `Data: ${t.title}` : t.title,
      section,
      period: t.period,
      ...(t.reportId === INVESTMENT_REPORT_ID ? { staffOnly: true } : {}),
    });
  };

  // A report as a chapter: registered for investors (staff print what investors print), at the pinned version when stored.
  const addReport = (reportId: string) => {
    const report = reportById(reportId);
    if (!report || !report.audiences.includes("investor")) return false;
    if (stored && reportPinMap.get(reportId) !== report.version) return false;
    out.push({ kind: "report", key: `report:${reportId}`, reportId, version: report.version, heading: report.title });
    return true;
  };
  const keyTable = (reportId: string) => {
    const key = tablesOf(reportId).find((t) => t.tableId === KEY_TABLES[reportId]);
    if (key) addTable(key, "main");
  };

  if (mode === "executive") {
    if (chapters) addReport("member-value");
    else for (const s of EXECUTIVE) add(s, "main", "exhibit");
    return out;
  }
  // Level 2: each report as a chapter (legacy: its principal exhibits), then its key table; R6's exhibits for staff.
  if (chapters) for (const reportId of CHAPTER_REPORTS) if (addReport(reportId)) keyTable(reportId);
  const slots: { slot: Slot; staffOnly: boolean }[] = [...(chapters ? [] : STANDARD.map((slot) => ({ slot, staffOnly: false }))), ...r6.map((slot) => ({ slot, staffOnly: true }))];
  slots.forEach(({ slot, staffOnly }, i) => {
    add(slot, "main", "exhibit", staffOnly);
    const reportId = reportOfExhibit(slot.exhibitId);
    const next = slots[i + 1] ? reportOfExhibit(slots[i + 1].slot.exhibitId) : null;
    if (!reportId || next === reportId) return;
    if (out.some((e) => e.kind === "exhibit" && e.reportId === reportId)) keyTable(reportId);
  });
  if (mode === "standard") return out;

  // The chapters already carry what the supporting exhibits showed.
  if (!chapters) for (const s of SUPPORTING) add(s, "supporting", "exhibit");
  // Every exhibit printed above, again as its detailed schedule with methodology.
  const printed = out.filter((e): e is PrintExhibitEntry => e.kind === "exhibit");
  for (const e of printed) add({ exhibitId: e.exhibitId, heading: `Schedule: ${resolve(e.exhibitId, pinMap)?.title ?? e.exhibitId}` }, "schedules", "detailed", e.staffOnly === true);
  // Every data table of the printed reports (R0 through the dashboard), in report order; key tables print once.
  const reports = new Set<string>(out.flatMap((e) => (e.kind === "dashboard" ? ["summary"] : e.kind === "exhibit" || e.kind === "table" || e.kind === "report" ? [e.reportId] : [])));
  for (const reportId of [...INVESTOR_REPORTS.map((r) => r.reportId), INVESTMENT_REPORT_ID]) {
    if (!reports.has(reportId)) continue;
    for (const t of tablesOf(reportId)) addTable(t, "tables");
  }
  out.push({ kind: "methodology", key: "methodology" });
  out.push({ kind: "assumptions", key: "assumptions" });
  out.push({ kind: "dependencies", key: "dependencies" });
  return out;
}

/** An investor data table by id, or for staff one the host passed in. */
export function resolvePrintTable(tableId: string, version: number, staffTables: readonly AnyTable[] = []): AnyTable | null {
  return [...DATA_TABLES, ...staffTables].find((t) => t.tableId === tableId && t.version === version) ?? null;
}

/** The most value columns a printed table block holds: twelve months fit a landscape sheet beside the row labels. */
export const PRINT_TABLE_BLOCK = 12;

/**
 * A wide table's value columns split into blocks that fit the page width:
 * index ranges [start, end) of at most `max` columns, so a 60-month schedule
 * prints as five 12-month blocks, each with the row labels repeated.
 */
export function tableBlocks(columnCount: number, max = PRINT_TABLE_BLOCK): { start: number; end: number }[] {
  if (columnCount <= 0) return [{ start: 0, end: 0 }];
  const out: { start: number; end: number }[] = [];
  for (let start = 0; start < columnCount; start += max) out.push({ start, end: Math.min(columnCount, start + max) });
  return out;
}

/** The exhibits a print shows (the dashboard's included), each once, with the versions to pin. */
export function printPins(entries: readonly PrintEntry[]): PrintPin[] {
  const seen = new Map<string, number>();
  for (const e of entries) {
    if (e.kind === "dashboard") for (const p of e.exhibits) if (!seen.has(p.exhibitId)) seen.set(p.exhibitId, p.version);
    if (e.kind === "exhibit" && !seen.has(e.exhibitId)) seen.set(e.exhibitId, e.version);
  }
  return [...seen].map(([exhibitId, version]) => ({ exhibitId, version }));
}

/** The data tables a print shows, each once, with the versions to pin. */
export function printTablePins(entries: readonly PrintEntry[]): PrintTablePin[] {
  const seen = new Map<string, number>();
  for (const e of entries) if (e.kind === "table" && !seen.has(e.tableId)) seen.set(e.tableId, e.version);
  return [...seen].map(([tableId, version]) => ({ tableId, version }));
}

/** The reports a print shows as chapters, with the versions to pin. */
export function printReportPins(entries: readonly PrintEntry[]): PrintReportPin[] {
  return entries.filter((e): e is PrintReportEntry => e.kind === "report").map((e) => ({ reportId: e.reportId, version: e.version }));
}

/**
 * What a stored print records besides its snapshot: the mode, the pinned
 * exhibits, data tables and chapter reports, and the renderer version. Prints
 * stored before task 105 have no `tables` and reprint without any; prints
 * stored before chapters have no `reports` and reprint their exhibits.
 */
export type PrintRecord = { mode: PrintMode; exhibits: PrintPin[]; tables?: PrintTablePin[]; reports?: PrintReportPin[]; rendererVersion: string };

export function printRecord(mode: PrintMode, viewer: PrintViewer, rendererVersion: string): PrintRecord {
  const plan = printPlan(mode, viewer);
  return { mode, exhibits: printPins(plan), tables: printTablePins(plan), reports: printReportPins(plan), rendererVersion };
}

/** A stored print record read back, or null when it is not one. */
export function readPrintRecord(raw: unknown): PrintRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isPrintMode(r.mode) || typeof r.rendererVersion !== "string" || !Array.isArray(r.exhibits)) return null;
  const exhibits: PrintPin[] = [];
  for (const p of r.exhibits) {
    const x = p as Record<string, unknown> | null;
    if (!x || typeof x.exhibitId !== "string" || !Number.isInteger(x.version)) return null;
    exhibits.push({ exhibitId: x.exhibitId, version: x.version as number });
  }
  if (r.tables === undefined) return { mode: r.mode, exhibits, rendererVersion: r.rendererVersion };
  if (!Array.isArray(r.tables)) return null;
  const tables: PrintTablePin[] = [];
  for (const p of r.tables) {
    const x = p as Record<string, unknown> | null;
    if (!x || typeof x.tableId !== "string" || !Number.isInteger(x.version)) return null;
    tables.push({ tableId: x.tableId, version: x.version as number });
  }
  if (r.reports === undefined) return { mode: r.mode, exhibits, tables, rendererVersion: r.rendererVersion };
  if (!Array.isArray(r.reports)) return null;
  const reports: PrintReportPin[] = [];
  for (const p of r.reports) {
    const x = p as Record<string, unknown> | null;
    if (!x || typeof x.reportId !== "string" || !Number.isInteger(x.version)) return null;
    reports.push({ reportId: x.reportId, version: x.version as number });
  }
  return { mode: r.mode, exhibits, tables, reports, rendererVersion: r.rendererVersion };
}
