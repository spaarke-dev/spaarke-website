"use client";

import { useEffect, useRef } from "react";

/**
 * Opens the browser's print dialog, where the analysis is saved as PDF. With
 * `auto`, it opens once when the page has loaded (the lab's "Print analysis"
 * opens the page that way); the button stays for a second copy. With
 * `closeHref`, a Close button sits beside it (Ralph, 2026-12-16): it closes the
 * tab the lab opened for the print, or, where the page was not opened that
 * way, returns to `closeHref`.
 */
export function PrintButton({ auto = false, closeHref }: { auto?: boolean; closeHref?: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (!auto || done.current) return;
    done.current = true;
    // After fonts and layout settle, so the first print is the finished page.
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [auto]);
  const close = () => {
    if (!closeHref) return;
    // A tab the lab opened can close itself; otherwise the browser ignores close(), so go back to the lab.
    if (window.opener) window.close();
    window.location.assign(closeHref);
  };
  const print = (
    <button
      type="button"
      onClick={() => window.print()}
      className="min-h-10 rounded-full bg-[#0a0a0a] px-5 text-[14px] font-medium text-white hover:bg-[#333] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      Print
    </button>
  );
  if (!closeHref) return print;
  return (
    <span className="inline-flex items-center gap-2">
      {print}
      <button
        type="button"
        onClick={close}
        className="border-line-strong min-h-10 rounded-full border bg-white px-5 text-[14px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
        data-print-close=""
      >
        Close
      </button>
    </span>
  );
}
