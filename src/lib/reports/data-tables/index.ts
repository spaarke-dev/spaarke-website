/**
 * Supporting financial data tables (drill-down level 3), one registry shared
 * by the report Data view, CSV and XLSX export and Print Analysis's Detailed
 * mode. Each table belongs to one canonical report. Tables select engine
 * outputs; no new formulas here.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { Audience, DataTableDef } from "../types";

export type InvestorDataTable = DataTableDef<InvestorV5Outputs>;

/** Filled by the data-table task (102); the order is the Data view's order. */
export const DATA_TABLES: InvestorDataTable[] = [];

export const dataTableById = (id: string) => DATA_TABLES.find((t) => t.tableId === id);

/** The tables of one report that an audience may see (the server applies the same rule to exports). */
export const dataTablesFor = (reportId: string, audience: Audience) =>
  DATA_TABLES.filter((t) => t.reportId === reportId && t.audiences.includes(audience));
