"use client";

import { formatUnit } from "@/components/reports/format";
import type { Lever } from "@/lib/scenario/builder-journey";

/**
 * One value lever (design addendum v02): its name, the value as a large
 * editable figure, one line of business meaning and the starting case's
 * value. A choice is a pair of buttons. The control holds no state: the
 * Builder writes the lever's inputs through its mapping.
 */

const UNIT: Record<Lever["control"], string> = { percent: "%", points: "points", currency: "K (thousands)", months: "months", count: "Firm-MSOs", choice: "" };

/** A lever value in words, for the starting case line and the review. */
export function leverText(lever: Lever, value: number): string {
  if (!Number.isFinite(value)) return "Not set";
  switch (lever.control) {
    case "choice":
      return lever.choices?.find((c) => c.value === value)?.label ?? String(value);
    case "currency":
      return formatUnit("usd", value);
    case "percent":
      return `${Number(value.toFixed(2))}%`;
    case "points":
      return value === 0 ? "No change" : `${value > 0 ? "+" : ""}${Number(value.toFixed(2))} points`;
    case "months":
      return `${value} month${value === 1 ? "" : "s"}`;
    case "count":
      return `${value} Firm-MSOs`;
  }
}

const field =
  "font-display w-full min-w-0 rounded-xl border border-[#c9d3ea] bg-white px-3 py-1.5 text-[24px] font-semibold text-[#1f3f99] tabular-nums focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none aria-[invalid=true]:border-[#b42318]";

export function LeverControl({
  lever,
  value,
  start,
  error,
  inputId,
  onChange,
}: {
  lever: Lever;
  value: number;
  /** The starting case's value. */
  start: number;
  error?: string | null;
  inputId: string;
  onChange: (value: number) => void;
}) {
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const changed = Number.isFinite(start) && !Object.is(value, start);
  const startLine = <p className="text-fg-mid mt-1 text-[12px]">Starting case: {leverText(lever, start)}</p>;

  if (lever.control === "choice") {
    return (
      <fieldset className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-lever={lever.id} aria-describedby={helpId}>
        <legend className="text-fg float-left w-full text-[14px] font-semibold">{lever.label}</legend>
        <div className="clear-both flex flex-wrap gap-2 pt-2">
          {lever.choices?.map((c) => {
            const on = value === c.value;
            return (
              <button
                key={c.value}
                type="button"
                id={on ? inputId : undefined}
                aria-pressed={on}
                onClick={() => onChange(c.value)}
                className={`min-h-11 rounded-full border px-4 text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none ${
                  on ? "border-[#3d63c4] bg-[#3d63c4] text-white" : "border-[#c9d3ea] bg-white text-[#1f3f99] hover:border-[#3d63c4]"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <p id={helpId} className="text-fg-mid mt-2 text-[13px] leading-snug">
          {lever.help}
        </p>
        {changed && startLine}
      </fieldset>
    );
  }

  const prefix = lever.control === "currency" ? "$" : lever.control === "points" ? "±" : null;
  return (
    <div className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-lever={lever.id}>
      <label htmlFor={inputId} className="text-fg block text-[14px] font-semibold">
        {lever.label}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        {prefix && (
          <span aria-hidden="true" className="text-fg-mid text-[18px]">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          step={lever.control === "currency" ? 50 : lever.control === "months" || lever.control === "count" ? 1 : 0.5}
          value={Number.isFinite(value) ? value : ""}
          aria-describedby={error ? `${errorId} ${helpId}` : helpId}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
          className={`${field} max-w-[11rem]`}
        />
        <span className="text-fg-mid text-[14px]">{UNIT[lever.control]}</span>
      </div>
      {lever.control === "currency" && Number.isFinite(value) && <p className="text-fg-mid mt-1 text-[13px] tabular-nums">{formatUnit("usd", value)}</p>}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-[13px] text-[#b42318]">
          {error}
        </p>
      )}
      <p id={helpId} className="text-fg-mid mt-1.5 text-[13px] leading-snug">
        {lever.help}
      </p>
      {changed && startLine}
    </div>
  );
}
