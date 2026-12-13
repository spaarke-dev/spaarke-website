"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AxisChoice, Selection } from "@/components/scenario/investor/shell-state";
import type { OptionAxis } from "@/lib/scenario/catalog";

/**
 * The lab's three baseline settings as chips at the start of the action row,
 * before Wizard (Ralph's UAT, 2026-12-13): firm mix, business scenario and
 * method (bottom-up from the launch plan or the funnel, or top-down from a
 * Year 5 revenue target). Each chip names its current value and opens a
 * short list of the choices, each with the Year 5 revenue and EBITDA it
 * gives, so options can be compared before one is picked. A choice applies
 * at once; an axis change over the investor's own values still asks first
 * (the host's keep or replace question).
 *
 * Firm mix and business scenario are the set's axes. Method is not an axis:
 * it is the `launchDriver` and `revenueTarget5` inputs, so it saves, shares
 * and prints with the scenario like any other input.
 */

/** The Year 5 figures a choice would give, already formatted; null when that choice does not calculate. */
export type ChoiceFigures = { revenue: string; ebitda: string } | null;

export type MethodDriver = 0 | 1 | 2;

export const METHODS: readonly { driver: MethodDriver; label: string; short: string }[] = [
  { driver: 0, label: "Bottom-up: launch plan", short: "Bottom-up (plan)" },
  { driver: 1, label: "Bottom-up: sales funnel", short: "Bottom-up (funnel)" },
  { driver: 2, label: "Top-down: revenue target", short: "Top-down" },
];

export function methodLabel(driver: number): string {
  return METHODS.find((m) => m.driver === driver)?.short ?? "Bottom-up (plan)";
}

const FOCUS = "focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none";
const chip = `inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 text-[13px] hover:border-black disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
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
        className={`${chip} ${open ? "border-black" : ""}`}
      >
        <span className="text-fg-mid shrink-0">{name}:</span>
        <span className="truncate font-medium">{value}</span>
        <Chevron open={open} />
      </button>
      {open && (
        <div id={`${id}-list`} role="dialog" aria-label={name} className={panel}>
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

export function BaselineChips({
  choices,
  selection,
  locked,
  onAxis,
  driver,
  target,
  suggestedTarget,
  onMethod,
  axisFigures,
  methodFigures,
}: {
  /** The set's axes this viewer may choose (firm mix, business scenario). */
  choices: AxisChoice[];
  selection: Selection;
  /** A change from the assistant is under review: the chips wait. */
  locked: boolean;
  onAxis: (axis: OptionAxis, id: string) => void;
  /** The current launch driver (0 plan, 1 funnel, 2 revenue target). */
  driver: number;
  /** The current Year 5 revenue target, $K (0: not set). */
  target: number;
  /** The target the field offers when none is set: the scenario's own Year 5 revenue, $K. */
  suggestedTarget: number;
  onMethod: (driver: MethodDriver, target: number) => void;
  axisFigures: (axis: OptionAxis, id: string) => ChoiceFigures;
  methodFigures: (driver: MethodDriver, target: number) => ChoiceFigures;
}) {
  return (
    <div role="group" aria-label="Baseline" className="contents">
      {choices.map((c) => {
        const current = c.options.find((o) => o.id === selection[c.axis]);
        return (
          <Chip key={c.axis} name={c.label} value={current?.label ?? "Not selected"} locked={locked}>
            {(close) => (
              <ul>
                {c.options.map((o) => (
                  <Option
                    key={o.id}
                    on={o.id === selection[c.axis]}
                    label={o.label}
                    figures={axisFigures(c.axis, o.id)}
                    onPick={() => {
                      close();
                      if (o.id !== selection[c.axis]) onAxis(c.axis, o.id);
                    }}
                  />
                ))}
              </ul>
            )}
          </Chip>
        );
      })}
      <Chip name="Method" value={methodLabel(driver)} locked={locked}>
        {(close) => (
          <>
            <ul>
              {METHODS.filter((m) => m.driver !== 2).map((m) => (
                <Option
                  key={m.driver}
                  on={driver === m.driver}
                  label={m.label}
                  figures={methodFigures(m.driver, target)}
                  onPick={() => {
                    close();
                    if (driver !== m.driver) onMethod(m.driver, target);
                  }}
                />
              ))}
            </ul>
            <TargetForm
              on={driver === 2}
              start={target > 0 ? target : suggestedTarget}
              figures={(k) => methodFigures(2, k)}
              onUse={(k) => {
                close();
                onMethod(2, k);
              }}
            />
          </>
        )}
      </Chip>
      <span aria-hidden="true" className="bg-line-strong mx-1 hidden h-6 w-px sm:block" />
    </div>
  );
}
