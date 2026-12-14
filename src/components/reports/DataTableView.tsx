import type { DataRow, DataTableDef, Unit } from "@/lib/reports/types";
import { formatUnit, PERIOD_LABELS } from "./format";

/**
 * One supporting data table (drill-down level 3, executive summary design
 * v02): title, period, a unit for every row, the columns and rows the table
 * selects from the result, totals and subtotals in bold, and its notes.
 *
 * Computes nothing: it calls the table's `columns` and `rows` on the result
 * and formats what they return (a negative keeps its minus sign; a missing
 * figure reads N/A, never zero). No hooks and no browser APIs, so the Data
 * view, print and tests render it alike. Wide schedules scroll sideways with
 * the row labels held in place.
 */

/** What a table's columns cover, in words. */
const TABLE_PERIODS: Record<DataTableDef<unknown>["period"], string> = {
  year: PERIOD_LABELS.year,
  month: PERIOD_LABELS.month,
  point: PERIOD_LABELS.point,
};

/** A row's unit as its cells show it (`usd` displays in millions, `usd-k` in thousands). */
export const ROW_UNITS: Record<Unit, string> = {
  usd: "USD M",
  "usd-k": "USD K",
  percent: "%",
  count: "Count",
  months: "Months",
  hours: "Hours",
  multiple: "Multiple",
  text: "Text",
};

/** Everything the table shows, read once from its selections. */
export function readDataTable<R>(table: DataTableDef<R>, result: R) {
  const rows = table.rows(result).map((r: DataRow) => ({
    label: r.label,
    unit: r.unit,
    emphasis: r.emphasis,
    note: r.note,
    cells: r.cells.map((c) => (typeof c === "string" ? c : formatUnit(r.unit, c))),
  }));
  const columns = table.columns(result);
  const width = rows.reduce((w, r) => Math.max(w, r.cells.length), 0);
  // The columns name the cells; a leading extra column names the row labels.
  const [first, cols] = columns.length === width + 1 ? [columns[0], columns.slice(1)] : ["Measure", columns];
  return { first, columns: cols, rows };
}

export function DataTableView<R>({ table, result, headingLevel = 3 }: { table: DataTableDef<R>; result: R; headingLevel?: 3 | 4 }) {
  const read = readDataTable(table, result);
  const H = headingLevel === 3 ? "h3" : "h4";
  const caption = `${table.title}, ${TABLE_PERIODS[table.period].toLowerCase()}`;
  return (
    <section id={`table-${table.tableId}`} data-table={table.tableId} className="border-line min-w-0 scroll-mt-32 md:scroll-mt-[calc(var(--site-h,88px)+var(--lab-bar-h,0px)+var(--report-head,0px)+12px)] rounded-2xl border bg-white p-4 md:p-5">
      <H className="text-fg text-[17px] font-semibold leading-snug">{table.title}</H>
      <p className="text-fg-mid mt-1 text-[13px]">
        {TABLE_PERIODS[table.period]} · Table {table.tableId} v{table.version}
      </p>
      <div
        role="region"
        aria-label={`${caption}, scrolls sideways`}
        tabIndex={0}
        className="mt-3 -mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
      >
        <table className="w-full border-collapse text-[13px] tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-[#f6f6f4]">
              <th scope="col" className="text-fg-mid sticky left-0 z-10 bg-[#f6f6f4] px-2.5 py-2 text-left font-medium whitespace-nowrap">
                {read.first}
              </th>
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium whitespace-nowrap">
                Unit
              </th>
              {read.columns.map((c, i) => (
                <th key={`${c}-${i}`} scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium whitespace-nowrap">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {read.rows.map((r, i) => (
              <tr
                key={`${r.label}-${i}`}
                data-emphasis={r.emphasis}
                className={`border-line border-b last:border-b-0 ${r.emphasis ? "font-semibold" : ""} ${r.emphasis === "total" ? "border-t-2 border-t-black/40" : ""}`}
              >
                <th scope="row" className={`text-fg sticky left-0 z-10 bg-white px-2.5 py-2 text-left whitespace-nowrap ${r.emphasis ? "font-semibold" : "font-normal"}`}>
                  {r.label}
                  {r.note && <span className="text-fg-mid block text-[12px] font-normal whitespace-normal">{r.note}</span>}
                </th>
                <td className="text-fg-mid px-2.5 py-2 text-left whitespace-nowrap">{ROW_UNITS[r.unit]}</td>
                {r.cells.map((c, j) => (
                  <td key={j} className="text-fg px-2.5 py-2 text-right whitespace-nowrap">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.notes.length > 0 && (
        <ul className="text-fg-mid mt-3 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
          {table.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
