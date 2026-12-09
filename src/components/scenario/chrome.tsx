"use client";

import { useId, useState, type ReactNode } from "react";
import { FieldControl, type FieldSpec } from "./parts";

/**
 * Pieces both labs share: the status banner, the disclosure, the error alert,
 * the view navigation and the assumptions panel. Nothing here imports an
 * engine, so the member lab's bundle stays free of investor code.
 */

export type LabStatus = "unreconciled" | "reconciled";

export const pill =
  "min-h-10 rounded-full border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const pillOff = "border-line-strong text-fg bg-white hover:border-black";
export const pillOn = "border-[#0a0a0a] bg-[#0a0a0a] text-white";
export const pillAccent = "border-[#3d63c4] bg-[#3d63c4] text-white";

/** Shown while the approved assumption set has not been reconciled with the financial plan. */
export function StatusBanner({ status }: { status: LabStatus }) {
  if (status !== "unreconciled") return null;
  return (
    <p role="note" className="rounded-xl border border-[#e8c98f] bg-[#fdf6e7] px-4 py-3 text-[14px] leading-relaxed text-[#6b4a12]">
      <strong className="font-semibold">Not yet reconciled.</strong> These starting assumptions are illustrative and have not
      yet been reconciled with the approved plan. Treat every figure as a working draft.
    </p>
  );
}

export function Disclosure({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="border-line rounded-xl border bg-[#f6f6f4] px-4 py-3 text-[14px] leading-relaxed text-fg">
      {children}
    </p>
  );
}

export function ErrorAlert({ message, hint, children }: { message: string; hint: string; children?: ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl border border-[#e5aaaa] bg-[#fff0ef] px-4 py-3 text-[15px] text-[#8b2525]">
      <p>
        {message}. {hint}
      </p>
      {children}
    </div>
  );
}

/** Replaces field keys in an engine message with the labels a reader sees. */
export function humanize(message: string, fields: { key: string; label: string }[]): string {
  let out = message;
  for (const fl of fields) out = out.replace(new RegExp(`\\b${fl.key}\\b`, "g"), fl.label);
  return out;
}

export type NavItem = { id: string; title: string };

export function ViewNav({ items, active, onSelect }: { items: NavItem[]; active: string; onSelect: (id: string) => void }) {
  return (
    <nav aria-label="Model views" className="border-line mt-5 flex flex-wrap gap-2 border-y py-4">
      {items.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-pressed={active === v.id}
          onClick={() => onSelect(v.id)}
          className={`${pill} ${active === v.id ? pillOn : pillOff}`}
        >
          {v.title}
        </button>
      ))}
    </nav>
  );
}

export function ViewIntro({ title, description }: { title: string; description: string }) {
  return (
    <div className="mt-6 max-w-3xl">
      <h3 className="font-display text-fg text-[clamp(22px,2.2vw,28px)] font-medium tracking-[-0.01em]">{title}</h3>
      <p className="text-fg-mid mt-1 text-[16px] leading-relaxed">{description}</p>
    </div>
  );
}

export type PanelField = FieldSpec & { key: string };

/**
 * The sticky assumptions panel: one control per field, a reset for these
 * fields, and a note. Below desktop width the list folds away, so the results
 * are not a long scroll down.
 */
export function AssumptionsPanel({
  title,
  fields,
  value,
  integer,
  readOnly,
  onChange,
  onReset,
  resetLabel,
  note,
  header,
}: {
  title: string;
  fields: PanelField[];
  value: (key: string) => number;
  integer: (key: string) => boolean;
  readOnly: boolean;
  onChange: (key: string, n: number) => void;
  onReset: () => void;
  resetLabel: string;
  note: string;
  /** Above the fields, e.g. a service picker. */
  header?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <aside
      aria-label={title}
      className="border-line rounded-2xl border bg-white p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-mono-display text-xs uppercase tracking-[0.08em] text-[#3d63c4]">{title}</h4>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((s) => !s)}
          className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px] lg:hidden`}
        >
          {open ? "Hide" : `Show ${fields.length}`}
        </button>
      </div>
      <div id={id} className={`${open ? "" : "hidden"} lg:block`}>
        {header}
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          {fields.map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              integer={integer(field.key)}
              disabled={readOnly}
              value={value(field.key)}
              onChange={(n) => onChange(field.key, n)}
            />
          ))}
        </div>
        {!readOnly && (
          <button type="button" onClick={onReset} className={`${pill} ${pillOff} mt-6`}>
            {resetLabel}
          </button>
        )}
        <p className="text-fg-low mt-3 text-[12px] leading-relaxed">{note}</p>
      </div>
    </aside>
  );
}
