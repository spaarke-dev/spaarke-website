import type { DataTableDef } from "@/lib/reports/types";
import { tableBlocks } from "@/lib/reports/print-plan";
import { readDataTable, ROW_UNITS } from "../DataTableView";
import { PERIOD_LABELS } from "../format";

/**
 * One supporting data table on paper (BP-03 task 105): the Data view's
 * table (`readDataTable`, the same selections and formatting) laid out to fit
 * a landscape sheet. A wide schedule, such as 60 months, prints as blocks of
 * at most twelve value columns, each repeating the row labels, so nothing
 * scrolls or is cut at the page edge. The unit sits under each row label
 * instead of in a column of its own, so a block is at most 13 columns.
 *
 * Computes nothing; no hooks, no controls.
 */
export function PrintDataTable<R>({ table, result }: { table: DataTableDef<R>; result: R }) {
  const read = readDataTable(table, result);
  const blocks = tableBlocks(read.columns.length);
  const period = PERIOD_LABELS[table.period];
  return (
    <div data-print-table={table.tableId} data-print-table-version={table.version} className="grid gap-3">
      <p className="text-fg-mid text-[13px]">
        {period} · Table {table.tableId} v{table.version}
        {blocks.length > 1 ? ` · in ${blocks.length} blocks of up to ${blocks[0].end - blocks[0].start} columns` : ""}
      </p>
      {blocks.map((b, bi) => {
        const cols = read.columns.slice(b.start, b.end);
        const range = blocks.length > 1 && cols.length > 0 ? `${cols[0]} to ${cols[cols.length - 1]}` : null;
        const caption = `${table.title}, ${period.toLowerCase()}${range ? `, ${range}` : ""}`;
        return (
          <table key={bi} className="keep w-full border-collapse text-[13px] tabular-nums" data-print-block={bi} data-columns={cols.length + 1}>
            <caption className={range ? "text-fg mb-1 text-left text-[13px] font-semibold" : "sr-only"}>{range ?? caption}</caption>
            <thead>
              <tr className="bg-[#f6f6f4]">
                <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">
                  {read.first}
                </th>
                {cols.map((c, i) => (
                  <th key={`${c}-${i}`} scope="col" className="text-fg-mid px-2 py-2 text-right font-medium whitespace-nowrap">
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
                  <th scope="row" className={`text-fg px-2.5 py-1.5 text-left align-top ${r.emphasis ? "font-semibold" : "font-normal"}`}>
                    {r.label}
                    <span className="text-fg-mid block text-[11px] font-normal">
                      {ROW_UNITS[r.unit]}
                      {r.note ? ` · ${r.note}` : ""}
                    </span>
                  </th>
                  {r.cells.slice(b.start, b.end).map((c, j) => (
                    <td key={j} className="text-fg px-2 py-1.5 text-right align-top whitespace-nowrap">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
      {table.notes.length > 0 && (
        <ul className="text-fg-mid list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
          {table.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
