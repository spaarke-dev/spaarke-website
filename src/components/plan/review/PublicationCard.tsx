"use client";

import { useEffect, useState } from "react";
import { ASSUMPTION_LABELS, METRIC_LABELS } from "@/lib/plan/publication";
import type { ApprovedPublication } from "@/lib/plan/types";
import { Badge } from "@/components/admin/Badge";
import { pill, pillOff } from "@/components/scenario/chrome";
import { card } from "@/components/scenario/parts";

/**
 * The investor publication (FR-60, task 060): a preview of the allowlisted
 * fields the approved version would publish, and the Publish action, locked
 * until the publication contract is approved.
 */

type Preview = { locked: boolean; reason: string; publication: ApprovedPublication | null };

const fmt = (v: number | string, unit: string) =>
  typeof v === "string"
    ? v
    : unit === "percent"
      ? `${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`
      : unit === "months"
        ? `${v} ${v === 1 ? "month" : "months"}`
        : unit === "USD_K"
          ? (v < 0 ? `(${Math.abs(Math.round(v)).toLocaleString("en-US")})` : Math.round(v).toLocaleString("en-US"))
          : v.toLocaleString("en-US");

export function PublicationCard({ planId, approvedVersion }: { planId: string; approvedVersion: number | null }) {
  const [loaded, setLoaded] = useState<{ key: number | null; preview: Preview | null; error: string | null } | null>(null);
  const current = loaded?.key === approvedVersion ? loaded : null;

  useEffect(() => {
    let live = true;
    fetch(`/api/admin/plan/${encodeURIComponent(planId)}/publication`, { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error((body as { error?: string }).error ?? `The preview could not be loaded (${r.status})`);
        return body as Preview;
      })
      .then((p) => live && setLoaded({ key: approvedVersion, preview: p, error: null }))
      .catch((err: Error) => live && setLoaded({ key: approvedVersion, preview: null, error: err.message }));
    return () => {
      live = false;
    };
  }, [planId, approvedVersion]);

  const pub = current?.preview?.publication ?? null;
  return (
    <section className={`${card} space-y-3 p-4`} aria-labelledby="publication-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 id="publication-heading" className="flex items-center gap-2 text-[15px] font-medium">
            Investor publication <Badge>Locked</Badge>
          </h3>
          <p className="text-[13px] text-fg-mid">{current?.preview?.reason ?? "Publishing is locked until the publication contract is approved."}</p>
        </div>
        <button type="button" className={`${pill} ${pillOff} min-h-9 cursor-not-allowed px-3.5 text-[13px] opacity-50`} disabled aria-describedby="publication-heading">
          Publish to the investor site
        </button>
      </div>
      {current?.error ? <p className="text-[13px] text-[#8b2525]">{current.error}</p> : null}
      {!current ? <p className="text-[13px] text-fg-mid">Preparing the preview…</p> : null}
      {current && !current.error && !pub ? <p className="text-[13px] text-fg-mid">No version is approved yet, so there is nothing to preview.</p> : null}
      {pub ? (
        <div className="space-y-3">
          <p className="text-[13px] text-fg-mid">
            Preview of approved version {pub.planVersion}: only these fields can ever be published. Amounts in USD thousands.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <Fields title="Metrics" rows={Object.entries(pub.allowedMetrics).map(([k, v]) => [METRIC_LABELS.get(k)?.label ?? k, fmt(v, METRIC_LABELS.get(k)?.unit ?? "")])} />
            <Fields title="Assumptions" rows={Object.entries(pub.allowedAssumptions).map(([k, v]) => [ASSUMPTION_LABELS.get(k)?.label ?? k, fmt(v, ASSUMPTION_LABELS.get(k)?.unit ?? "")])} />
          </div>
          <div>
            <p className="text-[13px] font-medium">Disclosures</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-fg-mid">
              {pub.disclosures.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Fields({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <table className="w-full text-[13px] tabular-nums">
      <caption className="pb-1 text-left text-[13px] font-medium">{title}</caption>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k} className="border-b border-line">
            <th scope="row" className="py-1 pr-3 text-left font-normal">
              {k}
            </th>
            <td className="py-1 text-right">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
