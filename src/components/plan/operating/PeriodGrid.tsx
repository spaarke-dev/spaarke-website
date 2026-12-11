"use client";

import { useState } from "react";
import { horizonTotal, periodize, type Period, type Rule } from "@/lib/plan/periods";
import { parseNumber } from "@/lib/plan/edit";

/**
 * A period grid for the Operating plan (task 052): months, quarters or years
 * across, rows down. The header, the first column and the Total column stay
 * put while only the grid scrolls. Total rows are set in bold. In the monthly
 * view a row can be editable cell by cell; a refused value is named below
 * the grid and not applied.
 */

export type GridRow = {
  id: string;
  label: string;
  /** Sixty monthly values. */
  values: readonly number[];
  rule: Rule;
  format?: "money" | "count";
  total?: boolean;
  indent?: boolean;
  /** A short marker after the label, such as "Unconfirmed", with its reason. */
  note?: { text: string; reason: string };
  /** Monthly view only: set one month; returns the refusal, or null when applied. */
  editMonth?: (monthIndex: number, value: number) => string | null;
};

const money = (v: number) => {
  const r = Math.round(v);
  if (r === 0) return "–";
  return r < 0 ? `(${Math.abs(r).toLocaleString("en-US")})` : r.toLocaleString("en-US");
};
const count = (v: number) => (v === 0 ? "–" : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));

export function PeriodGrid({
  caption,
  rows,
  period,
  labels,
  unitNote = "USD K",
  selected,
  onSelect,
}: {
  caption: string;
  rows: GridRow[];
  period: Period;
  labels: string[];
  unitNote?: string;
  /** With onSelect, row labels become buttons that open the row's detail. */
  selected?: string | null;
  onSelect?: (id: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const fmt = (r: GridRow, v: number) => (r.format === "count" ? count(v) : money(v));
  const stickyLeft = "sticky left-0 z-10 bg-white";
  return (
    <div className="min-w-0">
      <div role="region" aria-label={caption} tabIndex={0} className="max-h-[70vh] overflow-auto rounded-lg border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        <table className="min-w-full border-separate border-spacing-0 text-[13px] tabular-nums">
          <caption className="sr-only">
            {caption}, {unitNote}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={`${stickyLeft} top-0 z-30 min-w-[150px] md:min-w-[220px] border-b border-line px-3 py-2 text-left font-medium`}>
                {unitNote}
              </th>
              {labels.map((l) => (
                <th key={l} scope="col" className="sticky top-0 z-20 whitespace-nowrap border-b border-line bg-white px-2 py-2 text-right font-medium text-fg-mid">
                  {l}
                </th>
              ))}
              <th scope="col" className="sticky right-0 top-0 z-30 whitespace-nowrap border-b border-l border-line bg-[#f6f6f4] px-3 py-2 text-right font-medium">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const cells = periodize(r.values, period, r.rule);
              const editable = period === "month" && r.editMonth;
              return (
                <tr key={r.id} className={`${r.total ? "font-semibold" : ""} ${selected === r.id ? "[&>*]:bg-[#eef2fb]" : ""}`}>
                  <th scope="row" className={`${stickyLeft} border-b border-line px-3 py-1.5 text-left ${r.total ? "font-semibold" : "font-normal"} ${r.indent ? "pl-6" : ""}`}>
                    {onSelect ? (
                      <button type="button" aria-pressed={selected === r.id} className={`text-left underline decoration-line-strong underline-offset-2 hover:decoration-black ${selected === r.id ? "decoration-black" : ""}`} onClick={() => onSelect(r.id)}>
                        {r.label}
                      </button>
                    ) : (
                      r.label
                    )}
                    {r.note ? (
                      <span title={r.note.reason} className="ml-2 rounded-full border border-[#e6c891] bg-[#fdf7ec] px-1.5 py-0.5 text-[11px] font-normal text-[#8a5a12]">
                        {r.note.text}
                      </span>
                    ) : null}
                  </th>
                  {cells.map((v, i) => (
                    <td key={i} className="whitespace-nowrap border-b border-line px-2 py-1.5 text-right">
                      {editable ? <CellInput value={v} label={`${r.label}, ${labels[i]}`} onCommit={(n) => {
                            const refused = r.editMonth!(i, n);
                            setError(refused ? `${r.label}, ${labels[i]}: ${refused}` : null);
                          }} /> : fmt(r, v)}
                    </td>
                  ))}
                  <td className="sticky right-0 whitespace-nowrap border-b border-l border-line bg-[#f6f6f4] px-3 py-1.5 text-right">{r.rule === "point" ? <span title="At month 60">{fmt(r, horizonTotal(r.values, "point"))}</span> : fmt(r, horizonTotal(r.values, "flow"))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-[12px] text-[#8b2525]">
          {error}. Not applied.
        </p>
      ) : null}
    </div>
  );
}

function CellInput({ value, label, onCommit }: { value: number; label: string; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (text: string) => {
    setDraft(null);
    const n = parseNumber(text);
    if (n !== null && n !== value) onCommit(n);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      className="w-12 rounded border border-line-strong bg-white px-1 py-0.5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
      value={draft ?? String(value)}
      onChange={(e) => setDraft(e.currentTarget.value)}
      onBlur={(e) => draft !== null && commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(e.currentTarget.value);
        if (e.key === "Escape") setDraft(null);
      }}
    />
  );
}
