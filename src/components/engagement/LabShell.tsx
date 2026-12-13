"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { AXIS_LABELS, type AxisChoice, type PendingAxisChange, type Selection } from "@/components/scenario/investor/shell-state";
import type { ReportDef } from "@/lib/reports/types";
import type { OptionAxis } from "@/lib/scenario/catalog";

/**
 * The Scenario Lab shell above the models (BP-03 task 034): the scenario bar
 * (firm profile, business scenario, investment case), the inline question
 * when an axis change would replace the investor's own values, the report
 * selector and the selected report: its screen (`view`, the ReportView of
 * task 035) when the host passes one, otherwise its heading alone.
 * Presentational: InvestorLabWorkspace owns the state and shell-state.ts the
 * logic. No figures of its own.
 */
export function LabShell({
  choices,
  selection,
  locked,
  onAxis,
  pending,
  pendingRef,
  onAnswer,
  reports,
  report,
  onReport,
  view,
  modelsId,
}: {
  /** The axes with options this viewer may choose; an axis without any is not passed. */
  choices: AxisChoice[];
  selection: Selection;
  /** A change from the assistant is under review: the selects wait. */
  locked: boolean;
  onAxis: (axis: OptionAxis, id: string | null) => void;
  /** An axis change waiting for keep or replace, with the new option's label. */
  pending: (PendingAxisChange & { label: string }) | null;
  pendingRef?: RefObject<HTMLDivElement | null>;
  onAnswer: (choice: "keep" | "replace" | "cancel") => void;
  reports: ReportDef[];
  report: ReportDef;
  onReport: (id: string) => void;
  /** The selected report's screen (task 035); without it the report's heading and a note show. */
  view?: ReactNode;
  /** An id on the shell's end, just above the evidence models, for "open the model" to scroll to. */
  modelsId?: string;
}) {
  const uid = useId();
  return (
    <div className="mb-6 grid gap-5 print:hidden">
      {choices.length > 0 && (
        <div role="group" aria-label="Scenario" className="flex flex-wrap items-end gap-3">
          {choices.map((c) => (
            <label key={c.axis} className="grid min-w-[11rem] flex-1 gap-1 text-[13px] font-medium sm:flex-none">
              {c.label}
              <select
                value={selection[c.axis] ?? ""}
                disabled={locked}
                onChange={(e) => onAxis(c.axis, e.target.value === "" ? null : e.target.value)}
                className="border-line-strong min-h-10 rounded-xl border bg-white px-3 text-[14px] font-normal focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
              >
                <option value="">Not selected</option>
                {c.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {pending && (
        <div
          ref={pendingRef}
          tabIndex={-1}
          role="group"
          aria-labelledby={`${uid}-axis-h`}
          aria-describedby={`${uid}-axis-d`}
          onKeyDown={(e) => {
            if (e.key === "Escape") onAnswer("cancel");
          }}
          className="border-line rounded-2xl border bg-[#f6f6f4] px-5 py-4 focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
        >
          <h2 id={`${uid}-axis-h`} className="text-[16px] font-semibold tracking-tight">
            Change the {AXIS_LABELS[pending.axis].toLowerCase()} to &ldquo;{pending.label}&rdquo;?
          </h2>
          <p id={`${uid}-axis-d`} className="text-fg-mid mt-1 text-[15px] leading-relaxed">
            You changed {pending.names.length === 1 ? "this assumption" : `these ${pending.names.length} assumptions`}, which the{" "}
            {AXIS_LABELS[pending.axis].toLowerCase()} sets. Keep your values, or replace them with the new selection&rsquo;s.
          </p>
          <ul className="mt-2 list-disc pl-5 text-[15px]">
            {pending.names.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAnswer("keep")}
              className="min-h-10 rounded-full bg-[#4060DC] px-4 text-[14px] font-medium text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Keep my values
            </button>
            <button
              type="button"
              onClick={() => onAnswer("replace")}
              className="min-h-10 rounded-full border border-black bg-white px-4 text-[14px] font-medium hover:bg-black hover:text-white focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Replace them
            </button>
            <button type="button" onClick={() => onAnswer("cancel")} className="text-fg-mid min-h-10 px-2 text-[14px] underline">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div role="group" aria-label="Reports" className="flex flex-wrap gap-2">
        {reports.map((r) => (
          <button
            key={r.reportId}
            type="button"
            aria-pressed={r.reportId === report.reportId}
            onClick={() => onReport(r.reportId)}
            className={`min-h-10 rounded-full border px-4 text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none ${
              r.reportId === report.reportId ? "border-black bg-black text-white" : "border-line-strong bg-white hover:border-black"
            }`}
          >
            {r.title}
          </button>
        ))}
      </div>

      {view ?? (
        <section aria-labelledby={`${uid}-report-h`} data-report={report.reportId}>
          <h2 id={`${uid}-report-h`} className="text-[22px] font-semibold tracking-tight">
            {report.title}
          </h2>
          <p className="mt-1 text-[17px] font-medium">{report.question}</p>
          <p className="text-fg-mid mt-1 max-w-3xl text-[15px] leading-relaxed">{report.description}</p>
          {/* Without a report screen (the earlier model edition), the report's models are below. */}
          <div data-exhibits={report.exhibits.join(" ")} className="border-line-strong text-fg-mid mt-4 rounded-2xl border border-dashed px-5 py-6 text-[14px]">
            {report.evidence.length > 0
              ? "This report’s charts and key figures show with the current model. The models behind it are below."
              : "This report’s charts and key figures show with the current model."}
          </div>
          {report.evidence.length > 0 && (
            <p className="text-fg-mid mt-4 text-[13px] font-medium tracking-wide uppercase">
              Evidence: {report.evidence.length === 1 ? "the model" : `${report.evidence.length} models`} behind this report
            </p>
          )}
        </section>
      )}
      {modelsId && <div id={modelsId} className="-mt-5 scroll-mt-24" />}
    </div>
  );
}
