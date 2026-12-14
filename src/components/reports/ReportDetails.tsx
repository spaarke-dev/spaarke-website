"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * The (i) at the right of the lab's report menu (Ralph's UAT, 2026-12-14): what
 * used to sit at the foot of a report (the scenario, the exhibits and their
 * versions, the drill links, and notes such as the activation disclosure),
 * opened on demand so the report ends with its last exhibit.
 */
export function ReportDetails({ lines, links, notes }: { lines: string[]; links: ReactNode; notes: string[] }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={wrap} className="relative print:hidden" data-report-details="">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-label="About this report: scenario, versions and notes"
        title="About this report"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#2f4bc0] hover:bg-[#eef1fb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="10" cy="10" r="8" />
          <path d="M10 9v5" strokeLinecap="round" />
          <circle cx="10" cy="6.2" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {open && (
        <div
          id={`${id}-panel`}
          role="dialog"
          aria-label="About this report"
          className="border-line absolute top-full right-0 z-40 mt-2 w-[min(26rem,calc(100vw-3rem))] rounded-2xl border bg-white p-4 shadow-[0_8px_28px_rgba(0,0,0,0.12)]"
        >
          <ul className="text-fg-mid m-0 grid list-none gap-1 p-0 text-[13px] leading-relaxed [overflow-wrap:anywhere]" data-exhibit-identity="">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px]" data-drill="">
            {links}
          </div>
          {notes.map((n) => (
            <p key={n} className="mt-3 rounded-xl bg-[#f6f6f4] px-3 py-2 text-[13px] leading-relaxed" data-report-note="">
              {n}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
