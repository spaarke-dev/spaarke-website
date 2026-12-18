"use client";

import { useState } from "react";
import { BUTTON, FIELD, useAdminRequest } from "@/components/admin/useAdminRequest";

type Result = {
  from: string;
  sets: { engine: string; version: string }[];
  setsFailed: { engine: string; error: string }[];
  files: string[];
  texts: string[];
};

const SET_NAMES: Record<string, string> = { "investor-v5": "Model (v5)", investor: "Model (v4)", "investor-dilution": "Dilution" };

/**
 * Copy investor setup from another raise campaign (Ralph, 2026-12-17): the
 * model sets, deck, photo, slides and investor texts. Investor-role admins
 * see it; only a plan approver can run it.
 */
export function CopyInvestorSetup({ slug, sources, mayCopy }: { slug: string; sources: { slug: string; name: string; closed: boolean }[]; mayCopy: boolean }) {
  const { send, busy, error } = useAdminRequest();
  const [from, setFrom] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  if (!sources.length) return <p className="text-sm text-fg-mid">There is no other investor campaign to copy from.</p>;

  async function run() {
    if (!from) return;
    const ok = window.confirm(
      `Copy the investor setup from ${from} into ${slug}? This replaces the model sets, deck, photo, slides and investor texts here. Members, releases and scenarios are not touched.`,
    );
    if (!ok) return;
    setResult(null);
    const data = await send<Result & { ok: true }>(`/api/admin/campaigns/${encodeURIComponent(slug)}/investor-setup`, "POST", { from });
    if (data) setResult(data);
  }

  const slides = result ? result.files.filter((f) => f.startsWith("slides/")).length : 0;

  return (
    <div className="space-y-3 text-sm" data-copy-investor-setup="">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="block font-medium">Copy investor setup from</span>
          <select className={`${FIELD} mt-1 min-w-64`} value={from} onChange={(e) => setFrom(e.target.value)} disabled={busy || !mayCopy}>
            <option value="">Choose a campaign</option>
            {sources.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name} ({s.slug}){s.closed ? ", closed" : ""}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={BUTTON} disabled={!from || busy || !mayCopy} onClick={() => void run()}>
          {busy ? "Copying..." : "Copy investor setup"}
        </button>
      </div>
      {!mayCopy ? <p className="text-fg-mid">Only a plan approver can copy the investor setup.</p> : null}
      {error ? (
        <p role="alert" className="text-[#c42b1c]">
          {error}
        </p>
      ) : null}
      {result ? (
        <div role="status" className="space-y-1 rounded-lg border border-[#107c10] bg-[#f1faf1] p-4" data-copy-result="">
          <p className="font-medium">Copied from {result.from}.</p>
          <ul className="list-disc pl-5">
            <li>
              Sets:{" "}
              {result.sets.length ? result.sets.map((s) => `${SET_NAMES[s.engine] ?? s.engine} version ${s.version}`).join(", ") : "none on the source campaign"}
            </li>
            <li>
              Files: {result.files.length} ({result.files.filter((f) => !f.startsWith("slides/")).join(", ") || "no deck or photo"}
              {slides ? `, ${slides} slide files` : ", no slides"})
            </li>
            <li>Texts: {result.texts.length}</li>
          </ul>
          {result.setsFailed.length ? (
            <div role="alert" className="text-[#a4262c]">
              <p className="font-medium">Not copied:</p>
              <ul className="list-disc pl-5">
                {result.setsFailed.map((s) => (
                  <li key={s.engine}>
                    {SET_NAMES[s.engine] ?? s.engine}: {s.error}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
