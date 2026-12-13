/**
 * CSV and XLSX export of the supporting data tables (BP-03 task 104; design
 * revision 2026-12-13, "Print and export"). Pure: the route selects the
 * tables, checks the audience and calculates the result; this module only
 * writes what the tables select, so an export always matches the Data view.
 *
 * Both formats carry a metadata block (scenario, engine and model versions,
 * as-of date, input hash, units). Numbers stay numbers, in full precision; a
 * missing figure is an empty cell and fixed text such as "Not modeled" is
 * kept as text. Output depends only on the arguments, so identical inputs
 * give identical files.
 */
import ExcelJS from "exceljs";
// The CSV cell rule of the plan export, kept here so investor routes never import the plan modules.
const FORMULA = /^[=+\-@\t\r]/;
function csvCell(c: string | number | null | undefined): string {
  if (c === null || c === undefined) return "";
  if (typeof c === "number") return Number.isFinite(c) ? String(c) : "";
  const s = FORMULA.test(c) ? `'${c}` : c;
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
import type { DataRow, DataTableDef, Unit } from "./types";

export const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const CSV_CONTENT_TYPE = "text/csv; charset=utf-8";

export type TableExportFormat = "csv" | "xlsx";
export const TABLE_EXPORT_FORMATS: readonly TableExportFormat[] = ["csv", "xlsx"];

/** Identity printed at the top of every export. */
export type TableExportMeta = {
  scenarioLabel: string;
  /** For example "Engine v05.04 | Model v05.01". */
  versionLine: string;
  engineVersion: string;
  /** ISO date or timestamp the figures were calculated. */
  asOf: string;
  /** The report the tables belong to, when the export is a report's tables. */
  reportTitle?: string;
  inputHash?: string;
  snapshotId?: string;
};

export const UNITS_NOTE =
  "Money is in US dollars thousands ($K) as the model calculates it; rows marked USD are formatted in millions in the workbook. Percent rows are percentage points. Empty cells are figures the model does not define.";

/** What each row's unit means, in the export's Unit column. */
export const UNIT_WORDS: Record<Unit, string> = {
  usd: "USD thousands",
  "usd-k": "USD thousands",
  percent: "Percent",
  count: "Count",
  months: "Months",
  hours: "Hours",
  multiple: "Multiple",
  text: "Text",
};

/** Excel number formats by unit. Values are never scaled; `usd` displays $K values as millions. */
export const UNIT_FORMATS: Record<Unit, string | undefined> = {
  usd: '"$"#,##0.00,"M";-"$"#,##0.00,"M"',
  "usd-k": '"$"#,##0"K";-"$"#,##0"K"',
  percent: '0.0"%"',
  count: "#,##0",
  months: "#,##0.0",
  hours: "#,##0.0",
  multiple: '0.0"x"',
  text: undefined,
};

/** One table, evaluated against the result once. */
export type EvaluatedTable = { tableId: string; version: number; title: string; columns: string[]; rows: DataRow[]; notes: string[] };

export function evaluateTables<R>(tables: readonly DataTableDef<R>[], result: R): EvaluatedTable[] {
  return tables.map((t) => ({ tableId: t.tableId, version: t.version, title: t.title, columns: t.columns(result), rows: t.rows(result), notes: t.notes }));
}

function metaRows(meta: TableExportMeta): [string, string][] {
  const rows: [string, string][] = [["Scenario", meta.scenarioLabel]];
  if (meta.reportTitle) rows.push(["Report", meta.reportTitle]);
  rows.push(["Version", meta.versionLine], ["Engine", meta.engineVersion], ["As of", meta.asOf]);
  if (meta.snapshotId) rows.push(["Snapshot", meta.snapshotId]);
  if (meta.inputHash) rows.push(["Input hash", meta.inputHash]);
  rows.push(["Units", UNITS_NOTE], ["Status", "Illustrative scenario, not a forecast. Values only; changing a cell recalculates nothing."]);
  return rows;
}

const cellValue = (c: number | string | null | undefined): number | string | null =>
  c === null || c === undefined ? null : typeof c === "number" ? (Number.isFinite(c) ? c : null) : c;

// ----- CSV -----

const line = (cells: (number | string | null)[]) => cells.map((c) => csvCell(cellValue(c))).join(",");

/**
 * One CSV file: the metadata block, then each table after a blank line, as a
 * title row, a header row (Label, Unit, the table's columns, Note) and its
 * rows; the table's notes follow. RFC 4180 (CRLF, quoted where needed) with a
 * UTF-8 byte order mark; text a spreadsheet would run as a formula is
 * prefixed with a quote.
 */
export function tablesToCsv<R>(tables: readonly DataTableDef<R>[], result: R, meta: TableExportMeta): string {
  const out: string[] = metaRows(meta).map(([k, v]) => line([k, v]));
  for (const t of evaluateTables(tables, result)) {
    out.push("");
    out.push(line([t.title]));
    out.push(line(["Label", "Unit", ...t.columns, "Note"]));
    for (const r of t.rows) {
      const cells = t.columns.map((_, i) => cellValue(r.cells[i]));
      out.push(line([r.label, UNIT_WORDS[r.unit], ...cells, r.note ?? null]));
    }
    for (const n of t.notes) out.push(line([`Note: ${n}`]));
  }
  return `﻿${out.join("\r\n")}\r\n`;
}

// ----- XLSX -----

const SHEET_MAX = 31;

/**
 * Sheet names Excel accepts: no []:*?/\ characters, no leading or trailing
 * apostrophe, at most 31 characters, unique regardless of case.
 */
export function sheetNames(titles: readonly string[]): string[] {
  const used = new Set<string>();
  return titles.map((title) => {
    const base =
      title
        .replace(/[[\]:*?/\\]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^'+|'+$/g, "")
        .slice(0, SHEET_MAX)
        .trim() || "Table";
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) {
      const suffix = ` (${n})`;
      name = `${base.slice(0, SHEET_MAX - suffix.length).trimEnd()}${suffix}`;
    }
    used.add(name.toLowerCase());
    return name;
  });
}

const GREY = { argb: "FF555555" };

/**
 * One workbook, one sheet per table. Each sheet opens with the metadata
 * block, then the header row (Label, Unit, columns, Note) and the rows;
 * numbers are numeric cells with a format by unit, totals and subtotals are
 * bold, and the table's notes follow. No formulas.
 */
export async function tablesToWorkbook<R>(tables: readonly DataTableDef<R>[], result: R, meta: TableExportMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Spaarke Scenario Lab";
  const at = new Date(meta.asOf);
  if (!Number.isNaN(at.getTime())) {
    wb.created = at;
    wb.modified = at;
  }
  const evaluated = evaluateTables(tables, result);
  const names = sheetNames(evaluated.map((t) => t.title));
  evaluated.forEach((t, i) => {
    const ws = wb.addWorksheet(names[i]);
    ws.addRow([t.title]).font = { bold: true, size: 14 };
    for (const [k, v] of metaRows(meta)) {
      const r = ws.addRow([k, v]);
      r.getCell(1).font = { bold: true };
      r.getCell(2).font = { color: GREY };
    }
    ws.addRow([]);
    const head = ws.addRow(["Label", "Unit", ...t.columns, "Note"]);
    head.font = { bold: true };
    const headerRow = head.number;
    for (const r of t.rows) {
      const cells = t.columns.map((_, c) => cellValue(r.cells[c]));
      const row = ws.addRow([r.label, UNIT_WORDS[r.unit], ...cells.map((c) => (c === null ? undefined : c)), r.note ?? undefined]);
      const fmt = UNIT_FORMATS[r.unit];
      cells.forEach((c, c0) => {
        if (typeof c === "number" && fmt) row.getCell(c0 + 3).numFmt = fmt;
      });
      if (r.emphasis) row.font = { bold: true };
    }
    if (t.notes.length) ws.addRow([]);
    for (const n of t.notes) ws.addRow([`Note: ${n}`]).font = { italic: true, color: GREY };
    ws.getColumn(1).width = 40;
    ws.getColumn(2).width = 16;
    for (let c = 3; c < 3 + t.columns.length; c++) ws.getColumn(c).width = 14;
    ws.views = [{ state: "frozen", xSplit: 1, ySplit: headerRow }];
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const LABEL_MAX = 120;

/** A scenario label safe to print: one line, no control characters, bounded. */
export function cleanLabel(value: unknown): string {
  const s = typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim() : "";
  return s.slice(0, LABEL_MAX) || "Scenario";
}

/** `spaarke-scenario-<report>-<yyyy-mm-dd>.<ext>`. */
export function exportFileName(report: string, asOf: string, format: TableExportFormat): string {
  const slug =
    report
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "tables";
  const day = /^\d{4}-\d{2}-\d{2}/.test(asOf) ? asOf.slice(0, 10) : "undated";
  return `spaarke-scenario-${slug}-${day}.${format}`;
}
