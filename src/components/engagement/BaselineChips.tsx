"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { LAB_ACTION, LAB_ACTION_OFF } from "@/components/scenario/investor/InvestorLab";

/** A value on its button: before any bracketed detail ("Pitch deck (all Medium)" reads "Pitch deck"). */
const short = (v: string) => v.split(" (")[0];

/**
 * The lab's baseline as two chips at the start of the action row, before
 * Wizard (Ralph's UAT, 2026-12-13): Segment (a firm mix with its Year 5
 * revenue target and Firm-MSO count, from the set) and Method (bottom-up to
 * the segment's Firm-MSOs, or top-down to its revenue target). Each chip
 * names its current value and opens a short list of the choices, each with
 * the Year 5 revenue and EBITDA it gives. The business scenario is under
 * Presets. Presentational: InvestorLabWorkspace builds the chips.
 *
 * Method is not an axis: it is the launch inputs (`launches1`..`launches5`,
 * `launchDriver`, `revenueTarget5`), so it saves, shares and prints with the
 * scenario like any other input.
 */

/** The Year 5 figures a choice would give, already formatted; null when that choice does not calculate. */
export type ChoiceFigures = { revenue: string; ebitda: string } | null;

export type MethodDriver = 0 | 1 | 2;

export const METHODS: readonly { driver: MethodDriver; label: string; short: string }[] = [
  { driver: 0, label: "Bottom-up: launch plan", short: "Bottom-up" },
  { driver: 1, label: "Bottom-up: sales funnel", short: "Bottom-up (funnel)" },
  { driver: 2, label: "Top-down: revenue target", short: "Top-down" },
];

export function methodLabel(driver: number): string {
  return METHODS.find((m) => m.driver === driver)?.short ?? "Bottom-up";
}

const FOCUS = "focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none";
// The same size as the row's other actions (Ralph's UAT, 2026-12-13): the value alone; the name is the list's heading.
const chip = `${LAB_ACTION.replace("px-3", "px-2").replace("gap-1.5", "gap-1")} ${LAB_ACTION_OFF}`;
const panel =
  "border-line absolute left-0 z-30 mt-2 w-[min(24rem,calc(100vw-2rem))] max-h-[min(80vh,36rem)] overflow-y-auto rounded-2xl border bg-white p-3 shadow-[0_12px_40px_rgba(0,0,0,0.14)]";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={`mt-0.5 h-4 w-4 shrink-0 ${on ? "text-[#2f4bc0]" : "invisible"}`} fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Figures({ f }: { f: ChoiceFigures }) {
  return (
    <span className="text-fg-mid block text-[12px] tabular-nums">
      {f ? (
        <>
          Year 5 revenue {f.revenue} · EBITDA {f.ebitda}
        </>
      ) : (
        "Does not calculate with these assumptions"
      )}
    </span>
  );
}

/** One chip and its list; closes on a click outside or Escape, focus back on the chip. */
function Chip({ name, value, locked, children }: { name: string; value: string; locked: boolean; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  // Closed by a choice or Escape: focus goes back to the chip (not after a click elsewhere).
  const [refocus, setRefocus] = useState(false);
  const wrap = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const id = useId();
  const close = useCallback(() => {
    setOpen(false);
    setRefocus(true);
  }, []);
  useEffect(() => {
    if (!open && refocus) button.current?.focus();
  }, [open, refocus]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, close]);
  return (
    <div ref={wrap} className="relative max-w-full">
      <button
        ref={button}
        type="button"
        disabled={locked}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => {
          setRefocus(false);
          setOpen((o) => !o);
        }}
        aria-label={`${name}: ${value}`}
        title={`${name}: ${value}`}
        className={`${chip} ${open ? "border-black" : ""}`}
      >
        <span className="truncate">{short(value)}</span>
        <Chevron open={open} />
      </button>
      {open && (
        <div id={`${id}-list`} role="dialog" aria-label={name} className={panel}>
          <h3 className="text-fg-mid px-2 pb-1 text-[12px] font-semibold tracking-[0.06em] uppercase">{name}</h3>
          {children(close)}
        </div>
      )}
    </div>
  );
}

function Option({ on, label, figures, onPick }: { on: boolean; label: string; figures: ChoiceFigures; onPick: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-current={on ? "true" : undefined}
        onClick={onPick}
        className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-[#f1f1ee] ${FOCUS}`}
      >
        <Check on={on} />
        <span className="min-w-0">
          <span className={`block text-[14px] ${on ? "font-medium" : ""}`}>{label}</span>
          <Figures f={figures} />
        </span>
      </button>
    </li>
  );
}

/** Top-down: the Year 5 revenue target, typed in $M (the input is $K like every money input). Mounts with the list. */
function TargetForm({ on, start, figures, onUse }: { on: boolean; start: number; figures: (k: number) => ChoiceFigures; onUse: (k: number) => void }) {
  const fieldId = useId();
  const [draft, setDraft] = useState(() => (start > 0 ? String(Math.round(start / 100) / 10) : ""));
  const k = Math.round(Number(draft) * 1000);
  const ok = draft.trim() !== "" && Number.isFinite(k) && k > 0;
  return (
    <form
      className={`mt-1 rounded-lg px-2 py-1.5 ${on ? "bg-[#f6f6f4]" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onUse(k);
      }}
    >
      <span className="flex items-start gap-2">
        <Check on={on} />
        <span className="min-w-0 flex-1">
          <span className={`block text-[14px] ${on ? "font-medium" : ""}`}>Top-down: revenue target</span>
          {ok && <Figures f={figures(k)} />}
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <label htmlFor={fieldId} className="text-[13px]">
              Year 5 revenue target ($M)
            </label>
            <input
              id={fieldId}
              inputMode="decimal"
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ""))}
              className={`border-line-strong min-h-9 w-24 rounded-lg border px-2 text-[14px] tabular-nums ${FOCUS}`}
            />
            <button
              type="submit"
              disabled={!ok}
              className={`min-h-9 rounded-full bg-[#4060DC] px-3 text-[13px] font-medium text-white hover:bg-[#3550c4] disabled:opacity-50 ${FOCUS}`}
            >
              {on ? "Update" : "Use"}
            </button>
          </span>
        </span>
      </span>
    </form>
  );
}

/** One choice in a chip's list: its label, the Year 5 figures it gives (worked out when the list opens) and what picking it does. */
export type ChipOption = { key: string; label: string; on: boolean; figures: () => ChoiceFigures; pick: () => void };
/** A chip: its name, current value and choices; Method without a segment also offers a typed revenue target. */
export type ChipSpec = {
  name: string;
  value: string;
  options: ChipOption[];
  target?: { on: boolean; start: number; figures: (k: number) => ChoiceFigures; use: (k: number) => void };
};

export function BaselineChips({ chips, locked }: { chips: ChipSpec[]; /** A change from the assistant is under review: the chips wait. */ locked: boolean }) {
  return (
    <div role="group" aria-label="Baseline" className="contents">
      {chips.map((c) => (
        <Chip key={c.name} name={c.name} value={c.value} locked={locked}>
          {(close) => (
            <>
              <ul>
                {c.options.map((o) => (
                  <Option
                    key={o.key}
                    on={o.on}
                    label={o.label}
                    figures={o.figures()}
                    onPick={() => {
                      close();
                      if (!o.on) o.pick();
                    }}
                  />
                ))}
              </ul>
              {c.target && (
                <TargetForm
                  on={c.target.on}
                  start={c.target.start}
                  figures={c.target.figures}
                  onUse={(k) => {
                    close();
                    c.target!.use(k);
                  }}
                />
              )}
            </>
          )}
        </Chip>
      ))}
      <span aria-hidden="true" className="bg-line-strong mx-1 hidden h-6 w-px sm:block" />
    </div>
  );
}