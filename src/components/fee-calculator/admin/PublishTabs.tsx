"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/admin/Badge";
import { BUTTON, FIELD, QUIET } from "@/components/admin/useAdminRequest";
import { changes, feeMoves } from "@/lib/fee-calculator/compare";
import { inOrder } from "@/lib/fee-calculator/edit";
import type { FeeDoc } from "@/lib/fee-calculator/fees";
import { money } from "@/lib/fee-calculator/format";
import type { VersionInfo } from "@/lib/fee-calculator/store";
import { Problems, type TabProps } from "./controls";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
const TH = "border-line-strong border-b px-2 py-2 text-left font-medium first:pl-0";
const TD = "border-line border-b px-2 py-2 align-top tabular-nums first:pl-0";

export function ReviewTab({ doc, live, problems, busy, place, onPublish }: TabProps & { busy: boolean; place: string; onPublish: (note: string) => void }) {
  const [note, setNote] = useState("");
  const [all, setAll] = useState(false);
  const list = useMemo(() => changes(live, doc), [live, doc]);
  const shown = all ? list : list.slice(0, 40);
  return (
    <div className="space-y-8">
      <Problems items={problems} />
      <section aria-labelledby="moves">
        <h2 id="moves" className="text-lg font-semibold">
          How fees move
        </h2>
        <p className="text-fg-mid mt-1 text-sm">Published fee, then the draft&apos;s, at each saved example. Illustrative only.</p>
        <FeeTable before={live} after={doc} />
      </section>
      <section aria-labelledby="changed">
        <h2 id="changed" className="text-lg font-semibold">
          What changed
        </h2>
        {list.length ? (
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Changes from the published fees</caption>
              <thead>
                <tr>
                  {["Where", "Figure", "Published", "Draft"].map((h) => (
                    <th key={h} scope="col" className={TH}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((c, i) => (
                  <tr key={i}>
                    <td className={TD}>{c.where}</td>
                    <td className={TD}>{c.field}</td>
                    <td className={TD}>{c.from}</td>
                    <td className={TD}>{c.to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length > shown.length ? (
              <button type="button" className={`${QUIET} mt-3`} onClick={() => setAll(true)}>
                Show all {list.length} changes
              </button>
            ) : null}
          </div>
        ) : (
          <p className="text-fg-mid mt-2 text-sm">Nothing. The draft matches the published fees.</p>
        )}
      </section>
      <form
        className="max-w-xl space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (window.confirm(`Publish these fees to ${place}?`)) onPublish(note);
        }}
      >
        <label htmlFor="fee-note" className="block text-sm font-medium">
          Note: what changed and why
        </label>
        <textarea id="fee-note" required maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${FIELD} h-auto py-2`} />
        <button className={`${BUTTON} h-11`} disabled={busy || problems.length > 0 || !list.length || !note.trim()}>
          Publish to {place}
        </button>
      </form>
    </div>
  );
}

function FeeTable({ before, after }: { before: FeeDoc; after: FeeDoc }) {
  const providers = inOrder(after.config.providers.filter((p) => p.active));
  const cell = (was: number | null | undefined, now: number | null | undefined) => {
    const text = (v: number | null | undefined) => (v === undefined ? "Not shown" : v === null ? "Not offered" : money(v));
    if (text(was) === text(now)) return text(now);
    const pct = was && now ? ` (${now > was ? "+" : ""}${(((now - was) / was) * 100).toFixed(1)}%)` : "";
    return (
      <>
        <span className="text-fg-mid">{text(was)}</span> <span aria-hidden="true">→</span>
        <span className="sr-only"> becomes </span> <strong>{text(now)}</strong>
        {pct}
      </>
    );
  };
  return (
    <div className="relative mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Fees by matter type and provider, published and draft</caption>
        <thead>
          <tr>
            <th scope="col" className={TH}>
              Matter type
            </th>
            {providers.map((p) => (
              <th key={p.id} scope="col" className={TH}>
                {p.name}
              </th>
            ))}
            <th scope="col" className={TH}>
              In-house cost
            </th>
          </tr>
        </thead>
        <tbody>
          {feeMoves(before, after).map((m) => (
            <tr key={m.id}>
              <th scope="row" className={`${TD} text-left font-medium`}>
                {m.name}
              </th>
              {providers.map((p) => (
                <td key={p.id} className={TD}>
                  {cell(m.before?.fees[p.id], m.after?.fees[p.id])}
                </td>
              ))}
              <td className={TD}>{cell(m.before?.inHouse, m.after?.inHouse)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HistoryTab({ versions, busy, onRestore, onExport, load }: { versions: VersionInfo[]; busy: boolean; onRestore: (v: number) => void; onExport: (doc: FeeDoc, name: string) => void; load: (v: number) => Promise<FeeDoc | null> }) {
  const [open, setOpen] = useState<{ version: number; doc: FeeDoc; previous: FeeDoc | null } | null>(null);
  if (!versions.length) return <p className="text-fg-mid text-sm">Nothing has been published yet. The calculator uses the figures it was built with.</p>;
  const view = async (v: number) => {
    const [doc, previous] = await Promise.all([load(v), v > 1 ? load(v - 1) : null]);
    if (doc) setOpen({ version: v, doc, previous });
  };
  return (
    <div className="space-y-6">
      <ul className="space-y-3">
        {versions.map((v, i) => (
          <li key={v.version} className="border-line-strong rounded-lg border px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <strong>Version {v.version}</strong>
              {i === 0 ? <Badge tone="blue">Published now</Badge> : null}
              {v.restoredFrom ? <Badge>From version {v.restoredFrom}</Badge> : null}
              <span className="text-fg-mid text-sm" suppressHydrationWarning>
                {when(v.at)} by {v.by}
              </span>
              <span className="ml-auto flex gap-2">
                <button type="button" className={QUIET} disabled={busy} aria-label={`View version ${v.version}`} onClick={() => view(v.version)}>
                  View
                </button>
                {i > 0 ? (
                  <button
                    type="button"
                    className={QUIET}
                    disabled={busy}
                    aria-label={`Restore version ${v.version}`}
                    onClick={() => window.confirm(`Copy version ${v.version} into the draft? This replaces the current draft. Nothing is published until you publish it.`) && onRestore(v.version)}
                  >
                    Restore
                  </button>
                ) : null}
              </span>
            </div>
            <p className="mt-1 text-sm">{v.note}</p>
            {open?.version === v.version ? (
              <div className="border-line mt-3 space-y-4 border-t pt-3">
                <FeeTable before={open.previous ?? open.doc} after={open.doc} />
                {open.previous ? (
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {changes(open.previous, open.doc)
                      .slice(0, 100)
                      .map((c, n) => (
                        <li key={n}>
                          {c.where}
                          {c.field ? `, ${c.field}: ${c.from} to ${c.to}` : `: ${c.to}`}
                        </li>
                      ))}
                  </ul>
                ) : null}
                <div className="flex gap-2">
                  <button type="button" className={QUIET} onClick={() => onExport(open.doc, `fees-version-${v.version}`)}>
                    Export this version
                  </button>
                  <button type="button" className={QUIET} onClick={() => setOpen(null)}>
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
