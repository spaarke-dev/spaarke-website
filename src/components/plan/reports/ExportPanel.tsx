"use client";

import { useEffect, useState } from "react";
import { ErrorAlert, pill, pillOff } from "@/components/scenario/chrome";
import { card } from "@/components/scenario/parts";

/**
 * Exports (BP-01 FR-58; task 056): the report catalogue for the saved
 * version and the chosen scenario, each table as a CSV the server builds
 * from its own recalculation. Unsaved edits are not in an export.
 */

type Catalogue = {
  plan: { planId: string; name: string; version: number; inputHash: string };
  scenario: string | null;
  reports: { id: string; title: string; description: string; tables: { id: string; title: string; rows: number; columns: number }[] }[];
};

export function ExportPanel({ planId, version, scenarioId, dirty, onClose }: { planId: string; version: number; scenarioId: string | null; dirty: boolean; onClose?: () => void }) {
  const query = `version=${version}${scenarioId ? `&scenario=${encodeURIComponent(scenarioId)}` : ""}`;
  // What the last request answered, for the query it was asked with.
  const [loaded, setLoaded] = useState<{ query: string; catalogue: Catalogue | null; error: string | null } | null>(null);
  const current = loaded?.query === query ? loaded : null;
  const catalogue = current?.catalogue ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    let live = true;
    fetch(`/api/admin/plan/${encodeURIComponent(planId)}/reports?${query}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error((body as { error?: string }).error ?? `The reports could not be loaded (${r.status})`);
        return body as Catalogue;
      })
      .then((c) => live && setLoaded({ query, catalogue: c, error: null }))
      .catch((err: Error) => live && setLoaded({ query, catalogue: null, error: err.message }));
    return () => {
      live = false;
    };
  }, [planId, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Reports and exports</h2>
          <p className="text-[13px] text-fg-mid">
            Version {version}
            {scenarioId ? `, ${scenarioId} scenario` : ", base scenario"}, recalculated on the server. Each table downloads as a CSV in USD thousands, with costs and cash outflows negative.
          </p>
        </div>
        {onClose ? (
          <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={onClose}>
            Close exports
          </button>
        ) : null}
      </div>
      {dirty ? (
        <div role="status" className="rounded-lg border border-[#e6c891] bg-[#fdf7ec] px-4 py-3 text-[14px]">
          You have unsaved changes. Exports show saved version {version}; save a draft first to include them.
        </div>
      ) : null}
      {catalogue ? (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
          <div className="min-w-0">
            <h3 className="text-[15px] font-medium">Workbook (XLSX)</h3>
            <p className="mt-1 text-[13px] text-fg-mid">Every report on its own sheet, 60 months with annual summaries. Values only: it has no formulas and is not an editable model.</p>
          </div>
          <a className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} href={`/api/admin/plan/${encodeURIComponent(planId)}/export?format=xlsx&${query}`} download>
            Download workbook
          </a>
        </div>
      ) : null}
      {catalogue ? (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
          <div className="min-w-0">
            <h3 className="text-[15px] font-medium">Printable report (PDF)</h3>
            <p className="mt-1 text-[13px] text-fg-mid">The executive and financial report: annual statements first, then each month by year. Opens in a new tab; save it as PDF from the print dialog.</p>
          </div>
          <a className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} href={`/admin/plan/${encodeURIComponent(planId)}/report?${query}`} target="_blank" rel="noopener">
            Open printable report
          </a>
        </div>
      ) : null}
      {error ? <ErrorAlert message="The reports are not available" hint={error} /> : null}
      {!catalogue && !error ? <p className="text-sm text-fg-mid">Preparing the reports…</p> : null}
      {catalogue ? (
        <div className="grid gap-4 md:grid-cols-2">
          {catalogue.reports.map((r) => (
            <section key={r.id} className={`${card} min-w-0 p-4`} aria-labelledby={`rep-${r.id}`}>
              <h3 id={`rep-${r.id}`} className="text-[15px] font-medium">
                {r.title}
              </h3>
              <p className="mt-1 text-[13px] text-fg-mid">{r.description}</p>
              <ul className="mt-3 space-y-1.5">
                {r.tables.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                    <span className="min-w-0">
                      {t.title} <span className="text-fg-mid">({t.rows} rows)</span>
                    </span>
                    <a className="shrink-0 underline" href={`/api/admin/plan/${encodeURIComponent(planId)}/export?table=${t.id}&format=csv&${query}`} download aria-label={`Download ${t.title} as CSV`}>
                      CSV
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
      <p className="text-[13px] text-fg-mid">Every export is recorded by plan, version, table and input hash.</p>
    </div>
  );
}
