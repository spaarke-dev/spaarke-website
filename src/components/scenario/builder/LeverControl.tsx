"use client";

import { formatUnit } from "@/components/reports/format";
import type { Lever } from "@/lib/scenario/builder-journey";

/**
 * One value lever (design addendum v02): its name, the value as a large
 * editable figure and one line of business meaning. The starting case's value
 * sits top right with a reset icon (Ralph, 2026-12-16). A choice is a pair of
 * buttons. Entries stay within the lever's limits: no negative where a
 * negative means nothing. The control holds no state: the Builder writes the
 * lever's inputs through its mapping.
 */

/** A lever's entry limits: its own, else 0 (a shift in points has no floor) and, for a percent, 100. */
export function leverLimits(lever: Lever): { min?: number; max?: number } {
  return {
    min: lever.min ?? (lever.control === "points" ? undefined : 0),
    max: lever.max ?? (lever.control === "percent" ? 100 : undefined),
  };
}

/** An entry held to the lever's limits (NaN, an empty field, passes through for the validation to name). */
export function clampLever(lever: Lever, value: number): number {
  if (!Number.isFinite(value)) return value;
  const { min, max } = leverLimits(lever);
  return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value));
}

function DefaultReset({ lever, start, changed, onReset }: { lever: Lever; start: number; changed: boolean; onReset: () => void }) {
  if (!Number.isFinite(start)) return null;
  const text = leverText(lever, start);
  return (
    <div className="flex shrink-0 items-center gap-1" data-lever-default="">
      <span className="text-fg-mid text-[12px] whitespace-nowrap">Default {text}</span>
      <button
        type="button"
        onClick={onReset}
        disabled={!changed}
        aria-label={`Reset ${lever.label} to the default, ${text}`}
        title={changed ? `Reset to ${text}` : "At the default"}
        data-lever-reset=""
        className="grid size-8 place-items-center rounded-full text-[#2f4bc0] hover:bg-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none disabled:cursor-default disabled:text-[#9aa3b5] disabled:hover:bg-transparent"
      >
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7" />
          <path d="M3.5 3.5v3.5H7" />
        </svg>
      </button>
    </div>
  );
}

const UNIT: Record<Lever["control"], string> = { percent: "%", points: "points", currency: "K (thousands)", months: "months", count: "Firm-MSOs", choice: "", days: "days", years: "years" };

/** A lever value in words, for the starting case line and the review. */
export function leverText(lever: Lever, value: number): string {
  if (!Number.isFinite(value)) return "Not set";
  if (value === 0 && lever.zeroText) return lever.zeroText;
  switch (lever.control) {
    case "choice":
      // A value no preset gives (a scenario saved before the presets): shown as it is.
      return lever.choices?.find((c) => c.value === value)?.label ?? `Custom (${value > 0 ? "+" : ""}${value})`;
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
    case "days":
      return `${value} day${value === 1 ? "" : "s"}`;
    case "years":
      return `${value} year${value === 1 ? "" : "s"}`;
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
  const reset = <DefaultReset lever={lever} start={start} changed={changed} onReset={() => onChange(start)} />;

  if (lever.control === "choice") {
    return (
      <fieldset className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-lever={lever.id} aria-describedby={helpId}>
        <legend className="text-fg float-left flex w-full items-start justify-between gap-2 text-[14px] font-semibold">
          <span className="pt-1.5">{lever.label}</span>
          {reset}
        </legend>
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
      </fieldset>
    );
  }

  const limits = leverLimits(lever);
  const prefix = lever.control === "currency" ? "$" : lever.control === "points" ? "±" : null;
  return (
    <div className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-lever={lever.id}>
      <div className="flex items-start justify-between gap-2">
        <label htmlFor={inputId} className="text-fg block pt-1.5 text-[14px] font-semibold">
          {lever.label}
        </label>
        {reset}
      </div>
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
          step={lever.control === "currency" ? 50 : lever.control === "months" || lever.control === "count" || lever.control === "days" || lever.control === "years" ? 1 : 0.5}
          min={limits.min}
          max={limits.max}
          value={Number.isFinite(value) ? value : ""}
          aria-describedby={error ? `${errorId} ${helpId}` : helpId}
          aria-invalid={error ? true : undefined}
          onChange={(e) => onChange(e.target.value === "" ? NaN : clampLever(lever, Number(e.target.value)))}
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
    </div>
  );
}
