/**
 * SERVER-ONLY, STAFF ROUTES ONLY. The R6 Enterprise & Investment Value data
 * tables (BP-03 task 102), staff-only until decision M6 releases R6.
 *
 * Kept apart from `./index` on purpose, like `staff-exhibits.ts`: the R6
 * tables read the investment module's result, which must never reach an
 * investor route or a client bundle. Each table is the R6 exhibit's own
 * table, so the Data view and the exhibit never differ.
 */
import type { InvestmentOutputs } from "@/lib/scenario/investment";
import type { DataTableDef, ExhibitDef } from "../types";
import { R6_AUDIENCES, R6_ENGINE } from "../r6/common";
import { investmentValuationMatrix } from "../r6/valuation-matrix";
import { investmentOwnershipProceeds } from "../r6/ownership-proceeds";

export type StaffDataTable = DataTableDef<InvestmentOutputs>;

/** One R6 exhibit's table as a data table; a row with fewer cells than columns is padded with blank text (one value, not one per multiple). */
function fromExhibit(tableId: string, title: string, e: ExhibitDef<InvestmentOutputs>): StaffDataTable {
  const columns = e.table.columns.slice(1);
  return {
    tableId,
    version: 1,
    reportId: "investment-value",
    title,
    period: "point",
    columns: () => columns,
    rows: (r) => e.table.rows(r).map((x) => ({ ...x, cells: [...x.cells, ...Array<string>(Math.max(0, columns.length - x.cells.length)).fill("")] })),
    dependsOn: e.dependsOn,
    notes: [...e.qualifications, "A value that does not vary with the multiple is shown once, in the first column."],
    audiences: R6_AUDIENCES,
    engine: R6_ENGINE,
  };
}

/** Staff-only tables, in display order. */
export const STAFF_DATA_TABLES: readonly StaffDataTable[] = [
  fromExhibit("investment.valuation-matrix", "Valuation matrix", investmentValuationMatrix),
  fromExhibit("investment.ownership-proceeds", "Capitalization, ownership, dilution, proceeds, MOIC and IRR", investmentOwnershipProceeds),
];

export const staffDataTableById = (id: string) => STAFF_DATA_TABLES.find((t) => t.tableId === id);
