"use client";

import { ExhibitView, exhibitIdentity } from "@/components/reports/ExhibitView";
import { exhibitById } from "@/lib/reports/registry";
import type { BuilderAudience, BuilderStage, BuilderWarning } from "@/lib/scenario/builder";
import { catalogEntry } from "@/lib/scenario/catalog";
import type { ReportRun } from "../investor/report-run";

/**
 * "See the impact" (BP-03 task 111): the stage's canonical exhibits in their
 * card variant, from the Builder draft's own engine run, and the stage's
 * warnings in plain language with links to the assumptions that drive them.
 * The panel computes nothing and never changes an input.
 */
export function ImpactPanel({
  uid,
  stage,
  run,
  audience,
  scenarioLabel,
  versionLine,
  warnings,
  onReview,
}: {
  uid: string;
  stage: BuilderStage;
  run: ReportRun;
  audience: BuilderAudience;
  scenarioLabel: string;
  versionLine: string;
  warnings: BuilderWarning[];
  onReview: (key: string) => void;
}) {
  const headingId = `${uid}-impact`;
  // R6 exhibits are staff-only and outside the shared registry (decision M6): never looked up here.
  const exhibits = stage.staffOnly ? [] : stage.impactExhibits.map((id) => exhibitById(id)).filter((e): e is NonNullable<typeof e> => e !== null && e.engine === "investor-v5");
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h3 id={headingId} className="text-fg text-[17px] font-semibold">
        See the impact
      </h3>
      {warnings.length > 0 && (
        <ul className="mt-3 space-y-2">
          {warnings.map((w) => {
            const risk = w.severity === "risk";
            const first = w.keys.find((k) => catalogEntry(k)) ?? w.keys[0];
            return (
              <li
                key={w.id}
                className={`rounded-xl border px-3 py-2.5 text-[14px] ${risk ? "border-[#f1b5ae] bg-[#fdf0ee] text-[#7a1f14]" : "border-[#e8c98f] bg-[#fdf6e7] text-[#6b4a12]"}`}
              >
                <p className="font-semibold">
                  <span className="sr-only">{risk ? "Risk: " : "Warning: "}</span>
                  {w.title}
                </p>
                <p className="mt-0.5 leading-snug">{w.message}</p>
                {first && (
                  <button
                    type="button"
                    onClick={() => onReview(first)}
                    className="mt-1 min-h-11 rounded font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none sm:min-h-0"
                  >
                    Review {catalogEntry(first)?.name.toLowerCase() ?? "the assumption"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {stage.staffOnly ? (
        <p className="text-fg-mid mt-3 rounded-2xl border border-dashed p-4 text-[14px] leading-relaxed">
          {audience === "investor"
            ? "Investment economics are not yet available to investors."
            : "Investment economics are shown in the staff tools. The Builder adds them once the investment terms join the parameter catalog."}
        </p>
      ) : run.result ? (
        <div className="mt-3 space-y-4">
          {exhibits.map((e) => (
            <ExhibitView
              key={e.exhibitId}
              exhibit={e}
              result={run.result}
              variant="card"
              headingLevel={4}
              identity={exhibitIdentity(e, { scenarioLabel, asOf: "Scenario Builder draft", versionLine })}
            />
          ))}
        </div>
      ) : (
        <p role="status" className="mt-3 text-[14px] text-[#b42318]">
          The figures show again once the assumptions can be calculated.
        </p>
      )}
    </section>
  );
}
