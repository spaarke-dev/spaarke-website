import { createElement, type MouseEvent, type ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { Audience, ExhibitDef, ReportTarget, Unit } from "@/lib/reports/types";
import {
  approxK,
  approxSig,
  capitalConclusion,
  capitalDistinction,
  executiveOverview,
  exhibitDescriptions,
  exhibitHeadlines,
  monthShort,
  troughWindow,
  unitEconomicsDetail,
} from "@/lib/reports/executive-overview";
import type { OverviewTone } from "@/lib/reports/executive-overview";
import { SUMMARY_NARRATIVE, SUMMARY_NARRATIVE_VERSION } from "@/lib/reports/summary-narrative";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { memberFeeBridge } from "@/lib/reports/exhibits/member-fee-bridge";
import { memberValueCapture } from "@/lib/reports/exhibits/member-value-capture";
import { msoMaturity } from "@/lib/reports/exhibits/mso-maturity";
import { scaleOperatingLeverage } from "@/lib/reports/exhibits/scale-operating-leverage";
import {
  dataTarget,
  SUMMARY_SOURCES,
  summaryCapital,
  summaryKpis,
  summaryNetwork,
  summaryOperatingLeverage,
  summaryTrajectory,
  summaryUnitEconomics,
  UNIT_ECONOMICS_DETAIL,
  type SummaryLink,
} from "@/lib/reports/exhibits/summary-dashboard";
import { readExhibit, RENDERER_VERSION } from "./ExhibitView";
import { formatUnit, NOT_AVAILABLE } from "./format";
import { SvgChart, type ChartMarker, type ChartReference, type ChartSeries } from "./SvgChart";
import { ChartTable } from "./SummaryChartTable";
import { ChartExpand, METRICS_TITLE, MetricsButton } from "./SummaryModals";

/**
 * R0, the Executive Financial Summary: "From commercial opportunity to
 * enterprise value" (visual refinement of 2026-12-14; page 2 of the design
 * addendum is the assembled layout).
 *
 * Top to bottom: the header card (one generated sentence and four Year 5
 * figures, `summary.kpis`, with a list button that opens Financial Metrics &
 * Supporting Reports, `summary.headlines`, in a modal); 01 Commercial Scale
 * and 02 Financial Performance; 03 Member Value and 04 Firm-MSO Unit
 * Economics; 05 Operating Leverage; 06 Capital & Sustainability; 07
 * Enterprise & Investment Value (R6, staff only). Every exhibit ends with a
 * collapsed "Why this matters": a generated description and the link to its
 * detail report. Every chart has an expand button (a modal with the chart
 * larger and its values). In print the descriptions and the headline table
 * print inline and there are no buttons or links (UAT of 2026-12-14).
 *
 * Computes nothing: every figure is an exhibit selection (a metric or a
 * series of a canonical exhibit), and every headline and sentence is worded
 * from them in lib/reports/executive-overview.ts. Chart geometry, the split
 * bar's widths and the trough window's slice are the only arithmetic. No hooks
 * and no client directive, so it renders in client hosts, Server Components
 * and `react-dom/server` alike; the two modals are client components
 * (SummaryModals.tsx), left out of print.
 */

type R = InvestorV5Outputs;
// The R6 exhibits read the investment module's result; the staff host passes both.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;

export type SummaryDashboardProps = {
  /** The engine's result for the scenario on screen, computed once by the host. */
  result: R;
  /** Who is looking. Only `staff` ever sees block 07's figures; every other audience gets the "not yet available" panel. */
  audience: Audience;
  /** The URL of a drill-down destination (the host's `?report=&tab=&exhibit=` link, which keeps the scenario). */
  hrefFor: (target: ReportTarget) => string;
  /** In-app navigation; when given, a plain click calls it instead of following the link. */
  onNavigate?: (target: ReportTarget) => void;
  /**
   * Staff hosts only: the R6 exhibits (`staffReportExhibits("investment-value")`)
   * and their result (`investmentSource(...)`). Ignored for every audience but
   * staff, so an investor render never shows an R6 value even if passed by mistake.
   */
  staff?: { exhibits: readonly AnyExhibit[]; result: unknown } | null;
  /** Heading level of the dashboard title; blocks sit one level below. Default 3 (under the report's h2). */
  headingLevel?: 2 | 3;
  /** Identity printed once at the foot of the dashboard. */
  identity?: { scenarioLabel: string; asOf: string; versionLine: string; snapshotId?: string };
  /** Print Analysis: static markup with no controls. Links read as plain text, collapsed sections print open or are left out. */
  print?: boolean;
  /**
   * Repeat the Year 5 KPI tiles inside 01 and 02. Off in the composed summary,
   * where the header already shows them (owner spec 4.2); other compositions
   * can turn it on. The standalone reports keep their own tiles either way.
   */
  repeatKpis?: boolean;
};

export const SUMMARY_DASHBOARD_TITLE = "From commercial opportunity to enterprise value";
export const SUMMARY_REPORT_NAME = "Executive Financial Summary";

/** Semantic colors: blue revenue and counts, teal and green profit and margins, gray costs, amber shortfalls, red negatives. */
export const SUMMARY_COLORS = {
  blue: "#2f4bc0",
  blueLight: "#a9b8e8",
  blueDark: "#1b2a6b",
  teal: "#0f8a7a",
  green: "#3d8b37",
  gray: "#8a9099",
  amber: "#b45309",
  red: "#b42318",
} as const;

const frame = "border-line rounded-2xl border bg-white";
const panel = "rounded-xl bg-[#eef2f7]";
const linkClass =
  "font-medium text-[#2f4bc0] underline underline-offset-2 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]";

function H({ level, className, id, children }: { level: number; className: string; id?: string; children: ReactNode }) {
  return createElement(`h${Math.min(6, level)}`, { className, id }, children);
}

const targetKey = (t: ReportTarget) => [t.report, t.tab ?? "analysis", t.exhibit ?? "", t.table ?? ""].join("|");

type Nav = Pick<SummaryDashboardProps, "hrefFor" | "onNavigate" | "print">;

/** A drill-down link: a real href, and in-app navigation on a plain click when the host provides it. Plain text in print. */
function Go({ target, nav, className = linkClass, children, label }: { target: ReportTarget; nav: Nav; className?: string; children: ReactNode; label?: string }) {
  if (nav.print) return <span data-target={targetKey(target)}>{children}</span>;
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!nav.onNavigate || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    nav.onNavigate(target);
  };
  return (
    <a href={nav.hrefFor(target)} onClick={click} data-target={targetKey(target)} aria-label={label} className={className}>
      {children}
    </a>
  );
}

/** Each card's approved "Why this matters" paragraph, by the exhibit it shows. */
const NARRATIVE: Record<string, string> = Object.fromEntries(Object.values(SUMMARY_NARRATIVE).map((n) => [n.exhibitId, n.text]));

/**
 * The exhibit's closing disclosure, "Why this matters" (collapsed by
 * default): the approved paragraph on why the economics matter (the same in
 * every scenario; summary-narrative.ts), then "In this scenario", the
 * generated description of what the card shows, any detail the block adds
 * (04's firm mix and productivity) and the link to its detail report. In
 * print they print as plain text.
 */
function About({ exhibitId, description, detail, links, nav }: { exhibitId: string; description: string; detail?: ReactNode; links: SummaryLink[]; nav: Nav }) {
  const id = `about-${exhibitId.replace(/[^a-z0-9]+/gi, "-")}`;
  const narrative = NARRATIVE[exhibitId];
  const text = (
    <>
      {narrative && (
        <p className="text-fg text-[14px] leading-relaxed" data-exhibit-narrative="">
          {narrative}
        </p>
      )}
      <p className="text-fg-mid text-[13px] leading-relaxed" data-exhibit-description="">
        <span className="text-fg font-semibold">In this scenario: </span>
        {description}
      </p>
    </>
  );
  if (nav.print)
    return (
      <div className="space-y-1" data-exhibit-about="">
        <p className="text-fg text-[13px] font-semibold">Why this matters</p>
        {text}
        {detail}
        {links.length > 0 && (
          <p className="text-fg-mid text-[12px]" data-source-footer="">
            Source: {links.map((l) => l.label).join(" + ")}
          </p>
        )}
      </div>
    );
  return (
    <details className="group" data-exhibit-about="">
      <summary
        aria-controls={id}
        className="text-fg flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-md py-1 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-[#2f4bc0] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Why this matters
      </summary>
      <div id={id} className="mt-1 space-y-2 pb-1">
        {text}
        {detail}
        {links.length > 0 && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" data-source-footer="">
            {links.map((l) => (
              <Go key={targetKey(l.target)} target={l.target} nav={nav} label={`Open the ${l.label} report`}>
                {`Open the ${l.label} report`}
              </Go>
            ))}
          </p>
        )}
      </div>
    </details>
  );
}

/** One exhibit card: the numbered eyebrow, the insight headline, the body and "Why this matters", heights balanced in a row. */
function Card({
  exhibitId,
  eyebrow,
  headline,
  description,
  detail,
  level,
  links = [],
  nav,
  variant = "card",
  className = "",
  children,
}: {
  exhibitId: string;
  eyebrow: string;
  headline: string;
  description: string;
  /** Shown in "Why this matters" after the description. */
  detail?: ReactNode;
  level: number;
  links?: SummaryLink[];
  nav: Nav;
  variant?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`${frame} flex h-full min-w-0 flex-col p-4 md:p-5 ${className}`} data-exhibit={exhibitId} data-variant={variant}>
      <p className="text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">{eyebrow}</p>
      <H level={level} className="text-fg mt-1 text-[18px] leading-snug font-semibold tracking-tight">
        {headline}
      </H>
      <div className="mt-3 flex flex-1 flex-col gap-4">{children}</div>
      <div className="border-line mt-4 border-t pt-2">
        <About exhibitId={exhibitId} description={description} detail={detail} links={links} nav={nav} />
      </div>
    </section>
  );
}

type Tone = "plain" | "positive" | "warning" | "negative";
const TONE_TEXT: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", warning: "text-[#a1560b]", negative: "text-[#b42318]" };

/** A small labeled figure on the light panel. */
function Figure({ id, label, value, tone = "plain", note }: { id?: string; label: string; value: string; tone?: Tone; note?: string }) {
  return (
    <div data-metric={id} className={`${panel} min-w-0 px-3 py-2.5`}>
      <dt className="text-fg text-[13px] leading-snug font-semibold">{label}</dt>
      <dd className={`font-display m-0 mt-1 text-[clamp(18px,1.8vw,24px)] font-semibold break-words tabular-nums tracking-[-0.01em] ${TONE_TEXT[tone]}`}>{value}</dd>
      {note && <dd className="text-fg-mid m-0 mt-0.5 text-[11px]">{note}</dd>}
    </div>
  );
}

function Figures({ children, columns = "grid-cols-2" }: { children: ReactNode; columns?: string }) {
  return <dl className={`m-0 grid gap-2 ${columns}`}>{children}</dl>;
}

type Legend = { label: string; color: string; kind: ChartSeries["kind"] };

/** A compact chart of one unit, with its title, a legend and its values as a table. */
function Chart({
  title,
  periods,
  series,
  unit,
  references,
  markers,
  description,
  range,
  width = 540,
  print,
}: {
  /** About the width the chart renders at on a wide screen, so text matches across the summary. */
  width?: number;
  title: string;
  periods: string[];
  series: ChartSeries[];
  unit: Unit;
  references?: ChartReference[];
  markers?: ChartMarker[];
  description?: string;
  range?: string;
  /** Print: no expand button. */
  print?: boolean;
}) {
  const label = `${title}: ${series.map((s) => s.label).join(", ")}, ${periods[0]} to ${periods[periods.length - 1]}`;
  const legend: Legend[] = series.map((s) => ({ label: s.label, color: s.color ?? SUMMARY_COLORS.blue, kind: s.kind }));
  return (
    <figure className="relative m-0 min-w-0" data-chart={title} data-window={range}>
      <figcaption className={`text-fg text-[13px] leading-snug font-semibold ${print ? "" : "pr-9"}`}>{title}</figcaption>
      {!print && <ChartExpand chart={{ title, label, periods, series, unit, references, markers, description }} />}
      {legend.length > 1 && (
        <ul className="text-fg-mid mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]" aria-hidden="true">
          {legend.map((l) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span className={`inline-block ${l.kind === "bar" ? "h-2 w-2 rounded-[2px]" : "h-[3px] w-3.5 rounded-full"}`} style={{ background: l.color }} />
              {l.label}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1">
        <SvgChart
          label={label}
          periods={periods}
          series={series}
          unit={unit}
          compact
          zeroLine
          references={references}
          markers={markers}
          description={description}
          viewWidth={width}
        />
      </div>
      <ChartTable caption={title} periods={periods} series={series} unit={unit} />
    </figure>
  );
}

// ------------------------------------------------------------ exhibit reads

const metricOf = (e: AnyExhibit, id: string) => {
  const m = e.metrics.find((x) => x.metricId === id);
  if (!m) throw new Error(`${e.exhibitId} has no metric ${id}`);
  return m;
};
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** A metric's value, or null. */
const valueOf = (e: AnyExhibit, id: string, result: unknown): number | null => {
  const v = metricOf(e, id).read(result);
  return finite(v) ? v : null;
};
/** A metric in the exhibit's own format, or its empty text. */
const textOf = (e: AnyExhibit, id: string, result: unknown): string => {
  const m = metricOf(e, id);
  const v = m.read(result);
  return finite(v) ? m.format(v) : (m.empty ?? NOT_AVAILABLE);
};
/** A rounded money figure (~$1.67M), or N/A. */
const approxOf = (e: AnyExhibit, id: string, result: unknown): string => {
  const v = valueOf(e, id, result);
  return v === null ? NOT_AVAILABLE : approxSig(v);
};
/** One series of a canonical exhibit, as drawn: its values unchanged, with a display label and a semantic color. */
function seriesOf(e: AnyExhibit, id: string, result: unknown, style: { label?: string; color: string; negativeColor?: string; kind?: ChartSeries["kind"] }): ChartSeries {
  const s = e.series.find((x) => x.seriesId === id);
  if (!s) throw new Error(`${e.exhibitId} has no series ${id}`);
  return { label: style.label ?? s.label, kind: style.kind ?? s.kind, unit: s.unit, values: s.values(result), color: style.color, negativeColor: style.negativeColor };
}
const toneOf = (v: number | null): Tone => (v !== null && v < 0 ? "negative" : "plain");

// ------------------------------------------------------------------- header

function Header({ result, level, metrics }: { result: R; level: number; metrics?: ReactNode }) {
  const o = executiveOverview(result);
  return (
    <section className={`${frame} p-4 md:p-6`} aria-labelledby="summary-dashboard-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">{SUMMARY_REPORT_NAME}</p>
          <H level={level} id="summary-dashboard-title" className="mt-1 text-[clamp(22px,2.4vw,28px)] leading-tight font-semibold tracking-tight">
            {SUMMARY_DASHBOARD_TITLE}.
          </H>
        </div>
        {metrics}
      </div>
      <p className="text-fg-mid mt-2 max-w-3xl text-[15px] leading-relaxed" data-overview-narrative="">
        {o.narrative}
      </p>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4" data-exhibit="summary.kpis" data-variant="card">
        {o.cards.map((c) => (
          <Figure key={c.id} id={c.id} label={c.label} value={c.value} tone={c.id === "ebitda5" || c.id === "ebitdaMargin5" ? toneOf(valueOf(summaryKpis, c.id, result)) : "plain"} />
        ))}
      </dl>
      <CapitalLine result={result} />
    </section>
  );
}

const CONCLUSION_STYLE: Record<OverviewTone, { text: string; icon: string; path: string }> = {
  good: { text: "text-[#0f6b5f]", icon: "text-[#0f6b5f]", path: "M5 10.5l3.2 3.2L15 7" },
  caution: { text: "text-[#8a4a09]", icon: "text-[#a1560b]", path: "M10 6v5M10 14h.01" },
  risk: { text: "text-[#b42318]", icon: "text-[#b42318]", path: "M10 6v5M10 14h.01" },
};

/** The capital sufficiency conclusion under the KPIs (owner spec 4.4): the engine's assessment in one line, its tone from the outcome. */
function CapitalLine({ result }: { result: R }) {
  const c = capitalConclusion(result);
  const st = CONCLUSION_STYLE[c.tone];
  return (
    <p className={`mt-3 flex items-start gap-2 text-[15px] leading-snug font-semibold ${st.text}`} data-capital-conclusion={c.kind}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className={`mt-0.5 h-4 w-4 shrink-0 ${st.icon}`} fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="10" cy="10" r="8.25" strokeWidth="1.5" />
        <path d={st.path} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{c.text}</span>
    </p>
  );
}

// ------------------------------------------------------------- 01 and 02

function CommercialScale({ result, level, nav, headline, description, repeatKpis }: { result: R; level: number; nav: Nav; headline: string; description: string; repeatKpis: boolean }) {
  const years = summaryNetwork.periods;
  const counts = [
    seriesOf(summaryNetwork, "launches", result, { label: "New launches in year", color: SUMMARY_COLORS.blueLight }),
    seriesOf(summaryNetwork, "live", result, { label: "Operating at year-end", color: SUMMARY_COLORS.blue }),
    seriesOf(summaryNetwork, "fullScope", result, { label: "Fully activated at year-end", color: SUMMARY_COLORS.blueDark }),
  ];
  const revenue = [seriesOf(networkAnnualRevenue, "revenue", result, { label: "Recognized revenue", color: SUMMARY_COLORS.blue })];
  return (
    <Card exhibitId={summaryNetwork.exhibitId} eyebrow="01 / Commercial scale" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[summaryNetwork.exhibitId]} nav={nav}>
      {repeatKpis && (
        <Figures>
          <Figure id="firms5" label="Year 5 operating Firm-MSOs" value={textOf(summaryNetwork, "firms5", result)} />
          <Figure id="revenue5" label="Year 5 recognized revenue" value={textOf(networkAnnualRevenue, "revenue5", result)} />
        </Figures>
      )}
      <div className="grid gap-6" data-charts="">
        <Chart print={nav.print} title="Firm-MSOs (count)" periods={years} series={counts} unit="count" />
        <Chart print={nav.print} title="Recognized revenue ($M)" periods={networkAnnualRevenue.periods} series={revenue} unit="usd" />
      </div>
    </Card>
  );
}

function FinancialPerformance({ result, level, nav, headline, description, repeatKpis }: { result: R; level: number; nav: Nav; headline: string; description: string; repeatKpis: boolean }) {
  const money = [
    seriesOf(summaryTrajectory, "revenue", result, { label: "Revenue", color: SUMMARY_COLORS.blue }),
    seriesOf(summaryTrajectory, "gross", result, { label: "Gross profit", color: SUMMARY_COLORS.teal, negativeColor: SUMMARY_COLORS.red }),
    seriesOf(summaryTrajectory, "ebitda", result, { label: "EBITDA", color: SUMMARY_COLORS.green, negativeColor: SUMMARY_COLORS.red }),
  ];
  const margins = [
    seriesOf(summaryTrajectory, "grossMargin", result, { label: "Gross margin", color: SUMMARY_COLORS.teal }),
    seriesOf(summaryTrajectory, "ebitdaMargin", result, { label: "EBITDA margin", color: SUMMARY_COLORS.green }),
  ];
  return (
    <Card exhibitId={summaryTrajectory.exhibitId} eyebrow="02 / Financial performance" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[summaryTrajectory.exhibitId]} nav={nav}>
      {repeatKpis && (
        <Figures>
          <Figure id="ebitda5" label="Y5 operating EBITDA" value={textOf(summaryTrajectory, "ebitda5", result)} tone={toneOf(valueOf(summaryTrajectory, "ebitda5", result))} />
          <Figure id="ebitdaMargin5" label="Y5 EBITDA margin" value={textOf(summaryTrajectory, "ebitdaMargin5", result)} tone={toneOf(valueOf(summaryTrajectory, "ebitdaMargin5", result))} />
        </Figures>
      )}
      <div className="grid gap-6" data-charts="">
        <Chart print={nav.print} title="Revenue / gross profit / EBITDA ($M)" periods={summaryTrajectory.periods} series={money} unit="usd" />
        <Chart print={nav.print} title="Margin trend (%)" periods={summaryTrajectory.periods} series={margins} unit="percent" width={540} />
      </div>
    </Card>
  );
}

// ------------------------------------------------------------- 03 and 04

const DIVIDEND = [
  { title: "Scale", text: "Grow without proportional cost." },
  { title: "Compete", text: "Offer technology-led services." },
  { title: "Earn", text: "Improve service economics." },
];

function MemberValue({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const vcp = valueOf(memberValueCapture, "vcpYear1", result);
  return (
    <Card exhibitId={memberValueCapture.exhibitId} eyebrow="03 / Member value" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[memberValueCapture.exhibitId]} nav={nav}>
      <Figures>
        <Figure id="fee" label="Annual contracted fee" value={approxOf(memberFeeBridge, "fee", result)} note="Year 1" />
        <Figure id="vcpYear1" label="Value Capture Premium" value={approxOf(memberValueCapture, "vcpYear1", result)} tone={toneOf(vcp)} note="Year 1, analysis, not revenue" />
      </Figures>
      <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 min-[420px]:grid-cols-3" aria-label="The Capability Dividend">
        {DIVIDEND.map((d) => (
          <li key={d.title} className="border-line rounded-xl border bg-white px-3 py-2.5">
            <p className="text-[14px] font-semibold text-[#2f4bc0]">{d.title}</p>
            <p className="text-fg-mid mt-0.5 text-[13px] leading-snug">{d.text}</p>
          </li>
        ))}
      </ul>
      <p className="text-fg-mid text-[12px]">Premium is part of the fee, not incremental group revenue.</p>
    </Card>
  );
}

/** The Year 1 fee split into delivery cost and gross margin; a cost above the fee draws a red overhang labeled a gross loss. Widths are display geometry. */
function SplitBar({ fee, cost, costShare, margin }: { fee: number | null; cost: number | null; costShare: string; margin: string }) {
  if (fee === null || cost === null || fee <= 0) return <p className="text-fg-mid text-[13px]">No Year 1 fee, so no fee split is defined.</p>;
  const loss = cost > fee;
  const whole = Math.max(fee, cost);
  const feeWidth = (fee / whole) * 100;
  const costWidth = (Math.min(cost, fee) / whole) * 100;
  return (
    <div data-split-bar={loss ? "loss" : "profit"}>
      <div
        className="flex h-6 w-full overflow-hidden rounded-md"
        role="img"
        aria-label={loss ? `Delivery cost exceeds the contracted fee: delivery cost is ${costShare} of the fee, a gross loss` : `Delivery cost ${costShare} and gross margin ${margin} of the contracted fee`}
      >
        <span className="h-full" style={{ width: `${costWidth}%`, background: SUMMARY_COLORS.gray }} />
        {loss ? (
          <span className="h-full" style={{ width: `${100 - feeWidth}%`, background: SUMMARY_COLORS.red }} />
        ) : (
          <span className="h-full" style={{ width: `${100 - costWidth}%`, background: SUMMARY_COLORS.teal }} />
        )}
      </div>
      <p className="text-fg-mid mt-1 flex flex-wrap justify-between gap-x-4 text-[12px]" aria-hidden="true">
        <span>Delivery costs {costShare}</span>
        {loss ? <span className="font-medium text-[#b42318]">Gross loss {margin}</span> : <span className="font-medium text-[#0f6b5f]">Gross margin {margin}</span>}
      </p>
    </div>
  );
}

function UnitEconomics({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const gross = valueOf(summaryUnitEconomics, "msoGross", result);
  const change = valueOf(summaryUnitEconomics, "msoMarginChange", result);
  // Firm mix, productivity and cost retirement: the exhibit's own sentences, then the detail exhibits (on screen, links).
  const detail = (
    <div className="text-fg-mid space-y-1 text-[13px] leading-relaxed" data-unit-detail="">
      <ul className="m-0 list-disc space-y-0.5 pl-5">
        {unitEconomicsDetail(result).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <span>More detail:</span>
        {UNIT_ECONOMICS_DETAIL.map((l, i) => (
          <Go key={targetKey(l.target)} target={l.target} nav={nav}>
            {nav.print && i < UNIT_ECONOMICS_DETAIL.length - 1 ? `${l.label},` : l.label}
          </Go>
        ))}
      </p>
    </div>
  );
  return (
    <Card
      exhibitId={summaryUnitEconomics.exhibitId}
      eyebrow="04 / Firm-MSO unit economics"
      headline={headline}
      description={description}
      detail={detail}
      level={level}
      links={SUMMARY_SOURCES[summaryUnitEconomics.exhibitId]}
      nav={nav}
    >
      <Figures>
        <Figure id="msoCost1" label="Y1 delivery expenditure" value={approxOf(summaryUnitEconomics, "msoCost1", result)} />
        <Figure id="msoGross" label={gross !== null && gross < 0 ? "Y1 gross loss" : "Y1 gross profit"} value={approxOf(summaryUnitEconomics, "msoGross", result)} tone={gross !== null && gross < 0 ? "negative" : "positive"} />
      </Figures>
      <SplitBar
        fee={valueOf(summaryUnitEconomics, "msoFee1", result)}
        cost={valueOf(summaryUnitEconomics, "msoCost1", result)}
        costShare={textOf(summaryUnitEconomics, "msoCostShare1", result)}
        margin={textOf(summaryUnitEconomics, "msoMargin1", result)}
      />
      <div className={`${panel} px-3 py-2.5`} data-margin-path="">
        <p className="text-fg text-[15px] font-semibold tabular-nums">
          Y1 {textOf(summaryUnitEconomics, "msoMargin1", result)} <span className="text-fg-mid font-normal">to</span> Y5 {textOf(summaryUnitEconomics, "msoMargin5", result)}{" "}
          <span className="text-fg-mid text-[12px] font-normal">(target)</span>
        </p>
        <p className={`mt-0.5 text-[13px] ${change !== null && change < 0 ? "text-[#b42318]" : "text-fg-mid"}`}>
          {textOf(summaryUnitEconomics, "msoMarginChange", result)} <span aria-hidden="true">/</span> subject to Managed Capability Assurance
        </p>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------- 05

function OperatingLeverage({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const firm = [
    { ...seriesOf(msoMaturity, "fee", result, { label: "Contracted fee", color: SUMMARY_COLORS.blue, kind: "line" }), unit: "usd" as const },
    { ...seriesOf(msoMaturity, "cost", result, { label: "Delivery cost", color: SUMMARY_COLORS.gray, kind: "line" }), unit: "usd" as const },
  ];
  const network = [
    seriesOf(scaleOperatingLeverage, "gross", result, { label: "Network gross profit", color: SUMMARY_COLORS.teal, kind: "line" }),
    seriesOf(scaleOperatingLeverage, "central", result, { label: "Central operating expense", color: SUMMARY_COLORS.gray, kind: "line" }),
  ];
  return (
    <Card
      exhibitId={summaryOperatingLeverage.exhibitId}
      eyebrow="05 / Operating leverage"
      headline={headline} description={description}
      level={level}
      links={SUMMARY_SOURCES[summaryOperatingLeverage.exhibitId]}
      nav={nav}
    >
      <div className="grid gap-6" data-charts="">
        <div className={`${panel} min-w-0 space-y-2 p-3`}>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#2f4bc0] uppercase">Firm-MSO level</p>
          <Chart print={nav.print} title="Fee versus delivery cost ($M per representative firm)" periods={msoMaturity.periods} series={firm} unit="usd" width={nav.print ? 1060 : HALF_WIDTH} />
          <p className="text-fg-mid text-[12px] tabular-nums">
            Gross margin Y1 {textOf(msoMaturity, "msoMargin1", result)}, Y5 {textOf(msoMaturity, "msoMargin5", result)} (Years 2 to 5 are targets)
          </p>
        </div>
        <div className={`${panel} min-w-0 space-y-2 p-3`}>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#2f4bc0] uppercase">Enterprise level</p>
          <Chart print={nav.print} title="Network gross profit versus central operating expense ($M)" periods={scaleOperatingLeverage.periods} series={network} unit="usd" width={nav.print ? 1060 : HALF_WIDTH} />
          <p className="text-fg-mid text-[12px] tabular-nums">
            Y5 delivery margin {textOf(summaryOperatingLeverage, "margin5", result)}; Y5 central expense {textOf(summaryOperatingLeverage, "centralShare5", result)} of revenue
          </p>
        </div>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------- 06

function CapitalSustainability({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const cash = seriesOf(summaryCapital, "cash", result, { label: "Cash balance", color: SUMMARY_COLORS.blue, kind: "line" });
  const months = summaryCapital.periods;
  const minimum = valueOf(summaryCapital, "minimumLiquidity", result);
  const firstNegative = valueOf(summaryCapital, "firstNegativeMonth", result);
  const troughMonth = valueOf(summaryCapital, "troughMonth", result);
  const sustained = valueOf(summaryCapital, "sustainedMonth", result);
  const gapZero = valueOf(summaryCapital, "gapToZero", result);

  const references: ChartReference[] = [{ value: 0, label: "$0" }];
  if (minimum !== null && minimum > 0) references.push({ value: minimum, label: `Minimum liquidity ${textOf(summaryCapital, "minimumLiquidity", result)}`, tone: "warning" });
  const markers: ChartMarker[] = [];
  if (firstNegative !== null) markers.push({ index: firstNegative - 1, label: `First negative M${firstNegative}`, tone: "risk" });
  if (troughMonth !== null) markers.push({ index: troughMonth - 1, label: `Trough M${troughMonth}`, tone: "caution" });
  if (sustained !== null) markers.push({ index: sustained - 1, label: `Sustained M${sustained}`, tone: "good" });

  const w = troughWindow(troughMonth ?? 1, months.length);
  const zoom: ChartSeries = { ...cash, values: cash.values.slice(w.start - 1, w.end) };
  const zoomMarkers = markers.filter((m) => m.index >= w.start - 1 && m.index <= w.end - 1).map((m) => ({ ...m, index: m.index - (w.start - 1) }));
  const describe = (scope: string) =>
    `${scope} with the $0 line${references.length > 1 ? " and the minimum liquidity line" : ""}. ${
      firstNegative !== null ? `Cash first falls below zero in month ${firstNegative}.` : "Cash never falls below zero."
    } Lowest balance ${textOf(summaryCapital, "trough", result)} in month ${troughMonth ?? NOT_AVAILABLE}. ${
      sustained !== null ? `Monthly cash flow stays positive from month ${sustained}.` : "Monthly cash flow does not turn sustainably positive within 60 months."
    }`;

  return (
    <Card exhibitId={summaryCapital.exhibitId} eyebrow="06 / Capital & sustainability" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[summaryCapital.exhibitId]} nav={nav}>
      <Figures columns="grid-cols-2">
        <Figure id="capitalSelected" label="Selected funding" value={textOf(summaryCapital, "capitalSelected", result)} />
        <Figure id="gapToZeroHeadline" label="Funding gap to zero" value={gapZero !== null && gapZero > 0 ? approxK(gapZero) : "None"} tone={gapZero !== null && gapZero > 0 ? "warning" : "plain"} />
        <Figure id="firstNegativeMonth" label="First negative cash" value={monthShort(firstNegative, "None")} tone={firstNegative !== null ? "negative" : "plain"} />
        <Figure id="sustainedMonth" label="Sustained positive cash flow" value={monthShort(sustained, "Not within 60 months")} tone={sustained !== null ? "positive" : "negative"} />
      </Figures>
      <div className="grid gap-6" data-charts="">
        <div className={`${panel} min-w-0 p-3`} data-cash-chart="full">
          <Chart print={nav.print} title="Full 60-month cash trajectory" periods={months} series={[cash]} unit="usd" references={references} markers={markers} description={describe("Monthly cash balance over 60 months")} range={`1-${months.length}`} width={nav.print ? 1060 : HALF_WIDTH} />
        </div>
        <div className={`${panel} min-w-0 p-3`} data-cash-chart="trough">
          <Chart print={nav.print}
            title="Liquidity trough | magnified"
            periods={months.slice(w.start - 1, w.end)}
            series={[zoom]}
            unit="usd"
            references={references}
            markers={zoomMarkers}
            description={describe(`Monthly cash balance, months ${w.start} to ${w.end}, around the trough`)}
            range={`${w.start}-${w.end}`}
            width={nav.print ? 1060 : HALF_WIDTH}
          />
        </div>
      </div>
      <p className="text-fg-mid text-[13px] leading-relaxed" data-capital-distinction="">
        {capitalDistinction(result)}
      </p>
    </Card>
  );
}

/** A chart's drawing width when it shares the row with another block (05 and 06 on screen). */
const HALF_WIDTH = 640;

// ------------------------------------------------------------------- 07

const VALUATION_ID = "investment.valuation-matrix";

/** Block 07: R6 figures for staff when the host passes them; for every other audience the same frame with a labeled panel, never a figure. */
function InvestmentValue({ audience, staff, level, nav, headline, description }: { audience: Audience; staff: SummaryDashboardProps["staff"]; level: number; nav: Nav; headline: string; description: string }) {
  const eyebrow = "07 / Enterprise & investment value";
  // Until valuation is released to investors the block is left out, on screen and on paper (Ralph's UAT, 2026-12-14).
  if (audience !== "staff") return null;
  const exhibits = staff?.exhibits ?? [];
  const matrix = exhibits.find((e) => e.exhibitId === VALUATION_ID);
  const links = SUMMARY_SOURCES["summary.investment"];
  if (!matrix || staff?.result === undefined) {
    return (
      <Card exhibitId="summary.investment" eyebrow={`${eyebrow} (staff only)`} headline={headline} description={description} level={level} links={links} nav={nav}>
        <p className={`${panel} text-fg-mid px-3 py-2.5 text-[14px]`}>Not computed for this view. Open the Enterprise &amp; Investment Value report to see the valuation and ownership exhibits.</p>
      </Card>
    );
  }
  const result = staff.result;
  // The multiples and enterprise values as the valuation matrix selects them (its scenario row), never restated here.
  const multiples = matrix.table.rows(result)[0]?.cells ?? [];
  const values = matrix.series.find((s) => s.seriesId === "evScenario")?.values(result) ?? [];
  const middle = Math.floor(multiples.length / 2);
  const more = (
    <div className="mt-2 grid gap-3 lg:grid-cols-2">
      {exhibits.map((e) => {
        const read = readExhibit(e, result);
        return (
          <div key={e.exhibitId} data-exhibit={e.exhibitId} data-variant="card" className="min-w-0 space-y-2">
            <p className="text-fg text-[14px] font-semibold">{e.title}</p>
            <dl className="m-0 grid grid-cols-2 gap-2">
              {read.metrics.map((m) => (
                <Figure key={m.id} id={m.id} label={m.label} value={m.text} />
              ))}
            </dl>
          </div>
        );
      })}
    </div>
  );
  return (
    <Card exhibitId="summary.investment" eyebrow={`${eyebrow} (staff only)`} headline={headline} description={description} level={level} links={links} nav={nav}>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <div className={`${panel} px-3 py-2.5`}>
          <p className="text-fg text-[13px] font-semibold">Year 5 operating EBITDA</p>
          <p className="font-display mt-1 text-[clamp(20px,2vw,26px)] font-semibold tabular-nums">{textOf(matrix, "ebitda", result)}</p>
          <p className="text-fg-mid mt-1 text-[12px]">Illustrative EV = EBITDA x multiple</p>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-3" data-valuation-tiles="">
          {multiples.map((m, i) => (
            <div key={i} data-multiple={String(m)} className={`min-w-0 rounded-xl px-3 py-2.5 ${i === middle ? "border-2 border-[#2f4bc0] bg-white" : panel}`}>
              <dt className="text-fg text-[13px] font-semibold">{typeof m === "number" ? formatUnit("multiple", m) : String(m ?? NOT_AVAILABLE)} EBITDA</dt>
              <dd className="font-display m-0 mt-1 text-[18px] font-semibold tabular-nums">{formatUnit("usd", values[i] ?? null)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="text-fg-mid text-[12px]">Hypothetical multiples only; not market evidence, forecast or investor proceeds.</p>
      {nav.print ? (
        more
      ) : (
        <details>
          <summary className="text-fg min-h-8 cursor-pointer py-1 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">More valuation and ownership measures</summary>
          {more}
        </details>
      )}
    </Card>
  );
}

// -------------------------------------------------------- headline table

/**
 * The headline table, `summary.headlines`, each measure linked to its report,
 * then the supporting reports. On screen it opens from the header's list
 * button in a modal (whose title heads it); in print it follows the exhibits.
 */
export function FinancialMetrics({ result, audience, level, nav }: { result: R; audience: Audience; level: number; nav: Nav }) {
  const reports = INVESTOR_REPORTS.filter((r) => r.reportId !== "summary" && (audience === "staff" || r.reportId !== "investment-value"));
  const body = (
    <>
      <div className={nav.print ? "" : "overflow-x-auto"}>
        <table className="w-full min-w-[34rem] border-separate border-spacing-y-1.5 text-left text-[14px]" data-exhibit="summary.headlines">
          <caption className="sr-only">Headline results, each with the report it comes from</caption>
          <thead>
            <tr className="text-fg-mid text-[13px]">
              <th scope="col" className="py-1 pr-4 font-medium">
                Measure
              </th>
              <th scope="col" className="py-1 pr-4 text-right font-medium">
                Value
              </th>
              <th scope="col" className="py-1 pl-2 font-medium">
                Report
              </th>
            </tr>
          </thead>
          <tbody>
            {SUMMARY_HEADLINES.map((h) => {
              const v = h.metric.read(result);
              const target: ReportTarget = { report: h.reportId, tab: "analysis", exhibit: h.exhibitId };
              return (
                <tr key={h.metric.metricId} data-metric={h.metric.metricId}>
                  <th scope="row" className="text-fg py-1 pr-4 align-middle font-normal">
                    {h.metric.label}
                  </th>
                  <td className="py-1 pr-4 text-right align-middle">
                    <span className="inline-block min-w-[7.5rem] rounded-xl bg-[#eef2f7] px-3 py-1.5 text-[15px] font-semibold tabular-nums">
                      {v === null ? (h.metric.empty ?? NOT_AVAILABLE) : h.metric.format(v)}
                    </span>
                  </td>
                  <td className="py-1 pl-2 align-middle text-[14px]">
                    <Go target={target} nav={nav}>
                      {h.reportTitle}
                    </Go>
                    {!nav.print && (
                      <>
                        <span className="text-fg-mid"> · </span>
                        <Go target={dataTarget(target)} nav={nav} label={`${h.reportTitle}: data tables`}>
                          Data
                        </Go>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <H level={level + (nav.print ? 1 : 0)} className="text-fg mt-4 text-[14px] font-semibold">
        Supporting reports
      </H>
      <ul className="mt-1.5 grid gap-1 text-[14px] sm:grid-cols-2">
        {reports.map((r) => (
          <li key={r.reportId}>
            <Go target={{ report: r.reportId, tab: "analysis" }} nav={nav}>
              {r.title}
            </Go>
            <span className="text-fg-mid">: {r.question}</span>
          </li>
        ))}
      </ul>
    </>
  );
  if (!nav.print) return <div data-financial-metrics="">{body}</div>;
  return (
    <section className={`${frame} px-4 py-2 pb-4 md:px-5`} data-financial-metrics="">
      <H level={level} className="text-fg py-2 text-[15px] font-semibold">
        {METRICS_TITLE}
      </H>
      {body}
    </section>
  );
}

/** The exhibits the dashboard reads, recorded with their versions at its foot. */
export const SUMMARY_READS: readonly AnyExhibit[] = [
  summaryKpis,
  summaryTrajectory,
  summaryNetwork,
  summaryUnitEconomics,
  summaryOperatingLeverage,
  summaryCapital,
  networkAnnualRevenue,
  memberFeeBridge,
  memberValueCapture,
  msoMaturity,
  scaleOperatingLeverage,
];

export function SummaryDashboard({ result, audience, hrefFor, onNavigate, staff, headingLevel = 3, identity, print = false, repeatKpis = false }: SummaryDashboardProps) {
  const nav: Nav = { hrefFor, onNavigate, print };
  const L = headingLevel;
  const h = exhibitHeadlines(result);
  const d = exhibitDescriptions(result, audience === "staff" ? "staff" : "investor");

  return (
    <section className="grid gap-4" data-summary-dashboard="" aria-label={SUMMARY_REPORT_NAME}>
      <Header
        result={result}
        level={L}
        metrics={print ? null : <MetricsButton>{<FinancialMetrics result={result} audience={audience} level={3} nav={nav} />}</MetricsButton>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <CommercialScale result={result} level={L + 1} nav={nav} headline={h.commercial} description={d.commercial} repeatKpis={repeatKpis} />
        <FinancialPerformance result={result} level={L + 1} nav={nav} headline={h.financial} description={d.financial} repeatKpis={repeatKpis} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <MemberValue result={result} level={L + 1} nav={nav} headline={h.member} description={d.member} />
        <UnitEconomics result={result} level={L + 1} nav={nav} headline={h.unitEconomics} description={d.unitEconomics} />
      </div>

      {/* 05 and 06 side by side, each a column of two charts (Ralph's UAT, 2026-12-14). */}
      <div className="grid gap-4 lg:grid-cols-2">
        <OperatingLeverage result={result} level={L + 1} nav={nav} headline={h.leverage} description={d.leverage} />
        <CapitalSustainability result={result} level={L + 1} nav={nav} headline={h.capital} description={d.capital} />
      </div>
      <InvestmentValue audience={audience} staff={staff} level={L + 1} nav={nav} headline={h.investment} description={d.investment} />

      {print && <FinancialMetrics result={result} audience={audience} level={L + 1} nav={nav} />}

      {identity && (
        <footer className="text-fg-mid text-[12px] leading-relaxed" data-exhibit-identity="">
          {[
            `Scenario: ${identity.scenarioLabel}`,
            identity.snapshotId ? `Snapshot ${identity.snapshotId}` : null,
            `Exhibits ${SUMMARY_READS.map((e) => `${e.exhibitId} v${e.version}`).join(", ")}`,
            `Renderer v${RENDERER_VERSION}`,
            `Narrative v${SUMMARY_NARRATIVE_VERSION}`,
            `As of ${identity.asOf}`,
            identity.versionLine,
          ]
            .filter((p): p is string => Boolean(p))
            .join(" · ")}
        </footer>
      )}
    </section>
  );
}
