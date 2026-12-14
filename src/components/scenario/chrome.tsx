"use client";

import { Fragment, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { createPortal, flushSync } from "react-dom";
import { FieldControl, type FieldSpec } from "./parts";
import { PRINT_MODE_LABELS, PRINT_MODE_NOTES, PRINT_MODES, type PrintMode } from "@/lib/reports/print-modes";

/**
 * Pieces both labs share: the (i) note, the disclosure, the error alert, the
 * view title that is also the model menu, the assumptions panel, the report
 * frame and the PDF pages. Nothing here imports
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

/** Close a popover on Escape or a press outside it. */
function useDismiss(open: boolean, box: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, box, close]);
}

/**
 * An (i) button that opens a short note: a real button with a popover, so
 * keyboard and screen reader users reach the note too. "pill" is a circle the
 * size of the lab's buttons, to sit in a row with them.
 */
export function InfoTip({
  label,
  title,
  children,
  align = "left",
  tone = "plain",
  variant = "icon",
}: {
  label: string;
  title?: string;
  children: ReactNode;
  align?: "left" | "right";
  tone?: "plain" | "warn";
  variant?: "icon" | "pill";
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLSpanElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, box, close);
  const color = tone === "warn" ? "text-[#a0671a]" : "text-fg-mid hover:text-black";
  const shape =
    variant === "pill"
      ? `h-10 w-10 border bg-white ${tone === "warn" ? "border-[#e8c98f] hover:border-[#a0671a]" : "border-line-strong hover:border-black"}`
      : `h-8 w-8 ${tone === "warn" ? "hover:bg-[#fdf6e7]" : "hover:bg-black/5"}`;
  return (
    <span ref={box} className="relative inline-flex align-middle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        title={label}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none ${shape} ${color}`}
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

/** The (i) for the whole lab while the approved set is not reconciled with the financial plan; it sits with the lab's buttons. */
export function StatusInfo({ status }: { status: LabStatus }) {
  if (status !== "unreconciled") return null;
  return (
    <InfoTip label="Not yet reconciled: about these figures" title="Not yet reconciled." tone="warn" variant="pill" align="right">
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

/** A model in the menu; consecutive items with the same group sit under its heading and question. */
export type NavItem = { id: string; title: string; description?: string; group?: { title: string; question?: string } };

/**
 * The view's title, which is also the model menu: "Select model:" above a
 * large blue title that opens the list of models. A listbox of our own
 * rather than a native select, so the list can carry each model's number and
 * description (Ralph, 2026-12-09): the button opens it; arrows, Home, End and
 * a first letter move; Enter or Space chooses; Escape and Tab close. The
 * lab's buttons sit at the right of the row and the view's description under it.
 */
export function ViewTitleMenu({
  items,
  active,
  onSelect,
  description,
  actions,
  label = "Select model:",
  aside,
  buttonText,
}: {
  items: NavItem[];
  active: string;
  onSelect: (id: string) => void;
  /** Under the title; the report menu leaves it out and shows its own. */
  description?: string;
  actions?: ReactNode;
  label?: string;
  /** Beside the title button, e.g. the report's breadcrumb. */
  aside?: ReactNode;
  /** A fixed title on the button (the Builder Walkthrough) instead of the chosen item's title. */
  buttonText?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const current = Math.max(0, items.findIndex((v) => v.id === active));

  const show = (at: number) => {
    setHi(at);
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) button.current?.focus();
  };
  const choose = (i: number) => {
    const v = items[i];
    close();
    if (v && v.id !== active) onSelect(v.id);
  };

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, hi]);

  const onButtonKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      show(current);
    }
  };
  const onListKey = (e: React.KeyboardEvent) => {
    const last = items.length - 1;
    const move: Record<string, () => number> = {
      ArrowDown: () => Math.min(last, hi + 1),
      ArrowUp: () => Math.max(0, hi - 1),
      Home: () => 0,
      End: () => last,
      PageDown: () => Math.min(last, hi + 5),
      PageUp: () => Math.max(0, hi - 5),
    };
    if (move[e.key]) {
      e.preventDefault();
      setHi(move[e.key]());
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(hi);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (/^[a-z0-9]$/i.test(e.key)) {
      // Type-ahead: the next model whose title starts with the letter.
      const k = e.key.toLowerCase();
      const order = [...items.keys()].map((n) => (hi + 1 + n) % items.length);
      const found = order.find((n) => items[n].title.toLowerCase().startsWith(k));
      if (found !== undefined) setHi(found);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div ref={box} className="relative min-w-0">
          {/* The label names the menu for assistive technology only (Ralph's UAT, 2026-12-13: no "Select report:" or "Select model:" on screen). */}
          <span id={`${id}-l`} className="sr-only">
            {label}
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            ref={button}
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-labelledby={`${id}-l ${id}-b`}
            onClick={() => (open ? close() : show(current))}
            onKeyDown={onButtonKey}
            className="font-display group -ml-2 inline-flex max-w-[calc(100%+0.5rem)] min-w-0 items-center gap-2 rounded-xl px-2 py-0.5 text-left text-[clamp(24px,2.4vw,30px)] font-medium tracking-[-0.01em] text-[#2f4bc0] hover:bg-[#eef2fd] hover:text-[#1f3593] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
          >
            <span id={`${id}-b`} className="truncate">
              {buttonText ?? items[current]?.title ?? ""}
            </span>
            <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#eef2fd] transition-transform group-hover:bg-white ${open ? "rotate-180" : ""}`}>
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
          {aside}
          </div>
          {open && (
            <ul
              ref={list}
              id={`${id}-list`}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={`${id}-l`}
              aria-activedescendant={`${id}-o${hi}`}
              onKeyDown={onListKey}
              className="border-line absolute top-full left-0 z-40 mt-2 max-h-[70vh] w-[min(30rem,calc(100vw-4.5rem))] overflow-y-auto overscroll-contain rounded-2xl border bg-white p-2 shadow-[0_18px_50px_-12px_rgba(31,53,147,0.35)] focus:outline-none print:hidden"
            >
              {items.map((v, i) => {
                const selected = i === current;
                const heading = v.group && v.group.title !== items[i - 1]?.group?.title ? v.group : null;
                const groupN = heading ? new Set(items.slice(0, i + 1).map((x) => x.group?.title).filter(Boolean)).size : 0;
                return (
                  <Fragment key={v.id}>
                  {heading && (
                    <li role="presentation" className={`px-3 pb-1.5 ${i === 0 ? "pt-1.5" : "border-line mt-1.5 border-t pt-3"}`}>
                      <span className="block text-[11px] font-semibold tracking-[0.1em] text-[#2f4bc0] uppercase">
                        {String(groupN).padStart(2, "0")} {heading.title}
                      </span>
                      {heading.question && <span className="text-fg-mid block text-[13px] italic">{heading.question}</span>}
                    </li>
                  )}
                  <li
                    id={`${id}-o${i}`}
                    data-i={i}
                    role="option"
                    aria-selected={selected}
                    onPointerMove={() => setHi(i)}
                    onClick={() => choose(i)}
                    className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-start gap-3 rounded-xl px-3 py-2.5 ${i === hi ? "bg-[#eef2fd]" : ""}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 grid h-7 w-7 place-items-center rounded-lg text-[12px] font-semibold tabular-nums ${selected ? "bg-[#2f4bc0] text-white" : "bg-[#f1f1ee] text-fg-mid"}`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[15px] leading-snug font-medium ${selected ? "text-[#2f4bc0]" : "text-fg"}`}>{v.title}</span>
                      {v.description && <span className="text-fg-mid mt-0.5 block text-[13px] leading-snug">{v.description}</span>}
                    </span>
                    <span aria-hidden="true" className="mt-1 h-5 w-5 text-[#2f4bc0]">
                      {selected && (
                        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <path d="M4.5 10.5l3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  </li>
                  </Fragment>
                );
              })}
            </ul>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {description && <p className="text-fg-mid mt-1 max-w-3xl text-[16px] leading-relaxed">{description}</p>}
    </div>
  );
}

export type PanelField = FieldSpec & { key: string };

const PANEL_STORE = "lab-assumptions";
const PANEL_EVENT = "lab:assumptions";

/** Whether the visitor opened the assumptions, kept on this device. They start folded. */
function readPanel(): boolean {
  try {
    return window.localStorage.getItem(PANEL_STORE) === "open";
  } catch {
    return false;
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

/** Whether the assumptions panel is open, shared by the panel and the lab's grid. */
export function usePanelState(): [boolean, (open: boolean) => void] {
  const open = useSyncExternalStore(subscribePanel, readPanel, () => false);
  const set = (v: boolean) => {
    try {
      window.localStorage.setItem(PANEL_STORE, v ? "open" : "closed");
    } catch {
      // Storage blocked: the event still updates this visit.
    }
    window.dispatchEvent(new Event(PANEL_EVENT));
  };
  return [open, set];
}

/** The lab's grid: the assumptions as a side pane beside the report when open, the report alone under a bar when folded. */
export function labGrid(open: boolean): string {
  return open ? "mt-6 grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]" : "mt-6 grid items-start gap-4";
}

/**
 * The assumptions: folded by default to one bar, "Assumptions" with a caret.
 * Clicking it opens the side pane, with a small Reset at the right of its
 * header; the choice is kept on this device. The pane grows with its fields,
 * with no inner scroll bar.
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
  /** Above the fields, e.g. a service picker. */
  header?: ReactNode;
}) {
  const [open, setOpen] = usePanelState();
  const id = useId();
  return (
    <aside aria-label={title} className={`border-line rounded-2xl border bg-white ${open ? "px-5 pt-3 pb-5" : "px-3 py-1.5"}`}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="font-mono-display -mx-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs tracking-[0.08em] text-[#3d63c4] uppercase hover:bg-[#3d63c4]/5 focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`} fill="currentColor">
            <path d="M7 4.5v11l8-5.5z" />
          </svg>
          {title}
        </button>
        {open && !readOnly && (
          <button
            type="button"
            onClick={onReset}
            aria-label={resetLabel}
            title={resetLabel}
            className="border-line-strong text-fg ml-auto min-h-7 rounded-full border bg-white px-2.5 text-[12px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
          >
            Reset
          </button>
        )}
      </div>
      <div id={id} hidden={!open}>
        {header}
        <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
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

/** A model's assumptions as a table, for its page in the PDF. */
export function AssumptionsTable({ fields, value }: { fields: PanelField[]; value: (key: string) => number }) {
  return (
    <table className="w-full border-collapse text-[14px] tabular-nums">
      <thead>
        <tr className="border-b border-black/20 text-left">
          <th className="py-2 pr-4 font-semibold">Assumption</th>
          <th className="py-2 pr-4 text-right font-semibold">Value</th>
          <th className="py-2 font-semibold">Unit</th>
        </tr>
      </thead>
      <tbody>
        {fields.map((f) => (
          <tr key={f.key} className="border-b border-black/10">
            <td className="py-1.5 pr-4">{f.label}</td>
            <td className="py-1.5 pr-4 text-right">{value(f.key).toLocaleString("en-US")}</td>
            <td className="text-fg-mid py-1.5">{f.unit ?? ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ----- The PDF -----

export type PrintPage = { key: string; title: string; body: ReactNode };
export type PdfChoice = { all: boolean; assumptions: boolean };
/**
 * Print Analysis (BP-03 task 050): the host stores the scenario as a snapshot
 * and opens the analysis built from it. Offered beside the PDF's own choices
 * when the host passes it.
 */
export type PrintAnalysisChoice = {
  /** `scenario` prints given inputs and selections (the Wizard's, before the lab state catches up); otherwise the lab's. */
  onPrint: (mode: PrintMode, scenario?: { inputs: object; selection?: unknown }) => void;
  busy?: boolean;
};

/** Letter, portrait, printed edge to edge (the page keeps its own white margin): the sheet in CSS pixels, with a little room to spare. */
const PAGE_W = 816;
const PAGE_H = 1040;
/** The width the pages are laid out at before they are scaled to the page. */
const LAYOUT_W = 1000;

/**
 * The pages of the PDF, laid out off screen at a fixed width, each scaled
 * down to fit one portrait page. Printed alone: everything else on the page
 * is left out of the print.
 */
function PrintPack({ pages, version, notes, stamp }: { pages: PrintPage[]; version: string; notes: string[]; stamp: string }) {
  return createPortal(
    <div data-print-pack data-tone="light" className="text-fg bg-white" style={{ position: "fixed", left: -20000, top: 0, width: LAYOUT_W }}>
      {pages.map((p) => (
        // A fixed width, so scaling a page down never lets it reflow wider (and its charts taller).
        <section key={p.key} data-print-page className="box-border bg-white px-12 py-11" style={{ width: LAYOUT_W }}>
          <div className="mb-4 border-b border-black/15 pb-3">
            <p className="text-[12px] tracking-[0.08em] text-[#3d63c4] uppercase">Spaarke · Scenario Lab</p>
            <p className="text-[22px] font-semibold">{p.title}</p>
            <p className="text-[12px] text-black/60">
              {stamp} · model {version}
            </p>
          </div>
          <div className="grid gap-4">{p.body}</div>
          <div className="mt-4 border-t border-black/15 pt-3 text-[11px] leading-relaxed text-black/70">
            {notes.map((n) => (
              <p key={n} className="mt-1">
                {n}
              </p>
            ))}
          </div>
        </section>
      ))}
    </div>,
    document.body,
  );
}

/** Scale each page to fit one portrait page, print the pack alone under its file name, and put the page back afterwards. */
function printPack(pack: HTMLElement, fileTitle: string, done: () => void) {
  for (const page of pack.querySelectorAll<HTMLElement>("[data-print-page]")) {
    page.style.zoom = "";
    let zoom = Math.min(PAGE_W / LAYOUT_W, PAGE_H / Math.max(1, page.scrollHeight));
    page.style.zoom = String(zoom);
    // Measure again as scaled (rounding and text can differ a little) and shrink once more if it still runs over.
    const h = page.getBoundingClientRect().height;
    if (h > PAGE_H) zoom *= PAGE_H / h;
    page.style.zoom = String(Math.floor(zoom * 0.99 * 1000) / 1000);
  }
  const style = document.createElement("style");
  // No page margin: the report fills the sheet on white, and the browser adds no address or date lines.
  style.textContent = `@page{size:letter portrait;margin:0}
@media print{html,body{background:#fff!important;margin:0!important;padding:0!important}
body>*:not([data-print-pack]){display:none!important}
[data-print-pack]{position:static!important;width:auto!important;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
[data-print-page]{margin:0 auto}
[data-print-pack] .print\\:hidden{display:none!important}
[data-print-page]{break-after:page}[data-print-page]:last-child{break-after:auto}}`;
  document.head.appendChild(style);
  const previous = document.title;
  document.title = fileTitle;
  const finish = () => {
    style.remove();
    document.title = previous;
    window.removeEventListener("afterprint", finish);
    done();
  };
  window.addEventListener("afterprint", finish);
  window.print();
}

/**
 * The PDF's choices: this model or all of them, and whether to add each
 * model's assumptions on a page of its own; and, when the host offers it,
 * the Print Analysis in one of its three modes.
 */
function PdfMenu({
  allModels,
  onSave,
  tool,
  labelHidden,
  analysis,
}: {
  allModels: boolean;
  onSave: (c: PdfChoice) => void;
  tool: string;
  labelHidden?: boolean;
  analysis?: PrintAnalysisChoice;
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [assumptions, setAssumptions] = useState(false);
  const [mode, setMode] = useState<PrintMode>("standard");
  const box = useRef<HTMLSpanElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, box, close);
  const id = useId();
  return (
    <span ref={box} className="relative inline-flex">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)} className={tool}>
        <ToolIcon d={DOWNLOAD} />
        <span className={labelHidden ? "hidden sm:inline" : ""}>PDF</span>
      </button>
      <div id={id} hidden={!open} className="border-line text-fg absolute top-full right-0 z-40 mt-2 w-64 rounded-xl border bg-white p-4 text-left shadow-lg">
        <fieldset>
          <legend className="text-[13px] font-semibold">Save as PDF</legend>
          {allModels && (
            <div className="mt-2 grid gap-1.5 text-[14px]">
              <label className="flex items-center gap-2">
                <input type="radio" name={`${id}-scope`} checked={!all} onChange={() => setAll(false)} />
                This model
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name={`${id}-scope`} checked={all} onChange={() => setAll(true)} />
                All models
              </label>
            </div>
          )}
          <label className="mt-3 flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={assumptions} onChange={(e) => setAssumptions(e.target.checked)} />
            Include assumptions
          </label>
        </fieldset>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onSave({ all: allModels && all, assumptions });
          }}
          className="mt-4 min-h-9 w-full rounded-full bg-black px-4 text-[14px] font-medium text-white hover:bg-[#333] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Save PDF
        </button>
        <p className="text-fg-low mt-2 text-[12px] leading-snug">Opens your browser&rsquo;s print window; choose Save as PDF.</p>
        {analysis && (
          <div className="border-line mt-4 border-t pt-4">
            <fieldset>
              <legend className="text-[13px] font-semibold">Print analysis</legend>
              <p className="text-fg-low mt-1 text-[12px] leading-snug">The Scenario Analysis of this scenario, from the reports. It is stored, so it can be printed again exactly.</p>
              <div className="mt-2 grid gap-1.5 text-[14px]">
                {PRINT_MODES.map((m) => (
                  <label key={m} className="flex items-start gap-2" title={PRINT_MODE_NOTES[m]}>
                    <input type="radio" className="mt-1" name={`${id}-analysis`} checked={mode === m} onChange={() => setMode(m)} />
                    <span>
                      {PRINT_MODE_LABELS[m]}
                      <span className="text-fg-low block text-[12px] leading-snug">{PRINT_MODE_NOTES[m]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              type="button"
              disabled={analysis.busy}
              onClick={() => {
                setOpen(false);
                analysis.onPrint(mode);
              }}
              className="mt-3 min-h-9 w-full rounded-full bg-[#4060DC] px-4 text-[14px] font-medium text-white hover:bg-[#3550c4] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
            >
              {analysis.busy ? "Preparing…" : "Print analysis"}
            </button>
          </div>
        )}
      </div>
    </span>
  );
}

/**
 * Print Analysis from the reports (executive summary design v02, 2026-12-13): the three modes,
 * Executive, Standard and Detailed, beside each report's views.
 */
export function PrintAnalysisMenu({ analysis }: { analysis: PrintAnalysisChoice }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PrintMode>("standard");
  const box = useRef<HTMLSpanElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, box, close);
  const id = useId();
  return (
    <span ref={box} className="relative inline-flex print:hidden">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)} className={tool}>
        <ToolIcon d={DOWNLOAD} />
        Print analysis
      </button>
      <div id={id} hidden={!open} className="border-line text-fg absolute top-full right-0 z-40 mt-2 w-72 rounded-xl border bg-white p-4 text-left shadow-lg">
        <fieldset>
          <legend className="text-[13px] font-semibold">Print analysis</legend>
          <p className="text-fg-low mt-1 text-[12px] leading-snug">The Scenario Analysis of this scenario, from the reports. It is stored, so it can be printed again exactly.</p>
          <div className="mt-2 grid gap-1.5 text-[14px]">
            {PRINT_MODES.map((m) => (
              <label key={m} className="flex items-start gap-2">
                <input type="radio" className="mt-1" name={`${id}-mode`} checked={mode === m} onChange={() => setMode(m)} />
                <span>
                  {PRINT_MODE_LABELS[m]}
                  <span className="text-fg-low block text-[12px] leading-snug">{PRINT_MODE_NOTES[m]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="button"
          disabled={analysis.busy}
          onClick={() => {
            setOpen(false);
            analysis.onPrint(mode);
          }}
          className="mt-3 min-h-9 w-full rounded-full bg-[#4060DC] px-4 text-[14px] font-medium text-white hover:bg-[#3550c4] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
        >
          {analysis.busy ? "Preparing…" : "Print"}
        </button>
      </div>
    </span>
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

/**
 * The report for one view, with the deck's controls: a larger view, full
 * screen and a PDF. The PDF is the browser's own "Save as PDF" of pages built
 * for it, each scaled to one portrait page, with the date, the engine version
 * and the notes; nothing about the scenario leaves the browser. `pages`
 * builds them for a choice; without it, the PDF is this report alone.
 */
export function ReportFrame({
  title,
  version,
  notes,
  pages,
  analysis,
  children,
}: {
  title: string;
  /** The engine version, printed on the PDF. */
  version: string;
  /** Printed under each PDF page. */
  notes: string[];
  /** The PDF's pages for a choice; when given, the PDF offers this model or all models, and the assumptions. */
  pages?: (c: PdfChoice) => PrintPage[];
  /** Print Analysis, offered in the PDF menu when the host stores and opens it. */
  analysis?: PrintAnalysisChoice;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [job, setJob] = useState<{ pages: PrintPage[]; stamp: string } | null>(null);
  const modal = useRef<HTMLDivElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  // The server cannot know; the browser answers after hydration, so both first render without it.
  const canFull = useSyncExternalStore(noSubscribe, () => document.fullscreenEnabled === true, () => false);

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

  function pdf(c: PdfChoice) {
    const now = new Date();
    const list = pages ? pages(c) : [{ key: "this", title, body: children }];
    flushSync(() => setJob({ pages: list, stamp: now.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) }));
    const pack = document.querySelector<HTMLElement>("[data-print-pack]");
    if (!pack) return setJob(null);
    const name = c.all ? "All models" : title;
    printPack(pack, `Spaarke Scenario Lab - ${name} - ${now.toISOString().slice(0, 10)}`, () => setJob(null));
  }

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
        <PdfMenu allModels={Boolean(pages)} onSave={pdf} tool={tool} analysis={analysis} />
      </div>
      <div className="grid min-w-0 gap-4">{children}</div>
      {job && <PrintPack pages={job.pages} version={version} notes={notes} stamp={job.stamp} />}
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
              <PdfMenu allModels={Boolean(pages)} onSave={pdf} tool={tool} labelHidden analysis={analysis} />
              <button type="button" data-close onClick={close} aria-label="Close the larger view" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-black/5">
                <ToolIcon d={CLOSE} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="mx-auto grid max-w-[1400px] gap-4 p-4 sm:p-8">{children}</div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
