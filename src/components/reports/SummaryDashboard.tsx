import { createElement, type MouseEvent, type ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { Audience, ExhibitDef, ReportTarget } from "@/lib/reports/types";
import { executiveOverview, type OverviewTone } from "@/lib/reports/executive-overview";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import {
  capitalAssessment,
  dataTarget,
  SUMMARY_SOURCES,
  summaryCapital,
  summaryKpis,
  summaryNetwork,
  summaryOperatingLeverage,
  summaryTrajectory,
  summaryUnitEconomics,
  type SummaryLink,
} from "@/lib/reports/exhibits/summary-dashboard";
import { readExhibit, RENDERER_VERSION, type ExhibitRead } from "./ExhibitView";
import { NOT_AVAILABLE } from "./format";
import { SvgChart, type ChartMarker, type ChartReference } from "./SvgChart";

/**
 * R0, "From commercial opportunity to enterprise value" (BP-03 task 101):
 * the executive dashboard, composed only of registered exhibits in compact
 * form (design, "Executive summary and progressive drill-down", 2026-12-13).
 *
 * Blocks, in order: A. Year 5 KPIs; the capital assessment banner; B. the
 * five-year trajectory and operating Firm-MSOs; C. unit economics; D.
 * operating leverage; E. capital sufficiency; F. enterprise and investment
 * value (R6, staff only); then the collapsed Financial Metrics & Supporting
 * Reports table (`summary.headlines`).
 *
 * Computes nothing: every figure is an exhibit selection (`readExhibit`,
 * `metric.read`) or the deterministic capital assessment, formatted for
 * display. Chart geometry and the split bar's widths are the only arithmetic.
 * No hooks and no client directive, so it renders in client hosts, Server
 * Components and `react-dom/server` alike.
 */

type R = InvestorV5Outputs;
// The R6 exhibits read the investment module's result; the staff host passes both.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;

export type SummaryDashboardProps = {
  /** The engine's result for the scenario on screen, computed once by the host. */
  result: R;
  /** Who is looking. Only `staff` ever sees block F's figures; every other audience gets the "not yet available" panel. */
  audience: Audience;
  /** The URL of a drill-down destination (the host's `?report=&tab=&exhibit=` link). */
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
  /** Print Analysis: static markup with no controls. Links read as plain text, collapsed data is left out and the headline table prints open. */
  print?: boolean;
};

export const SUMMARY_DASHBOARD_TITLE = "From commercial opportunity to enterprise value";

const frame = "border-line rounded-2xl border bg-white";
const linkClass =
  "font-medium text-[#2f4fb8] underline underline-offset-2 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]";

function H({ level, className, id, children }: { level: number; className: string; id?: string; children: ReactNode }) {
  return createElement(`h${Math.min(6, level)}`, { className, id }, children);
}

const targetKey = (t: ReportTarget) => [t.report, t.tab ?? "analysis", t.exhibit ?? "", t.table ?? ""].join("|");

type Nav = Pick<SummaryDashboardProps, "hrefFor" | "onNavigate" | "print">;

/** A drill-down link: a real href, and in-app navigation on a plain click when the host provides it. */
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

/** The analysis link and the secondary Data link of a source. */
function SourceLinks({ links, nav }: { links: SummaryLink[]; nav: Nav }) {
  const reports = [...new Set(links.map((l) => l.target.report))];
  return (
    <p className="text-fg-mid flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
      <span>Source:</span>
      {links.map((l) => (
        <Go key={targetKey(l.target)} target={l.target} nav={nav}>
          {l.label}
        </Go>
      ))}
      {!nav.print && reports.map((report) => {
        const owner = links.find((l) => l.target.report === report)!;
        return (
          <Go key={`data-${report}`} target={dataTarget(owner.target)} nav={nav} label={`${owner.label}: data tables`}>
            Data
          </Go>
        );
      })}
    </p>
  );
}

/** The exhibit's data as a table, collapsed: the accessible equivalent of the block's charts. */
function DataDetails({ title, read }: { title: string; read: ExhibitRead }) {
  if (!read.rows.length) return null;
  return (
    <details className="text-[13px]">
      <summary className="text-fg min-h-8 cursor-pointer py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">Show the data</summary>
      <div role="region" aria-label={`${title}, data, scrolls sideways`} tabIndex={0} className="-mx-1 mt-2 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        <table className="w-full border-collapse text-[13px] tabular-nums">
          <caption className="sr-only">{title}, data</caption>
          <thead>
            <tr className="bg-[#f6f6f4]">
              {read.headers.map((h, i) => (
                <th key={`${h}-${i}`} scope="col" className={`text-fg-mid whitespace-nowrap px-2.5 py-2 font-medium ${i === 0 ? "text-left" : "text-right"}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {read.rows.map((r) => (
              <tr key={r.label} className="border-line border-b last:border-b-0">
                <th scope="row" className="text-fg whitespace-nowrap px-2.5 py-2 text-left font-normal">
                  {r.label}
                </th>
                {r.cells.map((c, j) => (
                  <td key={j} className="text-fg whitespace-nowrap px-2.5 py-2 text-right">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** One dashboard block: an exhibit's title, its computed conclusion, the body, its data and its sources. */
function Block({
  exhibitId,
  title,
  conclusion,
  level,
  read,
  links,
  nav,
  className = "",
  children,
}: {
  exhibitId: string;
  title: string;
  conclusion?: string;
  level: number;
  read?: ExhibitRead;
  links?: SummaryLink[];
  nav: Nav;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`${frame} min-w-0 p-4 md:p-5 ${className}`} data-exhibit={exhibitId} data-variant="card">
      <H level={level} className="text-fg text-[16px] font-semibold leading-snug">
        {title}
      </H>
      {conclusion && <p className="text-fg mt-1.5 text-[14px] leading-relaxed">{conclusion}</p>}
      <div className="mt-3 space-y-3">{children}</div>
      <div className="mt-3 space-y-2">
        {read && !nav.print && <DataDetails title={title} read={read} />}
        {links && links.length > 0 && <SourceLinks links={links} nav={nav} />}
      </div>
    </section>
  );
}

type MetricText = ExhibitRead["metrics"][number];

/** Small labeled figures, two columns on a phone. */
function Figures({ metrics, columns = "sm:grid-cols-3" }: { metrics: MetricText[]; columns?: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-2 ${columns}`}>
      {metrics.map((m) => (
        <div key={m.id} data-metric={m.id} className={`rounded-xl px-3 py-2 ${m.analysis ? "border border-dashed border-[#c08a2e]/50 bg-[#fdf8ee]" : "bg-[#f6f6f4]"}`}>
          <dt className="text-fg-mid text-[12px] leading-snug">{m.label}</dt>
          <dd className="m-0 mt-0.5 text-[16px] font-semibold tabular-nums">{m.text}</dd>
        </div>
      ))}
    </dl>
  );
}

const byId = (read: ExhibitRead, id: string) => read.metrics.find((m) => m.id === id)!;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const value = (exhibit: ExhibitDef<any>, id: string, result: unknown): number | null => exhibit.metrics.find((m) => m.metricId === id)?.read(result) ?? null;

/** The streamlined top: narrative, four figures and the capital assessment (Ralph's UAT, 2026-12-13). No links here; the blocks below drill down. */
const TONE: Record<OverviewTone, { box: string; text: string; emphasis: string }> = {
  good: { box: "border-[#1f7a4d]/35 bg-[#f3faf5]", text: "text-[#14573a]", emphasis: "text-[#14573a]" },
  caution: { box: "border-[#d9b98a] bg-[#fffaf0]", text: "text-fg", emphasis: "text-[#a1560b]" },
  risk: { box: "border-[#8b2525]/35 bg-[#fdf3f3]", text: "text-[#8b2525]", emphasis: "text-[#8b2525]" },
};

function OverviewTop({ result, level }: { result: R; level: number }) {
  const o = executiveOverview(result);
  const a = capitalAssessment(result);
  const s = TONE[o.assessment.tone];
  return (
    <>
      <p className="text-fg-mid max-w-3xl text-[16px] leading-relaxed" data-overview-narrative="">
        {o.narrative}
      </p>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-exhibit="summary.kpis" data-variant="card">
        {o.cards.map((c, i) => (
          <div key={c.id} data-metric={c.id} className={`flex flex-col rounded-2xl p-4 ${i === 0 ? "bg-[#0a0a0a] text-white" : frame}`}>
            <dt className={`text-[12px] font-medium tracking-wide uppercase ${i === 0 ? "text-white/80" : "text-fg-mid"}`}>{c.label}</dt>
            <dd className="font-display m-0 mt-2 break-words text-[clamp(22px,2vw,28px)] font-semibold tabular-nums tracking-[-0.02em]">{c.value}</dd>
            <dd className={`m-0 mt-1 text-[13px] ${i === 0 ? "text-white/80" : "text-fg-mid"}`}>{c.note}</dd>
          </div>
        ))}
      </dl>
      <section data-exhibit="summary.assessment" data-status={a.status} aria-labelledby="summary-assessment-h" className={`rounded-2xl border px-4 py-4 md:px-5 ${s.box}`}>
        <H level={level + 1} id="summary-assessment-h" className={`flex items-start gap-2 text-[17px] font-semibold ${s.text}`}>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
            {o.assessment.tone === "good" ? (
              <path d="M5 10.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <>
                <path d="M10 3l8 14H2L10 3z" strokeLinejoin="round" />
                <path d="M10 8v4M10 14.5v.5" strokeLinecap="round" />
              </>
            )}
          </svg>
          {o.assessment.headline}
        </H>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {o.assessment.items.map((it) => (
            <div key={it.label}>
              <dt className="text-fg-mid text-[13px]">{it.label}</dt>
              <dd className={`font-display m-0 mt-1 text-[20px] font-semibold tabular-nums ${it.emphasis ? s.emphasis : "text-fg"}`}>{it.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="text-fg-mid text-[12px] leading-relaxed">{o.footnote}</p>
    </>
  );
}


type Series = ExhibitRead["series"][number];
const chartLabel = (title: string, series: Series[], periods: string[]) =>
  `${title}: ${series.map((s) => s.label).join(", ")}, ${periods[0]} to ${periods[periods.length - 1]}`;

/** A chart of one unit's series only, so units never share an unlabeled axis. */
function UnitChart({ title, read, periods, unit, references, markers, description }: { title: string; read: ExhibitRead; periods: string[]; unit: Series["unit"]; references?: ChartReference[]; markers?: ChartMarker[]; description?: string }) {
  const series = read.series.filter((s) => s.unit === unit);
  if (!series.length) return null;
  return (
    <div className="min-w-0">
      <p className="text-fg-mid mb-1 text-[12px]">{title}</p>
      <SvgChart label={chartLabel(title, series, periods)} periods={periods} series={series} unit={unit} references={references} markers={markers} description={description} />
    </div>
  );
}

/** Year-one fee split into delivery cost and gross profit (bar widths are display geometry). */
function SplitBar({ fee, cost, gross }: { fee: number | null; cost: number | null; gross: number | null }) {
  if (fee === null || cost === null || gross === null || fee <= 0) return null;
  const costShare = Math.min(100, Math.max(0, (cost / Math.max(fee, cost)) * 100));
  const loss = gross < 0;
  return (
    <div>
      <p className="text-fg-mid mb-1 text-[12px]">Year-one contracted fee, split into delivery cost and gross profit</p>
      <div className="flex h-5 w-full overflow-hidden rounded-md" role="img" aria-label={loss ? "Delivery cost exceeds the contracted fee: a gross loss" : "Delivery cost and gross profit as parts of the contracted fee"}>
        <span className="h-full bg-[#3d63c4]" style={{ width: `${costShare}%` }} />
        {!loss && <span className="h-full bg-[#0f8a7a]" style={{ width: `${100 - costShare}%` }} />}
      </div>
      <ul className="text-fg-mid mt-1 flex flex-wrap gap-x-4 text-[12px]" aria-hidden="true">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#3d63c4]" /> Delivery cost
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#0f8a7a]" /> {loss ? "Gross loss: cost exceeds the fee" : "Gross profit"}
        </li>
      </ul>
    </div>
  );
}

/** Block F: R6 figures for staff when the host passes them; otherwise a labeled panel, never an invented figure. */
function InvestmentValue({ audience, staff, level, nav }: { audience: Audience; staff: SummaryDashboardProps["staff"]; level: number; nav: Nav }) {
  const title = "Enterprise and investment value";
  if (audience !== "staff") {
    return (
      <section className={`${frame} p-4 md:p-5`} data-exhibit="summary.investment" data-variant="unavailable">
        <H level={level} className="text-fg text-[16px] font-semibold leading-snug">
          {title}
        </H>
        <p className="text-fg-mid mt-2 rounded-xl bg-[#f6f6f4] px-3 py-2.5 text-[14px]">
          Not yet available to investors. Enterprise value, ownership and proceeds are released separately; no multiple, value or terms are shown here until then.
        </p>
      </section>
    );
  }
  const exhibits = staff?.exhibits ?? [];
  return (
    <Block exhibitId="summary.investment" title={`${title} (staff only)`} level={level} links={SUMMARY_SOURCES["summary.investment"]} nav={nav}>
      {exhibits.length === 0 || staff?.result === undefined ? (
        <p className="text-fg-mid rounded-xl bg-[#f6f6f4] px-3 py-2.5 text-[14px]">Not computed for this view. Open the Enterprise &amp; Investment Value report to see the valuation and ownership exhibits.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {exhibits.map((e) => {
            const read = readExhibit(e, staff.result);
            return (
              <div key={e.exhibitId} data-exhibit={e.exhibitId} data-variant="card" className="min-w-0 space-y-2">
                <H level={level + 1} className="text-fg text-[14px] font-semibold">
                  {e.title}
                </H>
                <p className="text-fg text-[13px] leading-relaxed">{read.conclusion}</p>
                <Figures metrics={read.metrics} columns="sm:grid-cols-2" />
              </div>
            );
          })}
        </div>
      )}
    </Block>
  );
}

/** The collapsed headline table: `summary.headlines`, each measure linked to its report. */
function FinancialMetrics({ result, audience, level, nav }: { result: R; audience: Audience; level: number; nav: Nav }) {
  const reports = INVESTOR_REPORTS.filter((r) => r.reportId !== "summary" && (audience === "staff" || r.reportId !== "investment-value"));
  const Wrap = nav.print ? "section" : "details";
  return (
    <Wrap className={`${frame} px-4 py-2 md:px-5`} data-exhibit="summary.headlines">
      {nav.print ? (
        <H level={level} className="text-fg py-2 text-[15px] font-semibold">
          Financial Metrics &amp; Supporting Reports
        </H>
      ) : (
        <summary className="text-fg min-h-10 cursor-pointer py-2 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
          Financial Metrics &amp; Supporting Reports
        </summary>
      )}
      <div className={`mt-2 pb-3 ${nav.print ? "" : "overflow-x-auto"}`}>
        <table className="w-full min-w-[34rem] border-separate border-spacing-y-1.5 text-left text-[14px]">
          <caption className="sr-only">Headline results, each with the report it comes from</caption>
          <thead>
            <tr className="text-fg-mid text-[13px]">
              <th scope="col" className="py-1 pr-4 font-medium">Measure</th>
              <th scope="col" className="py-1 pr-4 text-right font-medium">Value</th>
              <th scope="col" className="py-1 pl-2 font-medium">Report</th>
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
                    <span className="border-line inline-block min-w-[7.5rem] rounded-xl border bg-[#f6f6f4] px-3 py-1.5 text-[15px] font-semibold tabular-nums">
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

export function SummaryDashboard({ result, audience, hrefFor, onNavigate, staff, headingLevel = 3, identity, print = false }: SummaryDashboardProps) {
  const nav: Nav = { hrefFor, onNavigate, print };
  const L = headingLevel;
  const trajectory = readExhibit(summaryTrajectory, result);
  const network = readExhibit(summaryNetwork, result);
  const unit = readExhibit(summaryUnitEconomics, result);
  const leverage = readExhibit(summaryOperatingLeverage, result);
  const capital = readExhibit(summaryCapital, result);

  const minimum = value(summaryCapital, "minimumLiquidity", result);
  const firstNegative = value(summaryCapital, "firstNegativeMonth", result);
  const references: ChartReference[] = [{ value: 0, label: "Zero" }];
  if (minimum !== null && minimum > 0) references.push({ value: minimum, label: `Minimum liquidity ${byId(capital, "minimumLiquidity").text}`, tone: "warning" });
  const markers: ChartMarker[] = firstNegative !== null ? [{ index: firstNegative - 1, label: `Below zero from month ${firstNegative}` }] : [];
  const cashDescription = `Monthly cash balance over 60 months with a zero line${minimum !== null && minimum > 0 ? " and the minimum liquidity line" : ""}. ${
    firstNegative !== null ? `Cash first falls below zero in month ${firstNegative}.` : "Cash never falls below zero."
  } Lowest balance ${byId(capital, "trough").text} in ${byId(capital, "troughMonth").text.toLowerCase()}.`;

  const unitMetrics = ["msoFee1", "msoCost1", "msoGross", "msoMargin1", "msoMargin5"].map((id) => byId(unit, id));
  const analysis = unit.metrics.filter((m) => m.analysis);

  return (
    <section className="grid gap-4" data-summary-dashboard="" aria-labelledby="summary-dashboard-title">
      <H level={L} id="summary-dashboard-title" className="text-[22px] font-semibold tracking-tight">
        {SUMMARY_DASHBOARD_TITLE}.
      </H>

      {/* A. Headline figures and the capital assessment, streamlined */}
      <OverviewTop result={result} level={L} />

      {/* B. Five-year trajectory and operating Firm-MSOs */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Block exhibitId={summaryTrajectory.exhibitId} title={summaryTrajectory.title} conclusion={trajectory.conclusion} level={L + 1} read={trajectory} links={SUMMARY_SOURCES[summaryTrajectory.exhibitId]} nav={nav} className="lg:col-span-2">
          <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <UnitChart title="US dollars, by year" read={trajectory} periods={summaryTrajectory.periods} unit="usd" />
            <UnitChart title="Margins, percent of revenue" read={trajectory} periods={summaryTrajectory.periods} unit="percent" />
          </div>
        </Block>
        <Block exhibitId={summaryNetwork.exhibitId} title={summaryNetwork.title} conclusion={network.conclusion} level={L + 1} read={network} links={SUMMARY_SOURCES[summaryNetwork.exhibitId]} nav={nav}>
          <UnitChart title="Firm-MSOs, count" read={network} periods={summaryNetwork.periods} unit="count" />
        </Block>
      </div>

      {/* C. Unit economics and D. operating leverage */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Block exhibitId={summaryUnitEconomics.exhibitId} title={summaryUnitEconomics.title} conclusion={unit.conclusion} level={L + 1} read={unit} links={SUMMARY_SOURCES[summaryUnitEconomics.exhibitId]} nav={nav}>
          <p className="text-fg-mid text-[12px]">A representative Firm-MSO: the mix-weighted average when firms differ in size. Before central cost.</p>
          <Figures metrics={unitMetrics} />
          <SplitBar fee={value(summaryUnitEconomics, "msoFee1", result)} cost={value(summaryUnitEconomics, "msoCost1", result)} gross={value(summaryUnitEconomics, "msoGross", result)} />
          <UnitChart title="Gross margin maturity, percent (Years 2 to 5 a target)" read={unit} periods={summaryUnitEconomics.periods} unit="percent" />
          {analysis.length > 0 && (
            <div>
              <p className="text-fg-mid mb-1 text-[12px]">Member analysis, not Spaarke revenue</p>
              <Figures metrics={analysis} columns="sm:grid-cols-1" />
            </div>
          )}
        </Block>
        <Block exhibitId={summaryOperatingLeverage.exhibitId} title={summaryOperatingLeverage.title} conclusion={leverage.conclusion} level={L + 1} read={leverage} links={SUMMARY_SOURCES[summaryOperatingLeverage.exhibitId]} nav={nav}>
          <Figures metrics={leverage.metrics} columns="sm:grid-cols-2" />
          <UnitChart title="Percent of revenue, by year" read={leverage} periods={summaryOperatingLeverage.periods} unit="percent" />
        </Block>
      </div>

      {/* E. Capital sufficiency */}
      <Block exhibitId={summaryCapital.exhibitId} title={summaryCapital.title} conclusion={capital.conclusion} level={L + 1} read={capital} links={SUMMARY_SOURCES[summaryCapital.exhibitId]} nav={nav}>
        <Figures metrics={capital.metrics} columns="sm:grid-cols-3 lg:grid-cols-5" />
        <UnitChart title="Cash balance, US dollars, months 1 to 60" read={capital} periods={summaryCapital.periods} unit="usd" references={references} markers={markers} description={cashDescription} />
      </Block>

      {/* F. Enterprise and investment value */}
      <InvestmentValue audience={audience} staff={staff} level={L + 1} nav={nav} />

      <FinancialMetrics result={result} audience={audience} level={L + 1} nav={nav} />

      {identity && (
        <footer className="text-fg-mid text-[12px] leading-relaxed" data-exhibit-identity="">
          {[
            `Scenario: ${identity.scenarioLabel}`,
            identity.snapshotId ? `Snapshot ${identity.snapshotId}` : null,
            `Exhibits ${[summaryKpis, summaryTrajectory, summaryNetwork, summaryUnitEconomics, summaryOperatingLeverage, summaryCapital].map((e) => `${e.exhibitId} v${e.version}`).join(", ")}`,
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
