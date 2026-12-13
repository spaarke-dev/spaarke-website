"use client";
/**
 * Analysis readiness by report (BP-03 task 112): one row per report from
 * `reportReadiness`, with a Revise link to the stage of each input that
 * blocks it. Reads the Builder's verdicts only; it computes nothing.
 */
import { createElement } from "react";
import { catalogEntry } from "@/lib/scenario/catalog";
import { stageOfKey, type ReadinessStatus, type ReportReadiness } from "@/lib/scenario/builder";

export type ReadinessProps = {
  /** The verdicts, in report order (`reportReadiness(inputs, audience)`). */
  rows: readonly ReportReadiness[];
  /** Opens a stage with one input focused. */
  onRevise: (stage: number, key?: string) => void;
  /** Heading level of the list's title. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** Shown under the title. */
  intro?: string;
  id?: string;
};

export const READINESS_LABELS: Record<ReadinessStatus, string> = {
  ready: "Ready",
  invalid: "Invalid inputs",
  "terms-required": "Terms required",
  unavailable: "Not yet available",
};

const STATUS_STYLE: Record<ReadinessStatus, string> = {
  ready: "border-[#1f7a4d]/35 bg-[#eef7f1] text-[#14573a]",
  invalid: "border-[#8b2525]/35 bg-[#fdf3f3] text-[#8b2525]",
  "terms-required": "border-[#b45309]/40 bg-[#fdf6e7] text-[#7a3a06]",
  unavailable: "border-line bg-[#f6f6f4] text-fg-mid",
};

const NOTES: Partial<Record<ReadinessStatus, string>> = {
  "terms-required": "Enter investment terms to see enterprise value, ownership and proceeds.",
  unavailable: "Released separately; no value, multiple or terms are shown until then.",
};

export const reviseLinkClass =
  "font-medium text-[#2f4fb8] underline underline-offset-2 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] rounded-sm";

const nameOf = (key: string) => catalogEntry(key)?.name ?? key;

export function Readiness({ rows, onRevise, headingLevel = 3, intro, id = "builder-readiness" }: ReadinessProps) {
  return (
    <section aria-labelledby={id} data-builder-readiness="">
      {createElement(`h${headingLevel}`, { id, className: "text-fg text-[16px] font-semibold leading-snug" }, "Analysis readiness by report")}
      {intro && <p className="text-fg-mid mt-1 text-[13px] leading-relaxed">{intro}</p>}
      <ul className="mt-3 grid gap-2">
        {rows.map((r) => {
          const blocking = [...new Set([...r.invalid, ...r.missing])];
          const label = r.status === "invalid" && r.missing.length && !r.invalid.length && !r.message ? "Missing inputs" : READINESS_LABELS[r.status];
          return (
            <li key={r.reportId} data-report={r.reportId} data-status={r.status} className="border-line rounded-xl border bg-white px-3 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-fg text-[14px] font-medium">{r.title}</span>
                <span className={`rounded-full border px-2 py-0.5 text-[12px] font-medium ${STATUS_STYLE[r.status]}`}>{label}</span>
              </div>
              {NOTES[r.status] && <p className="text-fg-mid mt-1 text-[12px] leading-relaxed">{NOTES[r.status]}</p>}
              {blocking.length > 0 && (
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px]" aria-label={`${r.title}: inputs to revise`}>
                  {blocking.map((k) => {
                    const stage = stageOfKey(k);
                    return (
                      <li key={k} className="flex flex-wrap items-baseline gap-x-1.5">
                        <span className="text-fg">{nameOf(k)}</span>
                        {stage !== undefined && (
                          <button type="button" className={reviseLinkClass} onClick={() => onRevise(stage, k)} aria-label={`Revise ${nameOf(k)}`}>
                            Revise
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
