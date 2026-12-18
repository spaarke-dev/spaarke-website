"use client";

import { useRef, useState } from "react";

type Change = { area: string; key: string; name: string; unit: string; from: number | null; to: number | null; unused?: string; };
type Headline = { label: string; unit: string; from: number | string | null; to: number | string | null; };
type Checked = {
  ok: true;
  sourceVersion: string;
  liveVersion: string;
  stale: boolean;
  nextVersion: string;
  changes: Change[];
  impact: { caseId: string; rows: Headline[] }[];
  mayPublish: boolean;
  published?: string;
  /** After a publish: the campaigns the version went to, this one first, and any it could not be put on. */
  appliedTo?: { slug: string; name: string }[];
  failedOn?: { slug: string; name: string; error: string }[];
};

type Applied = { version: string; appliedTo: { slug: string; name: string }[]; failedOn: { slug: string; name: string; error: string }[] };

/** "a", "a and b", "a, b and c". */
function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const CASE_NAMES: Record<string, string> = { plan: "Plan Case", downside: "Downside Case", upside: "Upside Case" };
const button = "rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
const quiet = "rounded-full border border-line px-4 py-2 text-sm font-medium hover:bg-[#f1f1ee] disabled:cursor-not-allowed disabled:opacity-50";

const num = (v: number | null) => (v === null ? "(none)" : v.toLocaleString("en-US", { maximumFractionDigits: 4 }));

/** A headline figure as the Summary table states it: money in $K, shown in millions. */
function headline(v: number | string | null, unit: string): string {
  if (v === null) return "";
  if (typeof v === "string") return v;
  if (unit === "usd") return `$${(v / 1000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M`;
  if (unit === "usd-k") return `$${Math.round(v).toLocaleString("en-US")}K`;
  if (unit === "percent") return `${v.toFixed(1)}%`;
  return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/**
 * The financial model workbook on the campaign page (Ralph, 2026-12-15):
 * download it from the live set, upload an edited copy, review every change
 * and its effect on the headline results, then publish (approvers only).
 */
export function ModelWorkbook({
  slug,
  liveVersion,
  mayPublish,
  alsoTo = [],
}: {
  slug: string;
  liveVersion: string | null;
  mayPublish: boolean;
  /** The other open investor campaigns a publish here also goes to (none for a staff test campaign). */
  alsoTo?: string[];
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"check" | "publish" | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [published, setPublished] = useState<Applied | null>(null);
  const url = `/api/admin/campaigns/${encodeURIComponent(slug)}/model`;

  async function send(action: "check" | "publish") {
    if (!file) return;
    setBusy(action);
    setProblems([]);
    if (action === "check") {
      setChecked(null);
      setConfirmed(false);
      setPublished(null);
    }
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("action", action);
      if (action === "publish" && checked) body.set("confirm", String(checked.changes.length));
      const res = await fetch(url, { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as Omit<Partial<Checked>, "ok"> & { ok?: boolean; error?: string; problems?: string[] };
      if (!res.ok || data.ok === false) {
        setProblems(data.problems ?? [data.error ?? "The workbook could not be read"]);
        return;
      }
      setChecked(data as unknown as Checked);
      if (action === "publish" && data.published) {
        setPublished({ version: data.published, appliedTo: data.appliedTo ?? [], failedOn: data.failedOn ?? [] });
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
      }
    } catch {
      setProblems(["The request did not complete. Please try again."]);
    } finally {
      setBusy(null);
    }
  }

  if (!liveVersion) return <p className="text-sm text-fg-mid">This program has no current model set, so there is no workbook to download.</p>;

  const groups = checked ? [...new Set(checked.changes.map((c) => c.area))] : [];

  return (
    <div className="space-y-4 text-sm" data-model-workbook="">
      <div className="flex flex-wrap items-center gap-3">
        <a href={url} className={button} download>
          Download model workbook
        </a>
        <span className="text-fg-mid">Live model: version {published?.version ?? liveVersion}. Generated when you download, so it always matches the live model.</span>
      </div>

      <div className="space-y-2 rounded-lg border border-line p-4">
        <label className="block font-medium" htmlFor={`${slug}-model-file`}>
          Upload an edited workbook
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id={`${slug}-model-file`}
            ref={fileRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setChecked(null);
              setProblems([]);
              setConfirmed(false);
            }}
          />
          <button type="button" className={quiet} disabled={!file || busy !== null} onClick={() => send("check")}>
            {busy === "check" ? "Checking..." : "Check changes"}
          </button>
        </div>
        <p className="text-fg-mid">Checking saves nothing. You see every change and its effect before anything is published.</p>
      </div>

      {problems.length ? (
        <div role="alert" className="rounded-lg border border-[#d13438] bg-[#fdf3f4] p-4">
          <p className="font-medium">The workbook was not accepted:</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {published ? (
        <div role="status" className="space-y-2 rounded-lg border border-[#107c10] bg-[#f1faf1] p-4" data-model-published="">
          <p className="font-medium">
            Published as version {published.version}
            {published.appliedTo.length ? ` on ${list(published.appliedTo.map((c) => c.slug))}` : ""}. Investors see it at their next page load. Download the
            workbook again for the updated results.
          </p>
          {published.failedOn.length ? (
            <div role="alert" className="text-[#a4262c]">
              <p className="font-medium">Not applied to {published.failedOn.length === 1 ? "this campaign" : "these campaigns"}:</p>
              <ul className="list-disc pl-5">
                {published.failedOn.map((c) => (
                  <li key={c.slug || c.name}>
                    {c.slug || c.name}: {c.error}
                  </li>
                ))}
              </ul>
              <p>Use Copy investor setup on that campaign to bring it up to date.</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {checked && !published ? (
        <section aria-label="Changes in the workbook" className="space-y-4 rounded-lg border border-line p-4" data-model-changes={checked.changes.length}>
          <h3 className="text-base font-semibold">
            {checked.changes.length === 0
              ? "No changes: the workbook matches the live model. There is nothing to publish."
              : `${checked.changes.length} ${checked.changes.length === 1 ? "change" : "changes"} from version ${checked.liveVersion}`}
          </h3>
          {checked.stale ? (
            <p role="alert" className="font-medium text-[#a4262c]">
              This workbook was made from version {checked.sourceVersion}, but the live model is now {checked.liveVersion}. The list compares it with the live
              model, so it may undo changes made since. You cannot publish from this workbook. Download a fresh workbook and make your changes again.
            </p>
          ) : null}
          {checked.changes.some((c) => c.unused) ? (
            <p role="status" className="text-amber-700">
              {checked.changes.filter((c) => c.unused).length} of these changes
              are to inputs the case does not use under its current choices, so
              they change no result. Check that the right cells were edited.
            </p>
          ) : null}

          {groups.map((area) => (
            <div key={area}>
              <h4 className="font-medium">{area}</h4>
              <table className="mt-1 w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-line text-fg-mid">
                    <th className="py-1 pr-3 font-medium">Parameter</th>
                    <th className="py-1 pr-3 font-medium">Unit</th>
                    <th className="py-1 pr-3 text-right font-medium">Live</th>
                    <th className="py-1 text-right font-medium">Workbook</th>
                  </tr>
                </thead>
                <tbody>
                  {checked.changes
                    .filter((c) => c.area === area)
                    .map((c) => (
                      <tr
                        key={`${area}-${c.key}`}
                        className="border-b border-line/60"
                      >
                        <td className="py-1 pr-3">
                          {c.name}
                          {c.unused ? (<span className="block text-xs text-amber-700"> {c.unused}. This change has no effect on the results. </span>) : null}
                        </td>
                        <td className="py-1 pr-3 text-fg-mid">{c.unit}</td>
                        <td className="py-1 pr-3 text-right tabular-nums">{num(c.from)}</td>
                        <td className="py-1 text-right font-medium tabular-nums">{num(c.to)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ))}

          {checked.changes.length ? (
            <div className="space-y-3">
              <h4 className="font-medium">Effect on the headline results</h4>
              <div className="grid gap-4 lg:grid-cols-3">
                {checked.impact.map(({ caseId, rows }) => (
                  <table key={caseId} className="w-full border-collapse text-left">
                    <caption className="pb-1 text-left font-medium">{CASE_NAMES[caseId] ?? caseId}</caption>
                    <thead>
                      <tr className="border-b border-line text-fg-mid">
                        <th className="py-1 pr-2 font-medium">Metric</th>
                        <th className="py-1 pr-2 text-right font-medium">Live</th>
                        <th className="py-1 text-right font-medium">New</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.label} className={`border-b border-line/60 ${r.from !== r.to ? "font-medium" : "text-fg-mid"}`}>
                          <td className="py-1 pr-2">{r.label}</td>
                          <td className="py-1 pr-2 text-right tabular-nums">{headline(r.from, r.unit)}</td>
                          <td className="py-1 text-right tabular-nums">{headline(r.to, r.unit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
              </div>
            </div>
          ) : null}

          {checked.changes.length && !checked.stale ? (
            checked.mayPublish && mayPublish ? (
              <div className="space-y-2 border-t border-line pt-3">
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
                  <span>
                    I have reviewed these {checked.changes.length} changes. Publish them as version {checked.nextVersion}, the model investors, the Scenario Lab
                    and Update Pitch Deck use.
                    {alsoTo.length
                      ? ` It also goes to the other open investor ${alsoTo.length === 1 ? "campaign" : "campaigns"}: ${list(alsoTo)}.`
                      : " It applies to this campaign only."}
                  </span>
                </label>
                <button type="button" className={button} disabled={!confirmed || busy !== null} onClick={() => send("publish")}>
                  {busy === "publish" ? "Publishing..." : `Publish version ${checked.nextVersion}`}
                </button>
              </div>
            ) : (
              <p className="border-t border-line pt-3 text-fg-mid">Only a plan approver can publish model changes. Send the workbook to an approver.</p>
            )
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
