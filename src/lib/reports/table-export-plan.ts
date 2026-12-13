/**
 * SERVER-ONLY (it applies the audience policy). Which data tables an export
 * request may have (BP-03 task 104; design revision 2026-12-13, "Integrity:
 * access at the data and export routes").
 *
 * Pure: the route resolves the caller's held audiences (`audiencesFor`) and
 * passes them in; the table and report catalogs default to the registries
 * and are injectable for tests. A table the caller may not see is refused,
 * never silently dropped, so an export never claims to be complete when it
 * is not. Staff-only tables (R6) never reach an investor.
 */
import { visibleTo } from "./audience";
import { DATA_TABLES } from "./data-tables";
import { INVESTOR_REPORTS } from "./reports";
import type { Audience, DataTableDef, ReportDef } from "./types";

export const TABLE_IDS_MAX = 40;
const ID_RE = /^[a-z0-9][a-z0-9.-]{0,80}$/;

export type ExportCatalog<R> = {
  tables: readonly DataTableDef<R>[];
  reports: readonly Pick<ReportDef, "reportId" | "title" | "audiences">[];
};

export type ExportRequest = {
  /** The audiences the caller holds; null when nobody is signed in. */
  held: ReadonlySet<Audience> | null;
  reportId?: unknown;
  tableIds?: unknown;
};

export type ExportPlan<R> =
  | { ok: true; tables: DataTableDef<R>[]; reportId: string; reportTitle?: string }
  | { ok: false; status: 400 | 401 | 403 | 404; error: string };

const refuse = (status: 400 | 401 | 403 | 404, error: string) => ({ ok: false as const, status, error });

export function planExport<R = unknown>(req: ExportRequest, catalog?: ExportCatalog<R>): ExportPlan<R> {
  const { tables, reports } = catalog ?? ({ tables: DATA_TABLES, reports: INVESTOR_REPORTS } as unknown as ExportCatalog<R>);
  const held = req.held;
  if (!held) return refuse(401, "Sign in to export the data tables.");

  const reportId = req.reportId === undefined || req.reportId === null || req.reportId === "" ? undefined : req.reportId;
  if (reportId !== undefined && (typeof reportId !== "string" || !ID_RE.test(reportId))) return refuse(400, "Name a report");
  let ids: string[] | undefined;
  if (req.tableIds !== undefined && req.tableIds !== null) {
    if (!Array.isArray(req.tableIds) || req.tableIds.length === 0 || req.tableIds.length > TABLE_IDS_MAX) return refuse(400, "Name the tables to export");
    if (!req.tableIds.every((t): t is string => typeof t === "string" && ID_RE.test(t))) return refuse(400, "Name the tables to export");
    ids = [...new Set(req.tableIds)];
  }
  if (reportId === undefined && ids === undefined) return refuse(400, "Name a report or the tables to export");

  const report = reportId !== undefined ? reports.find((r) => r.reportId === reportId) : undefined;
  if (reportId !== undefined) {
    if (!report && !tables.some((t) => t.reportId === reportId)) return refuse(404, "No such report");
    if (report && !visibleTo(held, report)) return refuse(403, "These tables are not available to you.");
  }

  if (ids) {
    const chosen: DataTableDef<R>[] = [];
    for (const id of ids) {
      const t = tables.find((x) => x.tableId === id);
      if (!t) return refuse(404, "No such table");
      if (reportId !== undefined && t.reportId !== reportId) return refuse(400, "A table belongs to another report");
      if (!visibleTo(held, t)) return refuse(403, "These tables are not available to you.");
      chosen.push(t);
    }
    const owner = reportId ?? chosen[0].reportId;
    const title = report?.title ?? reports.find((r) => r.reportId === owner)?.title;
    return { ok: true, tables: chosen, reportId: owner, ...(title ? { reportTitle: title } : {}) };
  }

  // A report's tables: those the caller's audiences include, in registry order (as `dataTablesFor`).
  const chosen = tables.filter((t) => t.reportId === reportId && visibleTo(held, t));
  if (chosen.length === 0) return refuse(404, "This report has no data tables to export");
  return { ok: true, tables: chosen, reportId: reportId!, ...(report ? { reportTitle: report.title } : {}) };
}
