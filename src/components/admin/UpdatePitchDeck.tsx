"use client";

import Link from "next/link";
import { useState } from "react";
import { inferSelection, NO_SELECTION } from "@/components/scenario/investor/shell-state";
import type { AxisSet } from "@/lib/scenario/axis-options";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";

type Result = { version: string; snapshotId: string; scenarioLabel: string; slides: number[]; review: string; note?: string };

/**
 * Staff only (owner decision 2026-12-13): stage a new investor deck version
 * from the scenario in the lab preview. Sends the inputs and the scenario-bar
 * selections; the server checks and recalculates them, renders the mapped
 * finance slides and stages the version. Nothing is published here.
 */
export function UpdatePitchDeck({ campaign, axisSet, value }: { campaign: string; axisSet: AxisSet; value: InvestorV5Inputs }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Result | null>(null);

  async function run() {
    setBusy(true);
    setError("");
    setDone(null);
    try {
      const selection = inferSelection(axisSet, value as unknown as Record<string, number>, NO_SELECTION, "staff");
      const res = await fetch(`/api/admin/reports/deck?campaign=${encodeURIComponent(campaign)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputs: value, selection }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<Result> & { error?: string };
      if (!res.ok) throw new Error(body.error || "The deck was not updated.");
      setDone(body as Result);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Update Pitch Deck" className="space-y-2 rounded-lg border border-line p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Updating the deck..." : "Update Pitch Deck"}
        </button>
        <p className="text-fg-mid">
          Stages a new deck version whose mapped finance slides show this scenario. Investors keep the published deck until an approver publishes it.
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-[#8b2525]">
          {error}
        </p>
      ) : null}
      {done ? (
        <p role="status">
          Staged version <span className="font-mono">{done.version}</span> from snapshot <span className="font-mono">{done.snapshotId}</span> ({done.scenarioLabel}),
          updating {done.slides.length === 1 ? "slide" : "slides"} {done.slides.join(", ")}. It is not published.{done.note ?? ""}{" "}
          <Link href={done.review} className="underline">
            Review and publish
          </Link>
        </p>
      ) : null}
    </section>
  );
}
