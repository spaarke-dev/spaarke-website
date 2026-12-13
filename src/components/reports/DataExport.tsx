"use client";

import { useState } from "react";

/**
 * CSV and Excel download of a report's data tables (BP-03 task 104). Posts
 * the scenario's inputs to /api/investor/lab/export, which checks the
 * audience, recalculates and builds the file; this component only asks and
 * saves what comes back. Placed in a report's Data view.
 */

export const DATA_EXPORT_ROUTE = "/api/investor/lab/export";

export type DataExportProps = {
  reportId: string;
  /** The report's title, for the buttons' accessible names; defaults to the report id. */
  reportTitle?: string;
  /** Limit the export to these tables; all the report's tables the viewer may see otherwise. */
  tableIds?: string[];
  inputs: Record<string, unknown>;
  scenarioLabel: string;
  disabled?: boolean;
  /** Staff only: the investor program whose served set to calculate on. */
  program?: string;
};

type Format = "csv" | "xlsx";

// The lab's small secondary action (LAB_ACTION and LAB_ACTION_OFF in scenario/investor/InvestorLab.tsx),
// repeated here so the report components stay free of the lab's engine imports.
const BUTTON =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-white px-3 text-[13px] font-medium text-fg transition-colors hover:border-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const LABELS: Record<Format, string> = { csv: "CSV", xlsx: "Excel" };

/** The file name from a Content-Disposition header, or a fallback. */
export function fileNameFrom(disposition: string | null, fallback: string): string {
  const m = /filename="([^"]+)"/.exec(disposition ?? "");
  return m ? m[1] : fallback;
}

export function DataExport({ reportId, reportTitle, tableIds, inputs, scenarioLabel, disabled, program }: DataExportProps) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = reportTitle ?? reportId;

  async function download(format: Format) {
    setBusy(format);
    setError(null);
    try {
      const res = await fetch(DATA_EXPORT_ROUTE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ inputs, reportId, ...(tableIds ? { tableIds } : {}), format, scenarioLabel, ...(program ? { program } : {}) }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error && body.error !== "NOT_FOUND" ? body.error : "The download did not complete. Please try again.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileNameFrom(res.headers.get("content-disposition"), `spaarke-scenario-${reportId}.${format}`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("The download did not complete. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {(["csv", "xlsx"] as const).map((f) => (
        <button
          key={f}
          type="button"
          className={BUTTON}
          disabled={disabled || busy !== null}
          aria-busy={busy === f}
          aria-label={`Download ${name} tables as ${LABELS[f]}`}
          onClick={() => void download(f)}
        >
          {busy === f ? "Preparing" : LABELS[f]}
        </button>
      ))}
      <span role="status" aria-live="polite" className={error ? "text-[13px] text-red-700" : "sr-only"}>
        {error ?? (busy ? `Preparing the ${LABELS[busy]} file` : "")}
      </span>
    </div>
  );
}
