import { createElement, type MouseEvent, type ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { Audience, ExhibitDef, ReportTarget, Unit } from "@/lib/reports/types";
import {
  approxK,
  capitalConclusion,
  CAPITAL_LEAD,
  SENSITIVITY_CASE_TEXT,
  SENSITIVITY_LEAD,
  executiveOverview,
  exhibitDescriptions,
  exhibitHeadlines,
  moneyK,
  monthShort,
} from "@/lib/reports/executive-overview";
import type { OverviewTone } from "@/lib/reports/executive-overview";
import { SUMMARY_NARRATIVE, SUMMARY_NARRATIVE_VERSION } from "@/lib/reports/summary-narrative";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { capitalTornado } from "@/lib/reports/exhibits/capital-tornado";
import {
  memberScaleEconomicsV3 as memberScaleEconomics,
  GROWTH_LEAD,
  memberValueWaterfallV2 as memberValueWaterfall,
  MEMBER_LEAD,
  msoMemberPaybackV2 as msoMemberPayback,
  NOT_IN_PLAN,
  PAYBACK_LEAD,
  PAYBACK_MONTHS,
  primarySize,
  recurringLead,
  revenueRecurringV2 as revenueRecurring,
  scaleRevenueDeliveryV2 as scaleRevenueDelivery,
  LEVERAGE_LEAD,
  sizeLabel,
} from "@/lib/reports/exhibits/pitch";
import {
  dataTarget,
  SUMMARY_SOURCES,
  summaryCapital,
  summaryKpis,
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
  /** Names the case in the header sentence, for example "our Plan Case"; without it the sentence says "this scenario". */
  caseName?: string;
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
        <div className="space-y-2" data-exhibit-narrative="">
          {narrative.split(/\n\n+/).map((para, i) => (
            <p key={i} className="text-fg text-[14px] leading-relaxed">
              {para}
            </p>
          ))}
        </div>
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
function Figure({ id, label, value, tone = "plain", note, noteTone }: { id?: string; label: string; value: string; tone?: Tone; note?: string; noteTone?: Tone }) {
  return (
    <div data-metric={id} className={`${panel} min-w-0 px-3 py-2.5`}>
      <dt className="text-fg text-[13px] leading-snug font-semibold">{label}</dt>
      <dd className={`font-display m-0 mt-1 text-[clamp(18px,1.8vw,24px)] font-semibold break-words tabular-nums tracking-[-0.01em] ${TONE_TEXT[tone]}`}>{value}</dd>
      {note && <dd className={`m-0 mt-0.5 text-[11px] ${noteTone ? `font-semibold ${TONE_TEXT[noteTone]}` : "text-fg-mid"}`}>{note}</dd>}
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
export const valueOf = (e: AnyExhibit, id: string, result: unknown): number | null => {
  const v = metricOf(e, id).read(result);
  return finite(v) ? v : null;
};
/** A metric in the exhibit's own format, or its empty text. */
export const textOf = (e: AnyExhibit, id: string, result: unknown): string => {
  const m = metricOf(e, id);
  const v = m.read(result);
  return finite(v) ? m.format(v) : (m.empty ?? NOT_AVAILABLE);
};
/** One series of a canonical exhibit, as drawn: its values unchanged, with a display label and a semantic color. */
function seriesOf(e: AnyExhibit, id: string, result: unknown, style: { label?: string; color: string; negativeColor?: string; kind?: ChartSeries["kind"] }): ChartSeries {
  const s = e.series.find((x) => x.seriesId === id);
  if (!s) throw new Error(`${e.exhibitId} has no series ${id}`);
  return { label: style.label ?? s.label, kind: style.kind ?? s.kind, unit: s.unit, values: s.values(result), color: style.color, negativeColor: style.negativeColor };
}
const toneOf = (v: number | null): Tone => (v !== null && v < 0 ? "negative" : "plain");
/** Year 5 margins read green when positive (owner mock, 2026-12-16), red when negative. */
const marginTone = (v: number | null): Tone => (v === null ? "plain" : v < 0 ? "negative" : v > 0 ? "positive" : "plain");

// ------------------------------------------------------------------- header

function Header({ result, level, metrics, caseName }: { result: R; level: number; metrics?: ReactNode; caseName?: string }) {
  const o = executiveOverview(result, caseName);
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
      <p className="text-fg mt-3 max-w-4xl text-[clamp(17px,1.7vw,21px)] leading-snug font-medium tracking-[-0.005em]" data-overview-narrative="">
        {o.narrative}
      </p>
      <dl className="m-0 mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4" data-exhibit="summary.kpis" data-variant="card">
        {o.cards.map((c) => (
          <Figure key={c.id} id={c.id} label={c.label} value={c.value} tone={kpiTone(c.id, result)} />
        ))}
      </dl>
      <CapitalLine result={result} />
    </section>
  );
}

/** A headline figure's tone: a loss in red, cash flow that never turns in red, funding below the need in amber. */
function kpiTone(id: string, result: R): Tone {
  if (id === "ebitda5" || id === "ebitdaMargin5") return toneOf(valueOf(summaryKpis, id, result));
  if (id === "cashPositive") return valueOf(summaryKpis, id, result) === null ? "negative" : "positive";
  if (id === "capitalNeeded") {
    const needed = valueOf(summaryKpis, "capitalNeeded", result);
    const selected = valueOf(summaryKpis, "fundingSelected", result);
    return needed !== null && selected !== null && needed > selected ? "warning" : "plain";
  }
  return "plain";
}

const CONCLUSION_STYLE: Record<OverviewTone, { text: string; icon: string; path: string; band: string }> = {
  good: { text: "text-[#0f6b5f]", icon: "text-[#0f6b5f]", path: "M5 10.5l3.2 3.2L15 7", band: "border-[#0f8a7a]/30 bg-[#e8f5f2]" },
  caution: { text: "text-[#8a4a09]", icon: "text-[#a1560b]", path: "M10 6v5M10 14h.01", band: "border-[#b45309]/30 bg-[#fdf4e7]" },
  risk: { text: "text-[#b42318]", icon: "text-[#b42318]", path: "M10 6v5M10 14h.01", band: "border-[#b42318]/30 bg-[#fdf1f0]" },
};

/** The capital sufficiency conclusion under the KPIs (owner spec 4.4): the engine's assessment in one line, its tone from the outcome, set apart on a tinted band (owner review, 2026-12-16). */
function CapitalLine({ result }: { result: R }) {
  const c = capitalConclusion(result);
  const st = CONCLUSION_STYLE[c.tone];
  return (
    <p className={`mt-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[16px] leading-snug font-semibold ${st.text} ${st.band}`} data-capital-conclusion={c.kind}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className={`mt-0.5 h-5 w-5 shrink-0 ${st.icon}`} fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="10" cy="10" r="8.25" strokeWidth="1.5" />
        <path d={st.path} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        <span className="block">{c.text}</span>
        {c.note && (
          <span className="text-fg mt-1.5 block text-[15px] leading-relaxed font-normal" data-capital-note="">
            {c.note}
          </span>
        )}
      </span>
    </p>
  );
}

// ------------------------------------------- 01 Revenue and growth

/** The six pitch exhibits (owner review, 2026-12-16; design brief "Six financial exhibits for the investor pitch", revision 2). */
function Recurring({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const lines = [
    seriesOf(revenueRecurring, "crr", result, { color: SUMMARY_COLORS.blue }),
    seriesOf(revenueRecurring, "arr", result, { color: SUMMARY_COLORS.teal }),
  ];
  return (
    <Card exhibitId={revenueRecurring.exhibitId} eyebrow="01 / Revenue and growth" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[revenueRecurring.exhibitId]} nav={nav}>
      <p className="text-fg text-[15px] leading-snug font-medium" data-first-year="">
        {recurringLead(result)}
      </p>
      <Figures columns="grid-cols-3">
        <Figure
          id="crr5"
          label="CRR at Y5"
          value={textOf(revenueRecurring, "crr5", result)}
          note={valueOf(revenueRecurring, "crrCagr", result) === null ? undefined : textOf(revenueRecurring, "crrCagr", result)}
          // Growth reads green, a decline red (owner mock, 2026-12-16).
          noteTone={(valueOf(revenueRecurring, "crrCagr", result) ?? 0) < 0 ? "negative" : "positive"}
        />
        <Figure
          id="arr5"
          label="ARR at Y5"
          value={textOf(revenueRecurring, "arr5", result)}
          note={valueOf(revenueRecurring, "activatedShare5", result) === null ? undefined : textOf(revenueRecurring, "activatedShare5", result)}
        />
        <Figure id="signed5" label="Members signed by Y5" value={textOf(revenueRecurring, "signed5", result)} note={`${textOf(revenueRecurring, "live5", result)} operating`} />
      </Figures>
      <Chart print={nav.print} title="Contracted (CRR) and activated (ARR) recurring revenue ($M)" periods={revenueRecurring.periods} series={lines} unit="usd" />
      <p className="text-fg-mid text-[12px]">The gap is signed scope awaiting activation. Recognized revenue is a separate measure of fees earned.</p>
    </Card>
  );
}

// --------------------------------------------- 02 Unit economics

const SIZE_COLORS: Record<string, string> = { small: SUMMARY_COLORS.blueLight, medium: SUMMARY_COLORS.blue, large: SUMMARY_COLORS.blueDark };

function Payback({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const main = primarySize(result);
  const lines = (["small", "medium", "large"] as const)
    .map((id) => seriesOf(msoMemberPayback, id, result, { color: SIZE_COLORS[id] }))
    .filter((s) => s.values.some((v) => v !== null));
  const payback = valueOf(msoMemberPayback, "payback", result);
  const markers: ChartMarker[] = payback !== null && payback <= PAYBACK_MONTHS ? [{ index: payback - 1, label: `${sizeLabel(main)} recovers M${payback}`, tone: "good" }] : [];
  return (
    <Card exhibitId={msoMemberPayback.exhibitId} eyebrow="02 / Unit economics" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[msoMemberPayback.exhibitId]} nav={nav}>
      <p className="text-fg text-[15px] leading-snug font-medium" data-payback-lead="">
        {PAYBACK_LEAD}
      </p>
      <Figures columns="grid-cols-3">
        <Figure id="payback" label="Investment recovery" value={textOf(msoMemberPayback, "payback", result)} tone={payback === null ? "negative" : "positive"} note={payback === null ? `${sizeLabel(main)} Firm-MSO` : "From signing"} />
        <Figure
          id="peakExposure"
          label="Peak cash exposure"
          value={textOf(msoMemberPayback, "peakExposure", result)}
          note={valueOf(msoMemberPayback, "tmi", result) === null ? undefined : `${textOf(msoMemberPayback, "tmi", result)} total investment`}
        />
        <Figure
          id="annualFee"
          label="Annual contracted revenue"
          value={textOf(msoMemberPayback, "annualFee", result)}
          note={valueOf(msoMemberPayback, "crrToTmi", result) === null ? undefined : textOf(msoMemberPayback, "crrToTmi", result)}
        />
      </Figures>
      <Chart
        print={nav.print}
        title="Cumulative cash of one Firm-MSO, months after signing ($K)"
        periods={msoMemberPayback.periods}
        series={lines}
        unit="usd-k"
        references={[{ value: 0, label: "$0" }]}
        markers={markers}
        description="Each line follows one Firm-MSO of that size from signing: cash collected less delivery cost, launch cost and working capital, accumulated. Where a line crosses zero the Firm-MSO has recovered its investment."
      />
      <p className="text-fg-mid text-[12px]">Before central cost. Each Firm-MSO is wholly owned by Spaarke; its contribution flows to the parent.</p>
    </Card>
  );
}

// ------------------------------------------- 03 Operating leverage

function Operating({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const lines = [
    seriesOf(scaleRevenueDelivery, "revenue", result, { color: SUMMARY_COLORS.blue }),
    seriesOf(scaleRevenueDelivery, "delivery", result, { color: SUMMARY_COLORS.gray }),
  ];
  return (
    <Card exhibitId={scaleRevenueDelivery.exhibitId} eyebrow="03 / Operating leverage" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[scaleRevenueDelivery.exhibitId]} nav={nav}>
      <p className="text-fg text-[15px] leading-snug font-medium" data-leverage-lead="">
        {LEVERAGE_LEAD}
      </p>
      <Figures columns="grid-cols-3">
        <Figure id="grossMargin1" label="Gross margin, Y1" value={textOf(scaleRevenueDelivery, "grossMargin1", result)} tone={toneOf(valueOf(scaleRevenueDelivery, "grossMargin1", result))} note="Initial economics" />
        <Figure
          id="grossMargin5"
          label="Gross margin, Y5"
          value={textOf(scaleRevenueDelivery, "grossMargin5", result)}
          tone={marginTone(valueOf(scaleRevenueDelivery, "grossMargin5", result))}
          note={valueOf(scaleRevenueDelivery, "grossMarginGain", result) === null ? undefined : textOf(scaleRevenueDelivery, "grossMarginGain", result)}
          noteTone={(valueOf(scaleRevenueDelivery, "grossMarginGain", result) ?? 0) < 0 ? "negative" : "plain"}
        />
        <Figure id="ebitdaMargin5" label="EBITDA margin, Y5" value={textOf(scaleRevenueDelivery, "ebitdaMargin5", result)} tone={marginTone(valueOf(scaleRevenueDelivery, "ebitdaMargin5", result))} note="Enterprise profitability" />
      </Figures>
      <Chart print={nav.print} title="Revenue against delivery cost ($M)" periods={scaleRevenueDelivery.periods} series={lines} unit="usd" />
      <p className="text-fg-mid text-[12px]">The space between the lines is gross profit, before central cost and launch cost.</p>
    </Card>
  );
}

// -------------------------------------------- 05 Member value

/**
 * The member value waterfall per $1M of comparable spend (owner mock, 2026-12-16): savings, the capability
 * investment (the premium), the net operating savings, then the economic value, a dashed box until it is entered.
 */
export function Waterfall({ result, caption = true }: { result: R; caption?: boolean }) {
  const s = valueOf(memberValueWaterfall, "savings", result);
  const p = valueOf(memberValueWaterfall, "premium", result);
  const n = valueOf(memberValueWaterfall, "netSavings", result);
  const v = valueOf(memberValueWaterfall, "valueRealization", result);
  if (s === null || p === null || n === null) return <p className="text-fg-mid text-[13px]">{memberValueWaterfall.conclusion(result)}</p>;
  const top = Math.max(s, n + (v ?? 0), 1);
  const W = 620;
  const H = 250;
  const base = 225;
  const y = (k: number) => base - (k / top) * 175;
  const bw = 110;
  const xs = [20, 175, 330, 485];
  const sign = (k: number) => `${k < 0 ? "\u2212" : "+"}${moneyK(Math.abs(k))}`;
  type Bar = { from: number; to: number; color: string; label: string; inside?: boolean; dashed?: boolean };
  const bars: Bar[] = [
    { from: 0, to: s, color: SUMMARY_COLORS.green, label: sign(s) },
    { from: s, to: n, color: SUMMARY_COLORS.blue, label: sign(-p), inside: true },
    { from: 0, to: n, color: SUMMARY_COLORS.teal, label: moneyK(n) },
    v === null ? { from: n, to: Math.max(s, n + top * 0.3), color: "none", label: "", dashed: true } : { from: n, to: n + v, color: SUMMARY_COLORS.blueDark, label: sign(v) },
  ];
  const names: [string, string][] = [
    ["Operating", "savings"],
    ["Capability", "investment"],
    ["Net operating", "savings"],
    ["Economic value", "realization"],
  ];
  const summary = `Per $1M of comparable spend: operating savings ${moneyK(s)}, capability investment ${moneyK(-p)}, net operating savings ${moneyK(n)}, economic value realization ${v === null ? "not quantified" : moneyK(v)}.`;
  return (
    <figure className="m-0" data-chart="Member value waterfall">
      {caption && (
        <figcaption>
          <span className="text-fg block text-[13px] leading-snug font-semibold">The economics of member value</span>
          <span className="text-fg-mid block text-[11px]">Annual impact per $1M of comparable operating expenditure</span>
        </figcaption>
      )}
      <svg viewBox={`0 0 ${W} ${H + 95}`} className="mt-1 block h-auto w-full" role="img" aria-label={summary}>
        <line x1={10} x2={W - 10} y1={base} y2={base} stroke="#c9ced6" />
        {bars.map((b, i) => {
          const y1 = y(Math.max(b.from, b.to));
          const h = Math.max(1, Math.abs(y(b.from) - y(b.to)));
          const x = xs[i];
          return (
            <g key={i}>
              {i === 0 && <line x1={x + bw} x2={xs[1]} y1={y(s)} y2={y(s)} stroke="#8a9099" strokeDasharray="4 3" />}
              {i === 1 && <line x1={x + bw} x2={xs[2]} y1={y(n)} y2={y(n)} stroke="#8a9099" strokeDasharray="4 3" />}
              {i === 2 && v !== null && <line x1={x + bw} x2={xs[3]} y1={y(n)} y2={y(n)} stroke="#8a9099" strokeDasharray="4 3" />}
              <rect x={x} y={y1} width={bw} height={h} rx={4} fill={b.color} stroke={b.dashed ? "#8a9099" : "none"} strokeDasharray={b.dashed ? "5 4" : undefined} />
              {b.dashed ? (
                <text x={x + bw / 2} y={y1 + h / 2} textAnchor="middle" fontSize={19} fill="currentColor">
                  <tspan x={x + bw / 2} fontWeight={600}>Additional</tspan>
                  <tspan x={x + bw / 2} dy={24}>potential</tspan>
                </text>
              ) : (
                <text x={x + bw / 2} y={b.inside ? y1 + h / 2 + 8 : y1 - 10} textAnchor="middle" fontSize={24} fontWeight={700} fill={b.inside ? "#fff" : "currentColor"}>
                  {b.label}
                </text>
              )}
              <text x={x + bw / 2} y={base + 30} textAnchor="middle" fontSize={20} fill="currentColor">
                <tspan x={x + bw / 2} fontWeight={600}>{names[i][0]}</tspan>
                <tspan x={x + bw / 2} dy={24}>{names[i][1]}</tspan>
                {i === 3 && v === null && (
                  <tspan x={x + bw / 2} dy={28} fontSize={17} className="fill-fg-mid">
                    Not quantified
                  </tspan>
                )}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function MemberValue({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const net = valueOf(memberValueWaterfall, "netPercent", result);
  const netK = valueOf(memberValueWaterfall, "netSavings", result);
  return (
    <Card exhibitId={memberValueWaterfall.exhibitId} eyebrow="05 / Member value" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[memberValueWaterfall.exhibitId]} nav={nav}>
      <p className="text-fg text-[15px] leading-snug font-medium" data-member-lead="">
        {MEMBER_LEAD}
      </p>
      <Figures columns="grid-cols-3">
        <Figure id="savingsPercent" label="Operating savings" value={textOf(memberValueWaterfall, "savingsPercent", result)} tone={marginTone(valueOf(memberValueWaterfall, "savingsPercent", result))} note="Lower cost of existing operations" />
        <Figure id="premiumPercent" label="Capability investment" value={textOf(memberValueWaterfall, "premiumPercent", result)} note="Value Capture Premium" />
        <Figure
          id="netPercent"
          label="Net operating savings"
          value={textOf(memberValueWaterfall, "netPercent", result)}
          tone={marginTone(net)}
          note={netK === null ? undefined : `${textOf(memberValueWaterfall, "netSavings", result)} per $1M of current spend`}
        />
      </Figures>
      <Waterfall result={result} />
      {/* The Value Capture Premium box is gone (owner review, 2026-12-16); Why this matters defines it. */}
      <p className="text-fg-mid text-[12px]">Analysis of the member&rsquo;s economics, not Spaarke revenue.</p>
    </Card>
  );
}

// ------------------------------------------ 06 Member scale economics

/** $M axis ticks for a range in $K: whole millions, or halves under $2M. */
export function millionTicks(lo: number, hi: number): number[] {
  const step = hi - lo > 2000 ? 1000 : 500;
  const out: number[] = [];
  for (let t = Math.floor(lo / step) * step; t <= Math.ceil(hi / step) * step + 1e-9; t += step) out.push(t);
  return out;
}

/** 06's chart (owner mock, 2026-12-16): the member's annual advantage today, at +50% and when demand doubles. Geometry only. */
export function AdvantageChart({ result, title = "The economic advantage expands as members grow", multiple = true }: { result: R; title?: string; multiple?: boolean }) {
  const pts = [0, 50, 100].map((g) => ({ g, k: valueOf(memberScaleEconomics, g === 0 ? "advantage0" : g === 50 ? "advantage50" : "advantage100", result) }));
  if (pts.some((p) => p.k === null)) return null;
  const ks = pts.map((p) => p.k!);
  const ticks = millionTicks(Math.min(0, ...ks), Math.max(0, ...ks));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1] || 1;
  const W = 620;
  const top = 40;
  const base = 240;
  const left = 70;
  const right = W - 40;
  const x = (g: number) => left + 25 + (g / 100) * (right - left - 50);
  const y = (k: number) => base - ((k - lo) / (hi - lo)) * (base - top);
  const line = pts.map((p) => `${x(p.g)},${y(p.k!)}`).join(" ");
  const area = `${x(0)},${y(Math.max(lo, 0))} ${line} ${x(100)},${y(Math.max(lo, 0))}`;
  const m = valueOf(memberScaleEconomics, "advantageMultiple", result);
  const color = SUMMARY_COLORS.teal;
  const summary = `Annual advantage: ${pts.map((p) => `${p.g === 0 ? "today" : `+${p.g}% demand`} ${moneyK(p.k!)}`).join(", ")}.`;
  return (
    <figure className="m-0" data-chart="Member advantage as demand grows">
      <figcaption>
        <span className="text-fg block text-[13px] leading-snug font-semibold">{title}</span>
        {multiple && m !== null && (
          <span className="mt-1 block" data-advantage-multiple="">
            <span className={`font-display block text-[22px] font-semibold ${TONE_TEXT.positive}`}>{textOf(memberScaleEconomics, "advantageMultiple", result)}</span>
            <span className="text-fg block text-[12px] font-semibold">Greater annual expenditure advantage when operating demand doubles</span>
          </span>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${W} 310`} className="mt-2 block h-auto w-full" role="img" aria-label={summary}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8a9099" : "#d9dde3"} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={16} className="fill-fg-mid">
              ${t / 1000}M
            </text>
          </g>
        ))}
        <polygon points={area} fill={color} opacity={0.12} />
        <polyline points={line} fill="none" stroke={color} strokeWidth={5} strokeLinejoin="round" />
        {pts.map((p) => (
          <g key={p.g}>
            <line x1={x(p.g)} x2={x(p.g)} y1={y(p.k!)} y2={y(Math.max(lo, 0))} stroke={color} strokeDasharray="4 4" strokeWidth={1.5} />
            <circle cx={x(p.g)} cy={y(p.k!)} r={8} fill={color} />
            <text x={p.g === 0 ? x(p.g) - 12 : x(p.g)} y={y(p.k!) - 22} textAnchor={p.g === 0 ? "start" : "middle"} fontSize={24} fontWeight={700} fill="currentColor">
              {moneyK(p.k!)}
            </text>
            <text x={x(p.g)} y={base + 28} textAnchor="middle" fontSize={18} fontWeight={600} fill="currentColor">
              {p.g === 0 ? "Today" : `+${p.g}%`}
            </text>
          </g>
        ))}
        <text x={(left + right) / 2} y={base + 62} textAnchor="middle" fontSize={17} fill="currentColor">
          Growth in operating demand
        </text>
      </svg>
    </figure>
  );
}

function Growth({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const a0 = valueOf(memberScaleEconomics, "advantage0", result);
  const entered = a0 !== null;
  const green = (v: number | null): Tone => (v === null ? "plain" : v < 0 ? "negative" : v > 0 ? "positive" : "plain");
  const m = valueOf(memberScaleEconomics, "advantageMultiple", result);
  return (
    <Card exhibitId={memberScaleEconomics.exhibitId} eyebrow="06 / Member scale economics" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[memberScaleEconomics.exhibitId]} nav={nav}>
      <p className="text-fg text-[15px] leading-snug font-medium" data-growth-lead="">
        {GROWTH_LEAD}
      </p>
      {entered ? (
        <>
          <Figures columns="grid-cols-3">
            <Figure id="advantage0" label="Today's demand" value={textOf(memberScaleEconomics, "advantage0", result)} tone={a0 < 0 ? "negative" : "plain"} note={a0 < 0 ? "Annual cost above today" : "Annual advantage"} />
            <Figure id="advantage50" label="50% more demand" value={textOf(memberScaleEconomics, "advantage50", result)} tone={green(valueOf(memberScaleEconomics, "advantage50", result))} note="Annual advantage" />
            <Figure
              id="advantage100"
              label="Double the demand"
              value={textOf(memberScaleEconomics, "advantage100", result)}
              tone={green(valueOf(memberScaleEconomics, "advantage100", result))}
              note={m === null ? "Annual advantage" : `${textOf(memberScaleEconomics, "advantageMultiple", result)} initial advantage`}
            />
          </Figures>
          <AdvantageChart result={result} />
          <p className="text-fg-mid text-[12px]">
            Annual expenditure advantage of Managed Legal Operations over today&rsquo;s operating model for a {sizeLabel(primarySize(result)).toLowerCase()} firm. Straight lines omit capacity step-ups and inflation. Analysis of the member&rsquo;s economics, not Spaarke revenue.
          </p>
        </>
      ) : (
        <div className={`${panel} px-4 py-4`} data-not-in-plan="">
          <p className="text-fg m-0 text-[15px] font-semibold">{NOT_IN_PLAN}</p>
          <p className="text-fg-mid m-0 mt-1 text-[13px] leading-relaxed">
            This exhibit compares a member&rsquo;s cost under today&rsquo;s model with the MLO as its workload grows. It needs the share of today&rsquo;s spend that rises with demand and the share of the MLO fee that does.
          </p>
        </div>
      )}
    </Card>
  );
}

// ------------------------------------------------------ Sensitivities

/** $K as $M at one decimal, as the owner's sensitivity mock shows every figure ("$0.9M"). */
const m1 = (k: number) => `$${(Math.abs(k) / 1000).toFixed(1)}M`;

/** The white track behind each sensitivity bar. */
const sensitivityTrack = "mt-2 block h-6 rounded-md bg-white";

/**
 * The sensitivity panel "What increases our capital requirements?": the cases that move the 60-month funding need
 * most, largest first, each with its owner title and change (exported for the Capital Requirements report, which
 * shows all eight). Widths are display geometry.
 */
export function SensitivityCases({ result, level, count = 4 }: { result: R; level: number; count?: number }) {
  const ranked = result.tornado.ranked.slice(0, count);
  const widest = Math.max(1e-9, ...ranked.map((x) => Math.abs(x.needDelta)));
  const H = `h${Math.min(6, level)}` as "h3";
  return (
    <div className={`${panel} px-4 py-4`} data-sensitivity-panel="cases">
      <H className="text-fg m-0 text-[15px] font-semibold">What increases our capital requirements?</H>
      <p className="text-fg-mid m-0 mt-1 text-[12px]">Additional capital required when individual assumptions change</p>
      <ul className="m-0 mt-3 grid list-none gap-3 p-0" data-sensitivities="">
        {ranked.map((x) => {
          const [title, change] = SENSITIVITY_CASE_TEXT[x.label] ?? [x.label, ""];
          const up = x.needDelta > 0;
          return (
            <li key={x.label} className="min-w-0">
              <p className="m-0 flex items-end justify-between gap-3">
                <span className="min-w-0">
                  <span className="text-fg block text-[13px] font-semibold">{title}</span>
                  {change && <span className="text-fg-mid block text-[12px]">{change}</span>}
                </span>
                <span className="text-fg text-[16px] font-semibold tabular-nums">
                  {x.needDelta > 0 ? "+" : x.needDelta < 0 ? "\u2212" : ""}
                  {m1(x.needDelta)}
                </span>
              </p>
              <span className={sensitivityTrack} aria-hidden="true">
                <span className="block h-6 rounded-md" style={{ width: `${(Math.abs(x.needDelta) / widest) * 100}%`, background: up ? "#c08a3e" : SUMMARY_COLORS.teal }} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The sensitivity panel "Capital resilience under combined downside": the base plan requirement, the selected
 * funding and the combined downside requirement on one scale, with the base headroom and the downside gap
 * (exported for the Capital Requirements report). Widths are display geometry.
 */
export function DownsidePanel({ result, level }: { result: R; level: number }) {
  // One basis throughout (owner decision 2026-12-16): requirements include the scenario's reserve, the same basis as the
  // Capital Requirements funding bridge, and headroom and gaps are taken from the figures as shown ($0.1M).
  const shown = (k: number) => Math.round(k / 100) * 100;
  const base = result.network.funding.autoRaise60;
  const selectedK = valueOf(summaryCapital, "capitalSelected", result);
  const selected = selectedK === null ? null : shown(selectedK);
  const downside = result.tornado.combined.autoRaise60;
  const reserve = result.network.funding.reservePercent;
  const scale = Math.max(1e-9, base, selected ?? 0, downside);
  const headroom = selected !== null ? selected - shown(base) : null;
  const gap = selected !== null ? shown(downside) - selected : null;
  const orange = "text-[#c2410c]";
  const H = `h${Math.min(6, level)}` as "h3";
  return (
    <div className={`${panel} px-4 py-4`} data-sensitivity-panel="downside">
      <H className="text-fg m-0 text-[15px] font-semibold">Capital resilience under combined downside</H>
      <p className="text-fg-mid m-0 mt-1 text-[12px]">
        Capital required through month 60 by scenario{reserve ? `, including the ${reserve}% reserve` : ""}{(result.network.funding.minimumLiquidity ?? 0) > 0 ? " and the minimum cash balance" : ""}
      </p>
      <ul className="m-0 mt-3 grid list-none gap-3 p-0" data-downside="">
        {(
          [
            ["Base plan requirement", base, "#8da0b8", "text-fg"],
            ["Proposed capitalization", selected, SUMMARY_COLORS.blue, "text-fg"],
            ["Combined downside requirement", downside, "#c08a3e", gap !== null && gap > 0 ? orange : "text-fg"],
          ] as [string, number | null, string, string][]
        ).map(([label, k, color, tone]) => (
          <li key={label} className="min-w-0">
            <p className="m-0 flex items-end justify-between gap-3">
              <span className="text-fg text-[13px] font-semibold">{label}</span>
              <span className={`text-[18px] font-semibold tabular-nums ${tone}`}>{k === null ? NOT_AVAILABLE : m1(k)}</span>
            </p>
            <span className={sensitivityTrack} aria-hidden="true">
              <span className="block h-6 rounded-md" style={{ width: `${k === null ? 0 : (Math.max(0, k) / scale) * 100}%`, background: color }} />
            </span>
          </li>
        ))}
      </ul>
      <div className="border-line mt-4 grid grid-cols-2 gap-3 border-t pt-3">
        {headroom !== null && (
          <p className="m-0" data-headroom="">
            <span className={`block text-[18px] font-semibold tabular-nums ${headroom < 0 ? orange : "text-fg"}`}>{m1(headroom)}</span>
            <span className="text-fg-mid block text-[12px]">{headroom < 0 ? "Base plan funding gap, after reserve" : "Base plan funding headroom, after reserve"}</span>
          </p>
        )}
        {gap !== null && (
          <p className="m-0" data-downside-gap="">
            <span className={`block text-[18px] font-semibold tabular-nums ${gap > 0 ? orange : "text-fg"}`}>{m1(gap)}</span>
            <span className="text-fg-mid block text-[12px]">{gap > 0 ? "Combined downside funding gap, after reserve" : "Combined downside funding headroom, after reserve"}</span>
          </p>
        )}
      </div>
      <p className="text-fg-mid m-0 mt-3 text-[12px]">Combined downside results are provisional pending calculation validation.</p>
    </div>
  );
}

/**
 * The sensitivities, full width (owner review, 2026-12-16): the owner's lead, then two panels side by side:
 * the four assumptions that move the capital requirement most, and the base plan, the selected funding and
 * the combined downside requirement.
 */
function Sensitivities({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  return (
    <Card exhibitId={capitalTornado.exhibitId} eyebrow="Sensitivities" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[capitalTornado.exhibitId]} nav={nav} variant="strip">
      <p className="text-fg text-[15px] leading-relaxed" data-sensitivity-lead="">
        {SENSITIVITY_LEAD}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <SensitivityCases result={result} level={level + 1} />
        <DownsidePanel result={result} level={level + 1} />
      </div>
      <p className="text-fg-mid text-[12px]">Sensitivities, not probabilities. Each case moves one assumption and holds the rest; the combined downside applies them all together.</p>
    </Card>
  );
}

// ------------------------------------------------- 04 Capital efficiency

function CapitalSustainability({ result, level, nav, headline, description }: { result: R; level: number; nav: Nav; headline: string; description: string }) {
  const cash = seriesOf(summaryCapital, "cash", result, { label: "Cash balance", color: SUMMARY_COLORS.blue, kind: "line" });
  const months = summaryCapital.periods;
  const minimum = valueOf(summaryCapital, "minimumLiquidity", result);
  const firstNegative = valueOf(summaryCapital, "firstNegativeMonth", result);
  const troughMonth = valueOf(summaryCapital, "troughMonth", result);
  const sustained = valueOf(summaryCapital, "sustainedMonth", result);
  const gapZero = valueOf(summaryCapital, "gapToZero", result);

  const references: ChartReference[] = [{ value: 0, label: "$0" }];
  if (minimum !== null && minimum > 0) references.push({ value: minimum, label: `Minimum reserve ${textOf(summaryCapital, "minimumLiquidity", result)}`, tone: "warning" });
  const markers: ChartMarker[] = [];
  if (firstNegative !== null) markers.push({ index: firstNegative - 1, label: `First negative M${firstNegative}`, tone: "risk" });
  if (troughMonth !== null) markers.push({ index: troughMonth - 1, label: `Trough M${troughMonth}`, tone: "caution" });
  if (sustained !== null) markers.push({ index: sustained - 1, label: `Sustained M${sustained}`, tone: "good" });
  const describe = `Monthly cash balance over 60 months with the $0 line${references.length > 1 ? " and the minimum reserve" : ""}. ${
    firstNegative !== null ? `Cash first falls below zero in month ${firstNegative}.` : "Cash never falls below zero."
  } Lowest balance ${textOf(summaryCapital, "trough", result)} in month ${troughMonth ?? NOT_AVAILABLE}. ${
    sustained !== null ? `Monthly cash flow stays positive from month ${sustained}.` : "Monthly cash flow does not turn sustainably positive within 60 months."
  }`;

  return (
    <Card exhibitId={summaryCapital.exhibitId} eyebrow="04 / Capital efficiency" headline={headline} description={description} level={level} links={SUMMARY_SOURCES[summaryCapital.exhibitId]} nav={nav}>
      <p className="text-fg text-[15px] leading-snug font-medium" data-capital-lead="">
        {CAPITAL_LEAD}
      </p>
      <Figures columns="grid-cols-3">
        <Figure id="capitalNeeded" label="Required operating capital" value={textOf(summaryKpis, "capitalNeeded", result)} tone={kpiTone("capitalNeeded", result)} note="Peak operating need, before reserves" />
        {/* Owner review (2026-12-16): the lowest cash moves under the selected funding; a shortfall is stated there instead. */}
        <Figure
          id="capitalSelected"
          label="Selected capitalization"
          value={textOf(summaryCapital, "capitalSelected", result)}
          note={
            gapZero !== null && gapZero > 0
              ? `${approxK(gapZero)} short; cash below zero ${monthShort(firstNegative, "N/A")}`
              : valueOf(summaryCapital, "trough", result) === null
                ? undefined
                : `${textOf(summaryCapital, "trough", result)} minimum cash`
          }
          noteTone={gapZero !== null && gapZero > 0 ? "negative" : undefined}
        />
        <Figure
          id="sustainedMonth"
          label="Cash-flow sustainability"
          value={sustained === null ? "Not within 60 months" : `Month ${sustained}`}
          tone={sustained === null ? "negative" : "positive"}
          note={sustained === null ? undefined : "Sustained operating cash flow positive"}
        />
      </Figures>
      <Chart print={nav.print} title="Monthly cash against the minimum reserve ($M)" periods={months} series={[cash]} unit="usd" references={references} markers={markers} description={describe} range={`1-${months.length}`} width={nav.print ? 1060 : HALF_WIDTH} />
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
  revenueRecurring,
  msoMemberPayback,
  scaleRevenueDelivery,
  summaryCapital,
  memberValueWaterfall,
  memberScaleEconomics,
  capitalTornado,
];

export function SummaryDashboard({ result, audience, hrefFor, onNavigate, staff, headingLevel = 3, identity, print = false, caseName }: SummaryDashboardProps) {
  const nav: Nav = { hrefFor, onNavigate, print };
  const L = headingLevel;
  const h = exhibitHeadlines(result);
  const d = exhibitDescriptions(result, audience === "staff" ? "staff" : "investor");

  return (
    <section className="grid gap-4" data-summary-dashboard="" aria-label={SUMMARY_REPORT_NAME}>
      <Header
        result={result}
        level={L}
        caseName={caseName}
        metrics={print ? null : <MetricsButton>{<FinancialMetrics result={result} audience={audience} level={3} nav={nav} />}</MetricsButton>}
      />

      {/* The six pitch exhibits (owner review, 2026-12-16), then the sensitivities as a strip. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Recurring result={result} level={L + 1} nav={nav} headline={h.recurring} description={d.recurring} />
        <Payback result={result} level={L + 1} nav={nav} headline={h.payback} description={d.payback} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Operating result={result} level={L + 1} nav={nav} headline={h.operating} description={d.operating} />
        <CapitalSustainability result={result} level={L + 1} nav={nav} headline={h.capital} description={d.capital} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <MemberValue result={result} level={L + 1} nav={nav} headline={h.value} description={d.value} />
        <Growth result={result} level={L + 1} nav={nav} headline={h.growth} description={d.growth} />
      </div>

      <Sensitivities result={result} level={L + 1} nav={nav} headline={h.risks} description={d.risks} />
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
