"use client";

import { useState, type ReactNode } from "react";
import type { BuilderScope, CatalogEntry } from "@/lib/scenario/catalog";
import type { FieldSpec } from "../parts";
import { allInvestorFieldsV5 } from "../investor/views-v5";

/**
 * The Scenario Builder's input controls (BP-03 task 111), one per catalog
 * `builder.control`: a bounded slider with exact entry for a percentage, a
 * formatted currency entry, descriptive radio cards for a choice (never a
 * numeric code), an annual table for a schedule, and a number with its unit
 * for counts and months. Each shows its scope, its question as help, the
 * preset value with a reset once changed, and the engine's error inline.
 *
 * Values are stored as the engine holds them (currency in $K where the field
 * is in $K): the controls only format them. Nothing is clamped or rounded
 * for the investor; the engine says what it cannot calculate.
 */

export const SCOPE_LABELS: Record<BuilderScope, string> = {
  profile: "This firm profile",
  portfolio: "Member portfolio",
  enterprise: "Spaarke enterprise",
};

/** Slider bounds and units, from the lab's fields (ranges only, never set figures). */
export const FIELD_SPECS = new Map<string, FieldSpec>(allInvestorFieldsV5.map((f) => [f.key as string, f]));

const PERCENT_FALLBACK: FieldSpec = { label: "", min: 0, max: 100, step: 1, unit: "%" };

/** The currency unit an input is entered in: thousands of dollars or dollars. */
export function currencyUnit(entry: CatalogEntry): "$K" | "$" {
  const spec = FIELD_SPECS.get(entry.id);
  if (spec?.unit === "$") return "$";
  if (spec?.unit === "$K") return "$K";
  return /USD K/.test(entry.unit) ? "$K" : "$";
}

const grouped = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** A value with its unit, as the Builder shows it: "$1,200K", "8%", "6 months", "Not set". */
export function formatEntry(entry: CatalogEntry, n: number | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n)) return "Not set";
  const c = entry.builder.control;
  if (c === "choice") return entry.builder.choices?.find((x) => x.value === n)?.label ?? grouped(n);
  if (c === "currency") return currencyUnit(entry) === "$K" ? `$${grouped(n)}K` : `$${grouped(n)}`;
  if (c === "percent") return `${grouped(n)}%`;
  const unit = unitOf(entry);
  return unit ? `${grouped(n)} ${unit}` : grouped(n);
}

/** The unit word shown beside a count, months or number input. */
export function unitOf(entry: CatalogEntry): string {
  const spec = FIELD_SPECS.get(entry.id);
  if (spec?.unit === "min") return "minutes";
  if (entry.unit === "code" || entry.unit === "%") return "";
  return entry.unit;
}

/** Typed text as a number: grouping commas, "$" and a trailing "K" are ignored. Empty or unreadable text is NaN. */
export function parseEntry(text: string): number {
  const t = text.replace(/[,\s$]/g, "").replace(/k$/i, "");
  if (t === "" || t === "-" || t === ".") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

const box =
  "border-line-strong min-h-11 rounded-xl border bg-white px-3 text-[15px] tabular-nums focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none aria-[invalid=true]:border-[#b42318]";

/** A number box that shows the formatted value and keeps the text as typed while it has focus. */
function NumberEntry({
  id,
  value,
  format,
  describedBy,
  invalid,
  label,
  prefix,
  suffix,
  onChange,
  width = "w-36",
}: {
  id: string;
  value: number;
  format: (n: number) => string;
  describedBy?: string;
  invalid: boolean;
  label?: string;
  prefix?: string;
  suffix?: string;
  onChange: (n: number) => void;
  width?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (Number.isFinite(value) ? format(value) : "");
  return (
    <span className="inline-flex items-center gap-1.5">
      {prefix && (
        <span aria-hidden="true" className="text-fg-mid text-[15px]">
          {prefix}
        </span>
      )}
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        value={shown}
        onFocus={() => setText(Number.isFinite(value) ? String(value) : "")}
        onChange={(e) => {
          setText(e.currentTarget.value);
          onChange(parseEntry(e.currentTarget.value));
        }}
        onBlur={() => setText(null)}
        className={`${box} ${width}`}
      />
      {suffix && <span className="text-fg-mid text-[14px]">{suffix}</span>}
    </span>
  );
}

export type ControlProps = {
  entry: CatalogEntry;
  value: number;
  /** The selections' value (the preset), shown and restored by Reset. */
  preset: number;
  /** The engine's message when it rejects this input. */
  error?: string | null;
  /** The id of the control's first focusable element, for "Review" links. */
  inputId: string;
  onChange: (n: number) => void;
  onReset: () => void;
};

/** The parts every control shares: name, scope badge, help, preset and reset, error. */
function Frame({
  entry,
  labelFor,
  helpId,
  errorId,
  error,
  value,
  preset,
  onReset,
  legend,
  children,
}: {
  entry: CatalogEntry;
  labelFor?: string;
  helpId: string;
  errorId: string;
  error?: string | null;
  value: number;
  preset: number;
  onReset: () => void;
  legend?: boolean;
  children: ReactNode;
}) {
  const changed = !Object.is(value, preset) && !(Number.isNaN(value) && Number.isNaN(preset));
  const head = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-fg text-[15px] font-medium leading-snug">{entry.name}</span>
      <span className="text-fg-mid rounded-full border border-[#d6e0f7] bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium tracking-[0.02em]">{SCOPE_LABELS[entry.builder.scope]}</span>
    </span>
  );
  const help = (
    <span id={helpId} className="text-fg-mid mt-1 block text-[13px] leading-snug">
      {entry.builder.question ? `${entry.builder.question} ` : ""}
      {entry.definition}
    </span>
  );
  const tail = (
    <>
      <p className="text-fg-mid mt-1.5 flex flex-wrap items-center gap-x-2 text-[13px]">
        <span>Preset: {formatEntry(entry, preset)}</span>
        {changed && (
          <button
            type="button"
            onClick={onReset}
            aria-label={`Reset ${entry.name} to the preset`}
            className="min-h-11 rounded px-1 underline underline-offset-2 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none sm:min-h-0"
          >
            Reset
          </button>
        )}
      </p>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-[13px] text-[#b42318]">
          {error}
        </p>
      )}
    </>
  );
  if (legend)
    return (
      <fieldset data-builder-key={entry.id} aria-describedby={helpId} className="min-w-0">
        <legend className="p-0">{head}</legend>
        {help}
        <div className="mt-2">{children}</div>
        {tail}
      </fieldset>
    );
  return (
    <div data-builder-key={entry.id} className="min-w-0">
      <label htmlFor={labelFor} className="block">
        {head}
      </label>
      {help}
      <div className="mt-2">{children}</div>
      {tail}
    </div>
  );
}

/** One input, by its catalog control. Schedules are rendered together by `ScheduleControl`. */
export function BuilderControl(p: ControlProps) {
  const { entry, value, error, inputId, onChange } = p;
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const describedBy = error ? `${helpId} ${errorId}` : helpId;
  const invalid = Boolean(error);
  const frame = { entry, helpId, errorId, error, value, preset: p.preset, onReset: p.onReset };

  switch (entry.builder.control) {
    case "choice": {
      const choices = entry.builder.choices ?? [];
      return (
        <Frame {...frame} legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {choices.map((c, i) => {
              const checked = value === c.value;
              return (
                <label
                  key={c.value}
                  className={`flex min-h-11 cursor-pointer flex-col rounded-2xl border p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#5078DC] ${
                    checked ? "border-[#3d63c4] bg-[#3d63c4]/5" : "border-line-strong bg-white hover:border-black"
                  }`}
                >
                  <input
                    id={checked || (i === 0 && !choices.some((x) => x.value === value)) ? inputId : undefined}
                    type="radio"
                    name={`${inputId}-choice`}
                    className="sr-only"
                    checked={checked}
                    aria-describedby={describedBy}
                    onChange={() => onChange(c.value)}
                  />
                  <span className="text-[15px] font-semibold">{c.label}</span>
                  <span className="text-fg-mid mt-1 text-[13px] leading-snug">{c.description}</span>
                </label>
              );
            })}
          </div>
        </Frame>
      );
    }
    case "percent": {
      const spec = FIELD_SPECS.get(entry.id) ?? PERCENT_FALLBACK;
      const sliderValue = Number.isFinite(value) ? Math.min(spec.max, Math.max(spec.min, value)) : spec.min;
      return (
        <Frame {...frame} labelFor={inputId}>
          <NumberEntry id={inputId} value={value} format={grouped} describedBy={describedBy} invalid={invalid} suffix="%" width="w-28" onChange={onChange} />
          <input
            type="range"
            aria-label={`${entry.name}, slider`}
            aria-describedby={helpId}
            aria-valuetext={formatEntry(entry, value)}
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={sliderValue}
            onChange={(e) => onChange(Number(e.currentTarget.value))}
            className="mt-2 block min-h-11 w-full cursor-pointer accent-[#5078DC] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
          />
          <span aria-hidden="true" className="text-fg-low flex justify-between text-[12px] tabular-nums">
            <span>{spec.min}%</span>
            <span>{spec.max}%</span>
          </span>
        </Frame>
      );
    }
    case "currency": {
      const k = currencyUnit(entry) === "$K";
      return (
        <Frame {...frame} labelFor={inputId}>
          <NumberEntry id={inputId} value={value} format={grouped} describedBy={describedBy} invalid={invalid} prefix="$" suffix={k ? "K (thousands)" : undefined} onChange={onChange} />
        </Frame>
      );
    }
    default: {
      const unit = unitOf(entry);
      return (
        <Frame {...frame} labelFor={inputId}>
          <NumberEntry id={inputId} value={value} format={grouped} describedBy={describedBy} invalid={invalid} suffix={unit || undefined} width="w-28" onChange={onChange} />
        </Frame>
      );
    }
  }
}

/** An annual schedule (e.g. launches by year): one editable row, a column per year. */
export function ScheduleControl({
  entries,
  values,
  presets,
  errors,
  inputId,
  onChange,
  onReset,
}: {
  entries: CatalogEntry[];
  values: Record<string, number>;
  presets: Record<string, number>;
  errors: Record<string, string | undefined>;
  inputId: (key: string) => string;
  onChange: (key: string, n: number) => void;
  onReset: (keys: string[]) => void;
}) {
  const first = entries[0];
  const captionId = `${inputId(first.id)}-caption`;
  const changed = entries.some((e) => values[e.id] !== presets[e.id]);
  const error = entries.map((e) => errors[e.id]).find(Boolean);
  const name = first.builder.group ?? first.name;
  return (
    <div data-builder-key={first.id} className="min-w-0 sm:col-span-2">
      <table aria-describedby={captionId} className="w-full text-left text-[14px]">
        <caption className="text-left">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-fg text-[15px] font-medium">{name}</span>
            <span className="text-fg-mid rounded-full border border-[#d6e0f7] bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium">{SCOPE_LABELS[first.builder.scope]}</span>
          </span>
          <span id={captionId} className="text-fg-mid mt-1 block text-[13px] font-normal leading-snug">
            {first.builder.question ?? first.definition}
          </span>
        </caption>
        <thead>
          <tr>
            {entries.map((e, i) => (
              <th key={e.id} scope="col" className="text-fg-mid pt-2 pr-2 text-[13px] font-medium">
                Year {i + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {entries.map((e, i) => (
              <td key={e.id} className="pr-2 align-top" data-builder-key={e.id}>
                <NumberEntry
                  id={inputId(e.id)}
                  label={`${name}, Year ${i + 1}`}
                  value={values[e.id]}
                  format={grouped}
                  invalid={Boolean(errors[e.id])}
                  width="w-full min-w-[3.5rem]"
                  onChange={(n) => onChange(e.id, n)}
                />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="text-fg-mid mt-1.5 flex flex-wrap items-center gap-x-2 text-[13px]">
        <span>Preset: {entries.map((e) => formatEntry(e, presets[e.id])).join(" · ")}</span>
        {changed && (
          <button
            type="button"
            onClick={() => onReset(entries.map((e) => e.id))}
            aria-label={`Reset ${name} to the preset`}
            className="min-h-11 rounded px-1 underline underline-offset-2 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none sm:min-h-0"
          >
            Reset
          </button>
        )}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-[13px] text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
