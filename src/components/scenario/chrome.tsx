"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { FieldControl, type FieldSpec } from "./parts";

/**
 * Pieces both labs share: the (i) notes, the disclosure, the error alert, the
 * model menu, the assumptions panel and the report frame. Nothing here imports
 * an engine, so the member lab's bundle stays free of investor code.
 */

export type LabStatus = "unreconciled" | "reconciled";

export const pill =
  "min-h-10 rounded-full border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const pillOff = "border-line-strong text-fg bg-white hover:border-black";
export const pillOn = "border-[#0a0a0a] bg-[#0a0a0a] text-white";
export const pillAccent = "border-[#3d63c4] bg-[#3d63c4] text-white";

export const RECONCILE_NOTE =
  "These starting assumptions are illustrative and have not yet been reconciled with the approved plan. Treat every figure as a working draft.";

const INFO_ICON = (
  <svg aria-hidden="true" viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="10" cy="10" r="8" />
    <path d="M10 9v5" strokeLinecap="round" />
    <circle cx="10" cy="6.25" r="0.6" fill="currentColor" />
  </svg>
);

/**
 * An (i) button that opens a short note beside it. A real button with a
 * popover, so keyboard and screen reader users reach the note too; Escape or a
 * click elsewhere closes it.
 */
export function InfoTip({
  label,
  title,
  children,
  align = "left",
  tone = "plain",
}: {
  /** The button's accessible name, e.g. "About these figures". */
  label: string;
  title?: string;
  children: ReactNode;
  align?: "left" | "right";
  tone?: "plain" | "warn";
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  const color = tone === "warn" ? "text-[#a0671a] hover:bg-[#fdf6e7]" : "text-fg-mid hover:bg-black/5 hover:text-black";
  return (
    <span ref={box} className="relative inline-flex align-middle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        title={label}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none ${color}`}
      >
        {INFO_ICON}
      </button>
      <span
        id={id}
        role="note"
        hidden={!open}
        className={`absolute top-full z-30 mt-2 w-[min(22rem,calc(100vw-3rem))] rounded-xl border p-4 text-left text-[14px] leading-relaxed font-normal tracking-normal normal-case shadow-lg ${
          align === "right" ? "right-0" : "left-0"
        } ${tone === "warn" ? "border-[#e8c98f] bg-[#fdf6e7] text-[#6b4a12]" : "border-line text-fg bg-white"}`}
      >
        {title && <strong className="block font-semibold">{title}</strong>}
        {children}
      </span>
    </span>
  );
}

/** The (i) beside a view's title while the approved set is not reconciled with the financial plan. */
export function StatusInfo({ status }: { status: LabStatus }) {
  if (status !== "unreconciled") return null;
  return (
    <InfoTip label="Not yet reconciled: about these figures" title="Not yet reconciled." tone="warn">
      {" "}
      {RECONCILE_NOTE}
    </InfoTip>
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

/** The model menu: one dropdown in place of a row of view buttons. A native select, so it works by keyboard and on phones. */
export function ViewMenu({ items, active, onSelect, label = "Model" }: { items: NavItem[]; active: string; onSelect: (id: string) => void; label?: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <label htmlFor={id} className="text-fg-mid text-[13px] font-medium">
        {label}
      </label>
      <span className="relative inline-flex min-w-0">
        <select
          id={id}
          value={active}
          onChange={(e) => onSelect(e.target.value)}
          className={`${pill} border-[#0a0a0a] bg-[#0a0a0a] text-white max-w-[min(20rem,70vw)] cursor-pointer appearance-none truncate pr-10 hover:bg-[#222]`}
        >
          {items.map((v) => (
            <option key={v.id} value={v.id} className="bg-white text-black">
              {v.title}
            </option>
          ))}
        </select>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-white" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  );
}

export function ViewIntro({ title, description, info, tools }: { title: string; description: string; info?: ReactNode; tools?: ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <div className="min-w-0 max-w-3xl">
        {/* The (i) sits beside the heading, not in it, so the heading reads as the title alone. */}
        <div className="flex items-center gap-1.5">
          <h3 className="font-display text-fg text-[clamp(22px,2.2vw,28px)] font-medium tracking-[-0.01em]">{title}</h3>
          {info}
        </div>
        <p className="text-fg-mid mt-1 text-[16px] leading-relaxed">{description}</p>
      </div>
      {tools}
    </div>
  );
}

export type PanelField = FieldSpec & { key: string };

const PANEL_STORE = "lab-assumptions";
const PANEL_EVENT = "lab:assumptions";

/** Whether the visitor folded the assumptions, kept on this device: "open", "closed" or null for the default (open on a wide screen). */
function readPanel(): "open" | "closed" | null {
  try {
    const v = window.localStorage.getItem(PANEL_STORE);
    return v === "open" || v === "closed" ? v : null;
  } catch {
    return null;
  }
}

function subscribePanel(onChange: () => void) {
  window.addEventListener(PANEL_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PANEL_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const WIDE = "(min-width: 1024px)";
function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** The assumptions panel's folded state, shared by the panel and the lab's grid. */
export function usePanelState(): ["open" | "closed" | null, (v: "open" | "closed") => void] {
  const state = useSyncExternalStore(subscribePanel, readPanel, () => null);
  const set = (v: "open" | "closed") => {
    try {
      window.localStorage.setItem(PANEL_STORE, v);
    } catch {
      // Storage blocked: the event still updates this visit.
    }
    window.dispatchEvent(new Event(PANEL_EVENT));
  };
  return [state, set];
}

/** The lab's grid: the assumptions beside the report on a wide screen, or the report alone when they are folded. */
export function labGrid(state: "open" | "closed" | null): string {
  return state === "closed" ? "mt-6 grid items-start gap-4" : "mt-6 grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]";
}

const smallPill =
  "min-h-8 rounded-full border border-line-strong bg-white px-3 text-[13px] font-medium text-fg hover:border-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2";

/**
 * The assumptions panel: a header with the title, an (i) note, Reset and a
 * fold control, then one control per field. It grows with its fields (no
 * inner scroll bar). Folded, it is a single bar and the report takes the full
 * width; the choice is kept on this device. On a phone it starts folded.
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
  info,
  header,
}: {
  title: string;
  fields: PanelField[];
  value: (key: string) => number;
  integer: (key: string) => boolean;
  readOnly: boolean;
  onChange: (key: string, n: number) => void;
  onReset: () => void;
  /** The Reset button's accessible name, e.g. "Reset these assumptions". */
  resetLabel: string;
  /** In the (i) at the right of the header. */
  info: ReactNode;
  /** Above the fields, e.g. a service picker. */
  header?: ReactNode;
}) {
  const [state, setState] = usePanelState();
  const id = useId();
  // Default: open on a wide screen, folded on a phone (CSS decides, so the first paint is right).
  const body = state === "open" ? "block" : state === "closed" ? "hidden" : "hidden lg:block";
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);
  const isOpen = state ? state === "open" : wide;
  const fold = (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={id}
      onClick={() => setState(isOpen ? "closed" : "open")}
      className="text-fg-mid inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
      title={isOpen ? "Fold the assumptions" : `Show the ${fields.length} assumptions`}
    >
      <span className="sr-only">{isOpen ? "Fold the assumptions" : `Show the ${fields.length} assumptions`}</span>
      <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-4 w-4 transition-transform ${state === "closed" ? "" : state === "open" ? "rotate-180" : "lg:rotate-180"}`} fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
  return (
    <aside aria-label={title} className="border-line rounded-2xl border bg-white px-5 py-4">
      <div className="flex items-center gap-2">
        <h4 className="font-mono-display mr-auto text-xs tracking-[0.08em] text-[#3d63c4] uppercase">
          {title}
          <span className={`text-fg-low ml-2 tracking-normal normal-case ${state === "closed" ? "" : state === "open" ? "hidden" : "lg:hidden"}`}>
            {fields.length}
          </span>
        </h4>
        {!readOnly && (
          <button type="button" onClick={onReset} aria-label={resetLabel} title={resetLabel} className={smallPill}>
            Reset
          </button>
        )}
        <InfoTip label={`About the ${title.toLowerCase()}`} align="right">
          {info}
        </InfoTip>
        {fold}
      </div>
      <div id={id} className={body}>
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
      </div>
    </aside>
  );
}

const tool =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-fg hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]";

function ToolIcon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
const EXPAND = "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";
const FULL = "M8 3H3v5M21 8V3h-5M3 16v5h5M16 21h5v-5";
const DOWNLOAD = "M12 4v11M7 10l5 5 5-5M5 20h14";
const CLOSE = "M6 6l12 12M18 6L6 18";

const noSubscribe = () => () => undefined;

/** Print only the report, landscape, with its own file name; the page is put back afterwards. */
function printReport(el: HTMLElement, fileTitle: string) {
  const mark = "data-print-report";
  el.setAttribute(mark, "");
  const style = document.createElement("style");
  style.textContent = `@page{size:landscape;margin:12mm}
@media print{body *{visibility:hidden!important}
[${mark}],[${mark}] *{visibility:visible!important}
[${mark}]{position:absolute!important;inset:0 auto auto 0!important;width:100%!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
  document.head.appendChild(style);
  const previous = document.title;
  document.title = fileTitle;
  const done = () => {
    el.removeAttribute(mark);
    style.remove();
    document.title = previous;
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  window.print();
}

/**
 * The report for one view, with the deck's controls: a larger view, full
 * screen and a PDF of the view as it stands. The PDF is the browser's own
 * "Save as PDF" of the report alone, with the view's title, the date, the
 * engine version and the notes; nothing about the scenario leaves the browser.
 */
export function ReportFrame({
  title,
  version,
  notes,
  children,
}: {
  title: string;
  /** The engine version, printed on the PDF. */
  version: string;
  /** Printed under the report: the reconciliation note and the disclaimer. */
  notes: string[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const modal = useRef<HTMLDivElement | null>(null);
  const inline = useRef<HTMLDivElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  // The server cannot know; the browser answers after hydration, so both first render without it.
  const canFull = useSyncExternalStore(noSubscribe, () => document.fullscreenEnabled === true, () => false);
  // Set when the PDF is asked for, so the server and the browser never disagree on today's date.
  const [stamp, setStamp] = useState("");

  useEffect(() => {
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFull);
    return () => document.removeEventListener("fullscreenchange", onFull);
  }, []);

  const close = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    setOpen(false);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    modal.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  function show(fullScreen = false) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Commit at once, so full screen is asked for inside the click, as browsers require.
    flushSync(() => setOpen(true));
    if (fullScreen) modal.current?.requestFullscreen?.().catch(() => undefined);
  }
  function pdf() {
    const el = open ? modal.current?.querySelector<HTMLElement>("[data-report]") : inline.current;
    if (!el) return;
    const now = new Date();
    flushSync(() => setStamp(now.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })));
    printReport(el, `Spaarke Scenario Lab - ${title} - ${now.toISOString().slice(0, 10)}`);
  }

  const printHead = (
    <div className="mb-4 hidden border-b border-black/15 pb-3 print:block">
      <p className="text-[12px] tracking-[0.08em] text-[#3d63c4] uppercase">Spaarke · Scenario Lab</p>
      <p className="text-[20px] font-semibold">{title}</p>
      <p className="text-[12px] text-black/60">
        {stamp} · model {version}
      </p>
    </div>
  );
  const printFoot = (
    <div className="mt-4 hidden border-t border-black/15 pt-3 text-[11px] leading-relaxed text-black/70 print:block">
      {notes.map((n) => (
        <p key={n} className="mt-1">
          {n}
        </p>
      ))}
    </div>
  );

  return (
    <>
      <div className="-mt-1 flex flex-wrap items-center justify-end gap-1 print:hidden">
        <button type="button" onClick={() => show()} className={tool}>
          <ToolIcon d={EXPAND} />
          Larger view
        </button>
        {canFull && (
          <button type="button" onClick={() => show(true)} className={`${tool} hidden sm:inline-flex`}>
            <ToolIcon d={FULL} />
            Full screen
          </button>
        )}
        <button type="button" onClick={pdf} className={tool} title="Save this view as a PDF">
          <ToolIcon d={DOWNLOAD} />
          PDF
        </button>
      </div>
      <div ref={inline} className="grid min-w-0 gap-4">
        {printHead}
        {children}
        {printFoot}
      </div>
      <div
        ref={modal}
        role="dialog"
        aria-modal="true"
        aria-label={`${title}, larger view`}
        hidden={!open}
        data-tone="light"
        className="bg-bg text-fg fixed inset-0 z-[80] flex flex-col"
      >
        {open && (
          <>
            <div className="border-line flex items-center gap-2 border-b bg-white px-3 py-2.5 sm:px-5">
              <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</p>
              {canFull && (
                <button type="button" onClick={() => (full ? document.exitFullscreen().catch(() => undefined) : modal.current?.requestFullscreen?.().catch(() => undefined))} className={tool}>
                  <ToolIcon d={full ? EXPAND : FULL} />
                  <span className="hidden sm:inline">{full ? "Exit full screen" : "Full screen"}</span>
                </button>
              )}
              <button type="button" onClick={pdf} className={tool}>
                <ToolIcon d={DOWNLOAD} />
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button type="button" data-close onClick={close} aria-label="Close the larger view" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-black/5">
                <ToolIcon d={CLOSE} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div data-report className="mx-auto grid max-w-[1400px] gap-4 p-4 sm:p-8">
                {printHead}
                {children}
                {printFoot}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
