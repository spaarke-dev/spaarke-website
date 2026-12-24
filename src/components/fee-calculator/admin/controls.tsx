"use client";

import { useId, useState, type ReactNode } from "react";
import { Badge } from "@/components/admin/Badge";
import { FIELD, QUIET } from "@/components/admin/useAdminRequest";
import { NumberField } from "@/components/fee-calculator/NumberField";
import type { Linear } from "@/lib/fee-calculator/engine";
import type { FeeDoc, FeeSource } from "@/lib/fee-calculator/fees";
import type { Problem } from "@/lib/fee-calculator/compare";

/** What every tab gets: the document, a way to change it, and what is wrong with it. */
export interface TabProps {
  doc: FeeDoc;
  live: FeeDoc;
  edit: (next: FeeDoc) => void;
  problems: Problem[];
}

const LABEL = "text-fg block text-sm font-medium";

export function Num({ label, value, onChange, max, compact }: { label: string; value: number; onChange: (v: number) => void; max?: number; compact?: boolean }) {
  const invalid = max === undefined ? "Enter zero or more" : `Enter 0 to ${max.toLocaleString("en-US")}`;
  return <NumberField label={label} value={value} max={max} compact={compact} invalid={invalid} onChange={(v) => onChange(v ?? 0)} />;
}

/** Keeps the last good text when emptied, and says so. */
export function Text({ label, value, onChange, optional = false, multiline = false }: { label: string; value: string; onChange: (v: string) => void; optional?: boolean; multiline?: boolean }) {
  const id = useId();
  const [text, setText] = useState(value);
  const bad = !optional && !text.trim();
  const props = {
    id,
    value: text,
    "aria-invalid": bad || undefined,
    "aria-describedby": bad ? `${id}-error` : undefined,
    onChange: (e: { target: { value: string } }) => {
      setText(e.target.value);
      if (optional || e.target.value.trim()) onChange(e.target.value.trim());
    },
  };
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {multiline ? <textarea {...props} rows={2} className={`${FIELD} mt-1.5 h-auto py-2`} /> : <input {...props} type="text" autoComplete="off" className={`${FIELD} mt-1.5 h-11`} />}
      {bad ? (
        <p id={`${id}-error`} className="text-fee-alert mt-1 text-[13px]">
          This cannot be blank
        </p>
      ) : null}
    </div>
  );
}

export function Choice<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as T)} className={`${FIELD} mt-1.5 h-11`}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="text-fg flex min-h-11 items-center gap-2 text-sm font-medium">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-cta-blue h-4 w-4" />
      {label}
    </label>
  );
}

export function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-line border-t pt-5">
      <h3 id={id} className="text-base font-semibold">
        {title}
      </h3>
      {hint ? <p className="text-fg-mid mt-1 max-w-3xl text-sm">{hint}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}
export const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>;

/** A running total that has to reach 100. */
export function Total({ value }: { value: number }) {
  const ok = Math.abs(value - 100) <= 0.01;
  const shown = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return <p className={`text-sm ${ok ? "text-fg-mid" : "text-fee-alert font-medium"}`}>{ok ? "Adds to 100%" : `Adds to ${shown}%. It must add to 100%.`}</p>;
}

/** A source and date verify a group of figures. Half an entry is not kept, and the hint says so. */
export function SourceField({ what, value, onChange }: { what: string; value: FeeSource | undefined; onChange: (v: FeeSource | null) => void }) {
  const id = useId();
  const [source, setSource] = useState(value?.source ?? "");
  const [date, setDate] = useState(value?.date ?? "");
  const change = (s: string, d: string) => {
    setSource(s);
    setDate(d);
    onChange(s.trim() && d ? { source: s.trim(), date: d } : null);
  };
  const half = Boolean(source.trim()) !== Boolean(date);
  return (
    <fieldset className="border-line min-w-0 bg-surface rounded-lg border px-4 pb-4 pt-2">
      <legend className="px-1 text-sm font-medium">Source for {what}</legend>
      <Badge tone={value ? "blue" : "amber"}>{value ? "Verified" : "Unverified"}</Badge>
      <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_11rem]">
        <div>
          <label htmlFor={`${id}-s`} className="text-fg-mid text-[13px]">
            Where the figures come from
          </label>
          <input id={`${id}-s`} value={source} maxLength={500} autoComplete="off" onChange={(e) => change(e.target.value, date)} className={`${FIELD} mt-1`} />
        </div>
        <div>
          <label htmlFor={`${id}-d`} className="text-fg-mid text-[13px]">
            Date checked
          </label>
          <input id={`${id}-d`} type="date" value={date} onChange={(e) => change(source, e.target.value)} className={`${FIELD} mt-1`} />
        </div>
      </div>
      {half ? <p className="text-fee-alert mt-2 text-[13px]">Enter both a source and a date. Until then this is not saved.</p> : null}
    </fieldset>
  );
}

/** One row per estimate, one column per part: fixed, each size measure, % of value. */
export function LinearTable({
  caption,
  sizes,
  rows,
}: {
  caption: string;
  sizes: string[];
  rows: { label: string; value: Linear; percent: boolean; onChange: (v: Linear) => void }[];
}) {
  const withPercent = rows.some((r) => r.percent);
  const TH = "text-fg-mid px-2 pb-2 text-left align-bottom text-[13px] font-medium";
  return (
    <div className="relative overflow-x-auto pb-1">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${TH} pl-0`}>
              <span className="sr-only">Estimate</span>
            </th>
            <th scope="col" className={TH}>
              Fixed
            </th>
            {sizes.map((s, i) => (
              <th key={i} scope="col" className={TH}>
                Per: {s}
              </th>
            ))}
            {withPercent ? (
              <th scope="col" className={TH}>
                % of value
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="align-top">
              <th scope="row" className="whitespace-nowrap py-1 pr-2 text-left font-medium leading-9">
                {r.label}
              </th>
              <td className="px-2 py-1">
                <Num compact label={`${r.label}: fixed`} value={r.value.fixed} onChange={(fixed) => r.onChange({ ...r.value, fixed })} />
              </td>
              {sizes.map((s, i) => (
                <td key={i} className="px-2 py-1">
                  <Num
                    compact
                    label={`${r.label}: per ${s}`}
                    value={r.value.perSize[i] ?? 0}
                    onChange={(v) => r.onChange({ ...r.value, perSize: sizes.map((_, j) => (j === i ? v : (r.value.perSize[j] ?? 0))) })}
                  />
                </td>
              ))}
              {withPercent ? (
                <td className="px-2 py-1">
                  {r.percent ? <Num compact max={100} label={`${r.label}: % of value`} value={r.value.pctOfValue ?? 0} onChange={(pctOfValue) => r.onChange({ ...r.value, pctOfValue })} /> : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Problems({ items }: { items: Problem[] }) {
  if (!items.length) return null;
  return (
    <div className="border-fee-alert rounded-lg border px-4 py-3 text-sm">
      <p className="text-fee-alert font-medium">Fix before publishing</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {items.map((p, i) => (
          <li key={i}>{p.text}</li>
        ))}
      </ul>
    </div>
  );
}

/** The list on the left of a tab: pick one, or move it up and down. */
export function ItemList({ label, items, selected, onSelect, onMove }: { label: string; items: { id: string; name: string; active: boolean; problem: boolean }[]; selected: string; onSelect: (id: string) => void; onMove: (id: string, by: -1 | 1) => void }) {
  const at = items.findIndex((i) => i.id === selected);
  return (
    <nav aria-label={label} className="space-y-3">
      <ul className="space-y-1">
        {items.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              aria-current={i.id === selected || undefined}
              onClick={() => onSelect(i.id)}
              className={`focus-visible:ring-cta-blue flex min-h-11 w-full flex-wrap items-center gap-x-2 rounded-md border px-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 ${i.id === selected ? "border-cta-blue bg-surface font-semibold" : "hover:bg-surface-2 border-transparent"}`}
            >
              {i.name}
              {i.active ? null : <Badge>Inactive</Badge>}
              {i.problem ? <Badge tone="amber">Needs a fix</Badge> : null}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" className={QUIET} disabled={at <= 0} onClick={() => onMove(selected, -1)}>
          Move up
        </button>
        <button type="button" className={QUIET} disabled={at < 0 || at === items.length - 1} onClick={() => onMove(selected, 1)}>
          Move down
        </button>
      </div>
    </nav>
  );
}
