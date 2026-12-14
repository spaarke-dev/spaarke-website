import { createElement, type MouseEvent, type ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { Audience, ExhibitDef, ReportTarget, Unit } from "@/lib/reports/types";
import {
  approxK,
  approxSig,
  capitalDistinction,
  executiveOverview,
  exhibitHeadlines,
  monthShort,
  troughWindow,
  type OverviewTone,
} from "@/lib/reports/executive-overview";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { memberFeeBridge } from "@/lib/reports/exhibits/member-fee-bridge";
import { memberValueCapture } from "@/lib/reports/exhibits/member-value-capture";
import { msoMaturity } from "@/lib/reports/exhibits/mso-maturity";
import { scaleOperatingLeverage } from "@/lib/reports/exhibits/scale-operating-leverage";
import {
  assumptionsTarget,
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

/**
 * R0, the Executive Financial Summary: "From commercial opportunity to
 * enterprise value" (visual refinement of 2026-12-14; page 2 of the design
 * addendum is the assembled layout).
 *
 * Top to bottom: the header card (one generated sentence and four Year 5
 * figures, `summary.kpis`); the capital assessment strip; 01 Commercial Scale
 * and 02 Financial Performance; 03 Member Value and 04 Firm-MSO Unit
 * Economics; 05 Operating Leverage; 06 Capital & Sustainability; 07
 * Enterprise & Investment Value (R6, staff only); then the collapsed
 * Financial Metrics & Supporting Reports (`summary.headlines`). Every primary
 * exhibit ends with "Source report / View data / Assumptions".
 *
 * Computes nothing: every figure is an exhibit selection (a metric or a
 * series of a canonical exhibit), and every headline and sentence is worded
 * from them in lib/reports/executive-overview.ts. Chart geometry, the split
 * bar's widths and the trough window's slice are the only arithmetic. No hooks
 * and no client directive, so it renders in client hosts, Server Components
 * and `react-dom/server` alike.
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

/** The exhibit footer: "Source report / View data / Assumptions", the last two for the primary source. In print, the source names only. */
function SourceFooter({ links, nav }: { links: SummaryLink[]; nav: Nav }) {
  const primary = links[0];
  if (!primary) return null;
  const sep = (
    <span aria-hidden="true" className="text-fg-mid">
      /
    </span>
  );
  if (nav.print)
    return (
      <p className="text-fg-mid text-[12px]" data-source-footer="">
        Source: {links.map((l) => l.label).join(" + ")}
      </p>
    );
  return (
    <p className="text-fg-mid flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]" data-source-footer="">
      {links.map((l, i) => (
        <span key={targetKey(l.target)} className="contents">
          {i > 0 && <span aria-hidden="true">+</span>}
          <Go target={l.target} nav={nav} label={`Source report: ${l.label}`}>
            {l.label}
          </Go>
        </span>
      ))}
      {sep}
      <Go target={dataTarget(primary.target)} nav={nav} label={`${primary.label}: view data`}>
        View data
      </Go>
      {sep}
      <Go target={assumptionsTarget(primary.target)} nav={nav} label={`${primary.label}: assumptions`}>
        Assumptions
      </Go>
    </p>
  );
}

/** One exhibit card: the numbered eyebrow, the insight headline, the body and the source footer, heights balanced in a row. */
function Card({
  exhibitId,
  eyebrow,
  headline,
  level,
  links,
  nav,
  variant = "card",
  className = "",
  children,
}: {
  exhibitId: string;
  eyebrow: string;
  headline: string;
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
      <div className="mt-3 flex-1 space-y-3">{children}</div>
      {links && links.length > 0 && <div className="border-line mt-4 border-t pt-3">{<SourceFooter links={links} nav={nav} />}</div>}
    </section>
  );
}

type Tone = "plain" | "positive" | "warning" | "negative";
const TONE_TEXT: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", warning: "text-[#a1560b]", negative: "text-[#b42318]" };

/** A small labeled figure on the light panel. */
function Figure({ id, label, value, tone = "plain", note }: { id?: string; label: string; value: string; tone?: Tone; note?: string }) {
  return (
    <div data-metric={id} className={`${panel} min-w-0 px-3 py-2.5`}>
      <dt className="text-fg-mid text-[12px] leading-snug">{label}</dt>
      <dd className={`font-display m-0 mt-1 text-[clamp(18px,1.8vw,24px)] font-semibold break-words tabular-nums tracking-[-0.01em] ${TONE_TEXT[tone]}`}>{value}</dd>
      {note && <dd className="text-fg-mid m-0 mt-0.5 text-[11px]">{note}</dd>}
    </div>
  );
}

function Figures({ children, columns = "grid-cols-2" }: { children: ReactNode; columns?: string }) {
  return <dl className={`m-0 grid gap-2 ${columns}`}>{children}</dl>;
}

type Legend = { label: string; color: string; kind: ChartSeries["kind"] };

/** A chart's exact values, for assistive technology (the visible data is a click away under View data). */
function ChartTable({ caption, periods, series, unit }: { caption: string; periods: string[]; series: ChartSeries[]; unit: Unit }) {
  return (
    // The wrapper, not the table, is visually hidden: a table ignores sr-only's 1px width and would widen the page.
    <div className="sr-only">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Series</th>
          {periods.map((p) => (
            <th key={p} scope="col">
              {p}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {series.map((s) => (
          <tr key={s.label}>
            <th scope="row">{s.label}</th>
            {s.values.map((v, i) => (
              <td key={i}>{formatUnit(s.unit ?? unit, v)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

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
  width = 300,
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
}) {
  const legend: Legend[] = series.map((s) => ({ label: s.label, color: s.color ?? SUMMARY_COLORS.blue, kind: s.kind }));
  return (
    <figure className="m-0 min-w-0" data-chart={title} data-window={range}>
      <figcaption className="text-fg text-[13px] font-medium">{title}</figcaption>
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
          label={`${title}: ${series.map((s) => s.label).join(", ")}, ${periods[0]} to ${periods[periods.length - 1]}`}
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

const STRIP: Record<OverviewTone, { box: string; title: string }> = {
  good: { box: "border-[#1f7a4d]/40 bg-[#f1f8f3]", title: "text-[#14573a]" },
  caution: { box: "border-[#d9a25a] bg-[#fff7ea]", title: "text-[#8a4508]" },
  risk: { box: "border-[#b42318]/40 bg-[#fdf2f1]", title: "text-[#8b2525]" },
};

function Header({ result, level }: { result: R; level: number }) {
  const o = executiveOverview(result);
  return (
    <section className={`${frame} p-4 md:p-6`} aria-labelledby="summary-dashboard-title">
      <p className="text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">{SUMMARY_REPORT_NAME}</p>
      <H level={level} id="summary-dashboard-title" className="mt-1 text-[clamp(22px,2.4vw,28px)] leading-tight font-semibold tracking-tight">
        {SUMMARY_DASHBOARD_TITLE}.
      </H>
      <p className="text-fg-mid mt-2 max-w-3xl text-[15px] leading-relaxed" data-overview-narrative="">
        {o.narrative}
      </p>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4" data-exhibit="summary.kpis" data-variant="card">
        {o.cards.map((c) => (
          <Figure key={c.id} id={c.id} label={c.label} value={c.value} tone={c.id === "ebitda5" || c.id === "ebitdaMargin5" ? toneOf(valueOf(summaryKpis, c.id, result)) : "plain"} />
        ))}
      </dl>
    </section>
  );
}

function CapitalStrip({ result, level }: { result: R; level: number }) {
  const a = executiveOverview(result).assessment;
  const s = STRIP[a.tone];
  return (
    <section data-exhibit="summary.assessment" data-status={a.status} aria-labelledby="summary-assessment-h" className={`rounded-2xl border px-4 py-3 md:px-5 ${s.box}`}>
      <H level={level} id="summary-assessment-h" className={`flex items-center gap-2 text-[13px] font-semibold tracking-[0.06em] uppercase ${s.title}`}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          {a.tone === "good" ? (
            <path d="M5 10.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <>
              <path d="M10 3l8 14H2L10 3z" strokeLinejoin="round" />
              <path d="M10 8v4M10 14.5v.5" strokeLinecap="round" />
            </>
          )}
        </svg>
        <span>
          Capital assessment <span aria-hidden="true">/</span> {a.label}
        </span>
      </H>
      <p className="text-fg mt-1.5 text-[14px] leading-relaxed tabular-nums" data-assessment-facts="">
        {a.facts.map((f, i) => (
          <span key={f}>
            {i > 0 && <span className="text-fg-mid"> | </span>}
            {f}
          </span>
        ))}
      </p>
    </section>
  );
}

// ------------------------------------------------------------- 01 and 02

function CommercialScale({ result, level, nav, headline }: { result: R; level: number; nav: Nav; headline: string }) {
  const years = summaryNetwork.periods;
  const counts = [
    seriesOf(summaryNetwork, "launches", result, { label: "Launched", color: SUMMARY_COLORS.blueLight }),
    seriesOf(summaryNetwork, "live", result, { label: "Operating", color: SUMMARY_COLORS.blue }),
    seriesOf(summaryNetwork, "fullScope", result, { label: "Fully activated", color: SUMMARY_COLORS.blueDark }),
  ];
  const revenue = [seriesOf(networkAnnualRevenue, "revenue", result, { label: "Recognized revenue", color: SUMMARY_COLORS.blue })];
  return (
    <Card exhibitId={summaryNetwork.exhibitId} eyebrow="01 / Commercial scale" headline={headline} level={level} links={SUMMARY_SOURCES[summaryNetwork.exhibitId]} nav={nav}>
      <Figures>
        <Figure id="firms5" label="Year 5 operating Firm-MSOs" value={textOf(summaryNetwork, "firms5", result)} />
        <Figure id="revenue5" label="Year 5 recognized revenue" value={textOf(networkAnnualRevenue, "revenue5", result)} />
      </Figures>
      <div className="grid gap-3 sm:grid-cols-2">
        <Chart title="Firm-MSOs (count)" periods={years} series={counts} unit="count" />
        <Chart title="Recognized revenue ($M)" periods={networkAnnualRevenue.periods} series={revenue} unit="usd" />
      </div>
    </Card>
  );
}

function FinancialPerformance({ result, level, nav, headline }: { result: R; level: number; nav: Nav; headline: string }) {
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
    <Card exhibitId={summaryTrajectory.exhibitId} eyebrow="02 / Financial performance" headline={headline} level={level} links={SUMMARY_SOURCES[summaryTrajectory.exhibitId]} nav={nav}>
      <Figures>
        <Figure id="ebitda5" label="Y5 operating EBITDA" value={textOf(summaryTrajectory, "ebitda5", result)} tone={toneOf(valueOf(summaryTrajectory, "ebitda5", result))} />
        <Figure id="ebitdaMargin5" label="Y5 EBITDA margin" value={textOf(summaryTrajectory, "ebitdaMargin5", result)} tone={toneOf(valueOf(summaryTrajectory, "ebitdaMargin5", result))} />
      </Figures>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Chart title="Revenue / gross profit / EBITDA ($M)" periods={summaryTrajectory.periods} series={money} unit="usd" />
        <Chart title="Margin trend (%)" periods={summaryTrajectory.periods} series={margins} unit="percent" width={220} />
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

function MemberValue({ result, level, nav, headline }: { result: R; level: number; nav: Nav; headline: string }) {
  const vcp = valueOf(memberValueCapture, "vcpYear1", result);
  return (
    <Card exhibitId={memberValueCapture.exhibitId} eyebrow="03 / Member value" headline={headline} level={level} links={SUMMARY_SOURCES[memberValueCapture.exhibitId]} nav={nav}>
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

function UnitEconomics({ result, level, nav, headline }: { result: R; level: number; nav: Nav; headline: string }) {
  const gross = valueOf(summaryUnitEconomics, "msoGross", result);
  const change = valueOf(summaryUnitEconomics, "msoMarginChange", result);
  const unit = readExhibit(summaryUnitEconomics, result);
  return (
    <Card exhibitId={summaryUnitEconomics.exhibitId} eyebrow="04 / Firm-MSO unit economics" headline={headline} level={level} links={SUMMARY_SOURCES[summaryUnitEconomics.exhibitId]} nav={nav}>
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
      {!nav.print && (
        <details className="text-[13px]" data-unit-detail="">
          <summary className="text-fg min-h-8 cursor-pointer py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">Firm mix, productivity and cost retirement</summary>
          <p className="text-fg-mid mt-1 leading-relaxed">{unit.conclusion}</p>
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            {UNIT_ECONOMICS_DETAIL.map((l) => (
              <Go key={targetKey(l.target)} target={l.target} nav={nav}>
                {l.label}
              </Go>
            ))}
          </p>
        </details>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------- 05

function OperatingLeverage({ result, level, nav, headline }: { result: R; level: number; nav: Nav; headline: string }) {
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
      headline={headline}
      level={level}
      links={SUMMARY_SOURCES[summaryOperatingLeverage.exhibitId]}
      nav={nav}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${panel} min-w-0 space-y-2 p-3`}>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#2f4bc0] uppercase">Firm-MSO level</p>
          <Chart title="Fee versus delivery cost ($M per representative firm)" periods={msoMaturity.periods} series={firm} unit="usd" width={480} />
          <p className="text-fg-mid text-[12px] tabular-nums">
            Gross margin Y1 {textOf(msoMaturity, "msoMargin1", result)}, Y5 {textOf(msoMaturity, "msoMargin5", result)} (Years 2 to 5 are targets)
          </p>
        </div>
        <div className={`${panel} min-w-0 space-y-2 p-3`}>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#2f4bc0] uppercase">Enterprise level</p>
          <Chart title="Network gross profit versus central operating expense ($M)" periods={scaleOperatingLeverage.periods} series={network} unit="usd" width={480} />
          <p className="text-fg-mid text-[12px] tabular-nums">
            Y5 delivery margin {textOf(summaryOperatingLeverage, "margin5", result)}; Y5 central expense {textOf(summaryOperatingLeverage, "centralShare5", result)} of revenue
          </p>
        </div>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------------- 06

function CapitalSustainability({ result, level, nav, headline }: { result: R; level: number; nav: Nav; headline: string }) {
  const cash = seriesOf(summaryCapital, "cash", result, { label: "Cash balance", color: SUMMARY_COLORS.blue, kind: "line" });
  const months = summaryCapital.periods;
  const minimum = valueOf(summaryCapital, "minimumLiquidity", result);
  const firstNegative = valueOf(summaryCapital, "firstNegativeMonth", result);
  const troughMonth = valueOf(summaryCapital, "troughMonth", result);
  const sustained = valueOf(summaryCapital, "sustainedMonth", result);
  const gapZero = valueOf(summaryCapital, "gapToZero", result);
  const gapMin = valueOf(summaryCapital, "gapToMinimum", result);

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

  const none = (v: number | null, id: string) => (v === null || v <= 0 ? "None" : textOf(summaryCapital, id, result));
  const more: { id: string; label: string; value: string }[] = [
    { id: "raise", label: "Initial 24-month capital requirement", value: textOf(summaryCapital, "raise", result) },
    { id: "fundingToSustainability", label: "Funding required through financial sustainability", value: textOf(summaryCapital, "fundingToSustainability", result) },
    { id: "trough", label: "Minimum cash balance", value: textOf(summaryCapital, "trough", result) },
    { id: "troughMonth", label: "Cash trough month", value: monthShort(troughMonth, NOT_AVAILABLE) },
    { id: "minimumLiquidity", label: "Minimum required liquidity", value: minimum === null ? NOT_AVAILABLE : textOf(summaryCapital, "minimumLiquidity", result) },
    { id: "gapToZero", label: "Shortfall to zero", value: none(gapZero, "gapToZero") },
    { id: "gapToMinimum", label: "Shortfall to reserve", value: none(gapMin, "gapToMinimum") },
  ];
  const moreList = (
    <dl className="m-0 mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
      {more.map((m) => (
        <div key={m.id} data-metric={m.id} className="border-line flex items-baseline justify-between gap-3 border-b py-1">
          <dt className="text-fg-mid text-[13px]">{m.label}</dt>
          <dd className="text-fg m-0 text-[14px] font-semibold tabular-nums">{m.value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <Card exhibitId={summaryCapital.exhibitId} eyebrow="06 / Capital & sustainability" headline={headline} level={level} links={SUMMARY_SOURCES[summaryCapital.exhibitId]} nav={nav}>
      <Figures columns="grid-cols-2 lg:grid-cols-4">
        <Figure id="capitalSelected" label="Selected funding" value={textOf(summaryCapital, "capitalSelected", result)} />
        <Figure id="gapToZeroHeadline" label="Funding gap to zero" value={gapZero !== null && gapZero > 0 ? approxK(gapZero) : "None"} tone={gapZero !== null && gapZero > 0 ? "warning" : "plain"} />
        <Figure id="firstNegativeMonth" label="First negative cash" value={monthShort(firstNegative, "None")} tone={firstNegative !== null ? "negative" : "plain"} />
        <Figure id="sustainedMonth" label="Sustained positive cash flow" value={monthShort(sustained, "Not within 60 months")} tone={sustained !== null ? "positive" : "negative"} />
      </Figures>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className={`${panel} min-w-0 p-3`} data-cash-chart="full">
          <Chart title="Full 60-month cash trajectory" periods={months} series={[cash]} unit="usd" references={references} markers={markers} description={describe("Monthly cash balance over 60 months")} range={`1-${months.length}`} width={600} />
        </div>
        <div className={`${panel} min-w-0 p-3`} data-cash-chart="trough">
          <Chart
            title="Liquidity trough | magnified"
            periods={months.slice(w.start - 1, w.end)}
            series={[zoom]}
            unit="usd"
            references={references}
            markers={zoomMarkers}
            description={describe(`Monthly cash balance, months ${w.start} to ${w.end}, around the trough`)}
            range={`${w.start}-${w.end}`}
            width={400}
          />
        </div>
      </div>
      <p className="text-fg-mid text-[13px] leading-relaxed" data-capital-distinction="">
        {capitalDistinction(result)}
      </p>
      {nav.print ? (
        <section data-more-capital="">
          <p className="text-fg text-[13px] font-semibold">More capital measures</p>
          {moreList}
        </section>
      ) : (
        <details data-more-capital="">
          <summary className="text-fg min-h-8 cursor-pointer py-1 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">More capital measures</summary>
          {moreList}
        </details>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------- 07

const VALUATION_ID = "investment.valuation-matrix";

/** Block 07: R6 figures for staff when the host passes them; for every other audience the same frame with a labeled panel, never a figure. */
function InvestmentValue({ audience, staff, level, nav, headline }: { audience: Audience; staff: SummaryDashboardProps["staff"]; level: number; nav: Nav; headline: string }) {
  const eyebrow = "07 / Enterprise & investment value";
  if (audience !== "staff") {
    return (
      <Card exhibitId="summary.investment" eyebrow={eyebrow} headline={headline} level={level} nav={nav} variant="unavailable">
        <p className={`${panel} text-fg-mid px-3 py-2.5 text-[14px]`}>
          Not yet available to investors. Enterprise value, ownership and proceeds are released separately; no multiple, value or terms are shown here until then.
        </p>
      </Card>
    );
  }
  const exhibits = staff?.exhibits ?? [];
  const matrix = exhibits.find((e) => e.exhibitId === VALUATION_ID);
  const links = SUMMARY_SOURCES["summary.investment"];
  if (!matrix || staff?.result === undefined) {
    return (
      <Card exhibitId="summary.investment" eyebrow={`${eyebrow} (staff only)`} headline={headline} level={level} links={links} nav={nav}>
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
    <Card exhibitId="summary.investment" eyebrow={`${eyebrow} (staff only)`} headline={headline} level={level} links={links} nav={nav}>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <div className={`${panel} px-3 py-2.5`}>
          <p className="text-fg-mid text-[12px]">Year 5 operating EBITDA</p>
          <p className="font-display mt-1 text-[clamp(20px,2vw,26px)] font-semibold tabular-nums">{textOf(matrix, "ebitda", result)}</p>
          <p className="text-fg-mid mt-1 text-[12px]">Illustrative EV = EBITDA x multiple</p>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-3" data-valuation-tiles="">
          {multiples.map((m, i) => (
            <div key={i} data-multiple={String(m)} className={`min-w-0 rounded-xl px-3 py-2.5 ${i === middle ? "border-2 border-[#2f4bc0] bg-white" : panel}`}>
              <dt className="text-fg-mid text-[12px]">{typeof m === "number" ? formatUnit("multiple", m) : String(m ?? NOT_AVAILABLE)} EBITDA</dt>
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

/** The collapsed headline table: `summary.headlines`, each measure linked to its report. */
function FinancialMetrics({ result, audience, level, nav }: { result: R; audience: Audience; level: number; nav: Nav }) {
  const reports = INVESTOR_REPORTS.filter((r) => r.reportId !== "summary" && (audience === "staff" || r.reportId !== "investment-value"));
  const Wrap = nav.print ? "section" : "details";
  return (
    <Wrap className={`${frame} group px-4 py-2 md:px-5`} data-exhibit="summary.headlines">
      {nav.print ? (
        <H level={level} className="text-fg py-2 text-[15px] font-semibold">
          Financial Metrics &amp; Supporting Reports
        </H>
      ) : (
        <summary className="text-fg flex min-h-10 cursor-pointer list-none flex-wrap items-baseline gap-x-2 py-2 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] [&::-webkit-details-marker]:hidden">
          <span>Financial Metrics &amp; Supporting Reports</span>
          <span className="text-[13px] font-medium text-[#2f4bc0]">
            <span className="group-open:hidden">(expand)</span>
            <span className="hidden group-open:inline">(collapse)</span>
          </span>
        </summary>
      )}
      <div className={`mt-2 pb-3 ${nav.print ? "" : "overflow-x-auto"}`}>
        <table className="w-full min-w-[34rem] border-separate border-spacing-y-1.5 text-left text-[14px]">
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
        <H level={level} className="text-fg mt-4 text-[14px] font-semibold">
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
      </div>
    </Wrap>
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

export function SummaryDashboard({ result, audience, hrefFor, onNavigate, staff, headingLevel = 3, identity, print = false }: SummaryDashboardProps) {
  const nav: Nav = { hrefFor, onNavigate, print };
  const L = headingLevel;
  const h = exhibitHeadlines(result);

  return (
    <section className="grid gap-4" data-summary-dashboard="" aria-label={SUMMARY_REPORT_NAME}>
      <Header result={result} level={L} />
      <CapitalStrip result={result} level={L + 1} />

      <div className="grid gap-4 lg:grid-cols-2">
        <CommercialScale result={result} level={L + 1} nav={nav} headline={h.commercial} />
        <FinancialPerformance result={result} level={L + 1} nav={nav} headline={h.financial} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <MemberValue result={result} level={L + 1} nav={nav} headline={h.member} />
        <UnitEconomics result={result} level={L + 1} nav={nav} headline={h.unitEconomics} />
      </div>

      <OperatingLeverage result={result} level={L + 1} nav={nav} headline={h.leverage} />
      <CapitalSustainability result={result} level={L + 1} nav={nav} headline={h.capital} />
      <InvestmentValue audience={audience} staff={staff} level={L + 1} nav={nav} headline={h.investment} />

      <FinancialMetrics result={result} audience={audience} level={L + 1} nav={nav} />

      {identity && (
        <footer className="text-fg-mid text-[12px] leading-relaxed" data-exhibit-identity="">
          {[
            `Scenario: ${identity.scenarioLabel}`,
            identity.snapshotId ? `Snapshot ${identity.snapshotId}` : null,
            `Exhibits ${SUMMARY_READS.map((e) => `${e.exhibitId} v${e.version}`).join(", ")}`,
            `Renderer v${RENDERER_VERSION}`,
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
