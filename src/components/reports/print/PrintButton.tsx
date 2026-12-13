"use client";

import { useEffect, useRef } from "react";

/**
 * Opens the browser's print dialog, where the analysis is saved as PDF. With
 * `auto`, it opens once when the page has loaded (the lab's "Print analysis"
 * opens the page that way); the button stays for a second copy.
 */
export function PrintButton({ auto = false }: { auto?: boolean }) {
  const done = useRef(false);
  useEffect(() => {
    if (!auto || done.current) return;
    done.current = true;
    // After fonts and layout settle, so the first print is the finished page.
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="min-h-10 rounded-full bg-[#0a0a0a] px-4 text-[14px] font-medium text-white hover:bg-[#333] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      Print or save as PDF
    </button>
  );
}
