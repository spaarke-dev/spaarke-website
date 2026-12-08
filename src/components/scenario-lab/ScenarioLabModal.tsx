"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/** The page copy a lab modal needs. */
export type LabCopy = { path: string; eyebrow: string; title: string; lede: string };

/**
 * A scenario lab (investor or member) as a modal, opened in place like the
 * MSO value estimate: a native dialog (the page behind is inert, focus stays
 * inside, Esc, the close button or a click on the backdrop close it), full
 * screen below 900 px, with "Open as a page" linking to the page version.
 * Nothing opens either lab's modal yet (owner, 2026-12-08: not surfaced).
 */
export function ScenarioLabModal({ copy, onClose, children }: { copy: LabCopy; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      data-tone="light"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="text-fg m-auto h-[100dvh] max-h-none w-screen max-w-none overflow-hidden bg-[#f6f6f4] p-0 backdrop:bg-[rgba(5,8,20,0.72)] backdrop:backdrop-blur-sm min-[900px]:h-[min(92vh,1000px)] min-[900px]:w-[min(1240px,calc(100vw-64px))] min-[900px]:rounded-3xl"
    >
      <div className="flex h-full flex-col">
        <div className="border-line flex items-center justify-between gap-4 border-b bg-white px-5 py-3 md:px-8">
          <p id={titleId} className="font-display text-fg text-[17px] font-medium">
            {copy.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <a
              href={copy.path}
              className="text-fg-mid hidden rounded-full px-3 py-2 text-[13px] hover:text-[#3F5FD9] sm:inline"
            >
              Open as a page
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              autoFocus
              className="text-fg flex h-10 w-10 items-center justify-center rounded-full hover:bg-[rgba(10,10,10,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
        <div className="relative flex-1 overflow-y-auto px-5 py-8 md:px-10 md:py-10">
          <h2 className="font-display text-fg max-w-3xl text-[clamp(28px,3.4vw,40px)] font-medium tracking-[-0.02em] text-balance">
            {copy.title}
          </h2>
          <p className="text-fg-mid mt-3 max-w-3xl text-[16px] leading-relaxed">{copy.lede}</p>
          <div className="mt-8">
            {children}
          </div>
        </div>
      </div>
    </dialog>
  );
}
