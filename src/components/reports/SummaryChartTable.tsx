import type { Unit } from "@/lib/reports/types";
import { formatUnit } from "./format";
import type { ChartSeries } from "./SvgChart";

/**
 * A summary chart's exact values as a table. On the page it is visually hidden
 * (for assistive technology); in the expanded chart it shows, styled, under the
 * larger chart. The same series either way: nothing is recalculated.
 */
export function ChartTable({ caption, periods, series, unit, visible = false }: { caption: string; periods: string[]; series: ChartSeries[]; unit: Unit; visible?: boolean }) {
  if (!visible)
    return (
      // The wrapper, not the table, is visually hidden: a table ignores sr-only's 1px width and would widen the page.
      <div className="sr-only" data-chart-table="" data-periods={periods.length}>
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Series</th>
              {periods.map((p) => (
                <th key={p} scope="col">
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                {s.values.map((v, i) => (
                  <td key={i}>{formatUnit(s.unit ?? unit, v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return (
    <table className="w-full border-collapse text-left text-[13px] tabular-nums" data-chart-values="">
      <caption className="text-fg mb-2 text-left text-[13px] font-semibold">Values: {caption}</caption>
      <thead>
        <tr className="border-line border-b">
          <th scope="col" className="text-fg-mid bg-white py-1.5 pr-4 font-medium whitespace-nowrap">
            Series
          </th>
          {periods.map((p) => (
            <th key={p} scope="col" className="text-fg-mid py-1.5 pr-3 text-right font-medium whitespace-nowrap">
              {p}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {series.map((s) => (
          <tr key={s.label} className="border-line border-b last:border-b-0">
            <th scope="row" className="text-fg bg-white py-1.5 pr-4 font-medium whitespace-nowrap">
              {s.label}
            </th>
            {s.values.map((v, i) => (
              <td key={i} className="text-fg py-1.5 pr-3 text-right whitespace-nowrap">
                {formatUnit(s.unit ?? unit, v)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
