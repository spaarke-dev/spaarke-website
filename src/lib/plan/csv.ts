/**
 * CSV per report table (BP-01 FR-58; task 056). RFC 4180 with a UTF-8
 * byte order mark so spreadsheet programs read it as UTF-8. Numbers are
 * written in full precision, so a column adds up to the result object.
 * Text that a spreadsheet would run as a formula is prefixed with a quote.
 */
import type { Cell, ReportTable } from "./reports";

const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(c: Cell): string {
  if (c === null || c === undefined) return "";
  if (typeof c === "number") return Number.isFinite(c) ? String(c) : "";
  const s = FORMULA.test(c) ? `'${c}` : c;
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(t: ReportTable): string {
  const lines = [t.columns, ...t.rows].map((r) => r.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "plan";

/** plan-name_v3_<hash8>_table-id[_scenario].csv */
export function exportFilename(plan: { name: string; version: number; inputHash: string }, tableId: string, scenarioId: string | null, ext = "csv"): string {
  return `${slug(plan.name)}_v${plan.version}_${plan.inputHash.slice(0, 8)}_${tableId}${scenarioId ? `_${slug(scenarioId)}` : ""}.${ext}`;
}
