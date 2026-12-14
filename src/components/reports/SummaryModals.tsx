"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { Unit } from "@/lib/reports/types";
import { ChartTable } from "./SummaryChartTable";
import { SvgChart, type ChartMarker, type ChartReference, type ChartSeries } from "./SvgChart";

/**
 * The executive summary's two modals (Ralph's UAT, 2026-12-14): a chart shown
 * larger with its values, and the Financial Metrics & Supporting Reports
 * table. Client only; the print never renders them. Built like ArticleModal:
 * a native modal dialog (showModal), so the page behind is inert and focus
 * stays inside; Escape, the close button or a click on the backdrop close it,
 * and focus returns to the button that opened it. Mounted only while open.
 */

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2";
const ICON_BUTTON = `text-fg-mid inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-[#eef2f7] hover:text-black ${FOCUS}`;

function ModalDialog({ title, onClose, wide = false, children }: { title: string; onClose: (returnFocus: boolean) => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, []);
  const click = (e: MouseEvent<HTMLDialogElement>) => {
    // The backdrop: a click on the dialog box itself, outside its content.
    if (e.target === e.currentTarget) return onClose(true);
    // A link inside (a report) has navigated: close without pulling focus back.
    if ((e.target as Element).closest?.("a[href]")) onClose(false);
  };
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault();
        onClose(true);
      }}
      onClick={click}
      className={`text-fg m-auto max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] overflow-hidden rounded-2xl bg-white p-0 backdrop:bg-[rgba(5,8,20,0.6)] ${wide ? "max-w-[1040px]" : "max-w-[880px]"}`}
    >
      <div className="flex max-h-[calc(100dvh-24px)] flex-col">
        <div className="border-line flex items-start justify-between gap-4 border-b px-4 py-3 md:px-6">
          <h2 id={titleId} className="text-fg pt-1 text-[17px] leading-snug font-semibold">
            {title}
          </h2>
          <button type="button" onClick={() => onClose(true)} aria-label="Close" autoFocus className={`text-fg flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-[rgba(10,10,10,0.06)] ${FOCUS}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-5">{children}</div>
      </div>
    </dialog>
  );
}

/** Open state and focus return for a modal opened by one button: the button that opened it, or null when closed. */
function useModal() {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const openFrom = (e: MouseEvent<HTMLButtonElement>) => setTrigger(e.currentTarget);
  const close = (returnFocus: boolean) => {
    const t = trigger;
    setTrigger(null);
    if (returnFocus && t) requestAnimationFrame(() => t.focus());
  };
  return { open: trigger !== null, openFrom, close };
}

export type ExpandableChart = {
  title: string;
  label: string;
  periods: string[];
  series: ChartSeries[];
  unit: Unit;
  references?: ChartReference[];
  markers?: ChartMarker[];
  description?: string;
};

/** The expand button at the top right of a summary chart, and the modal with the same chart drawn larger and its values. */
export function ChartExpand({ chart }: { chart: ExpandableChart }) {
  const m = useModal();
  return (
    <>
      <button type="button" onClick={m.openFrom} aria-label={`Expand chart: ${chart.title}`} aria-haspopup="dialog" className={`${ICON_BUTTON} absolute -top-1.5 right-0`} data-chart-expand="">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6" />
        </svg>
      </button>
      {m.open && (
        <ModalDialog title={chart.title} onClose={m.close} wide>
          <ExpandedChart chart={chart} />
        </ModalDialog>
      )}
    </>
  );
}

/** The expanded chart's body: the chart drawn larger with data labels at its values, then the values table. */
export function ExpandedChart({ chart }: { chart: ExpandableChart }) {
  return (
    <>
      <SvgChart
        label={chart.label}
        periods={chart.periods}
        series={chart.series}
        unit={chart.unit}
        zeroLine
        references={chart.references}
        markers={chart.markers}
        description={chart.description}
        dataLabels
      />
      <div className="mt-5 overflow-x-auto" role="region" aria-label={`Values: ${chart.title}`} tabIndex={0}>
        <ChartTable caption={chart.title} periods={chart.periods} series={chart.series} unit={chart.unit} visible />
      </div>
    </>
  );
}

export const METRICS_TITLE = "Financial Metrics & Supporting Reports";

/** The list button at the top right of the summary header, and the modal with the headline table and the supporting reports. */
export function MetricsButton({ children }: { children: ReactNode }) {
  const m = useModal();
  return (
    <>
      <button
        type="button"
        onClick={m.openFrom}
        aria-label="Financial metrics and supporting reports"
        aria-haspopup="dialog"
        className={`${ICON_BUTTON} h-10 w-10 border-line border bg-white`}
        data-metrics-open=""
      >
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M7 5h10M7 10h10M7 15h10" />
          <circle cx="3.5" cy="5" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="3.5" cy="10" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="3.5" cy="15" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {m.open && (
        <ModalDialog title={METRICS_TITLE} onClose={m.close}>
          {children}
        </ModalDialog>
      )}
    </>
  );
}
