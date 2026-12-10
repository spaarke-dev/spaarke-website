"use client";

/** Opens the browser's print dialog, where the report is saved as PDF. */
export function PrintButton() {
  return (
    <button type="button" className="rounded-full bg-[#0a0a0a] px-4 py-2 text-sm text-white hover:bg-[#333]" onClick={() => window.print()}>
      Print or save as PDF
    </button>
  );
}
