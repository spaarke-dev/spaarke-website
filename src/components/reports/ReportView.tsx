"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { CATALOG, catalogEntry, type CatalogEntry, type CatalogReportId } from "@/lib/scenario/catalog";
import { appliesTo, BUILDER_STAGES } from "@/lib/scenario/builder";
import { launchMode, signedMix, signingsBySize, toBottomUp, toTopDown, type LaunchMode } from "@/lib/scenario/launch-mode";
import { exhibitById } from "@/lib/reports/registry";
import { REPORT_TABS, type Audience, type DataTableDef, type ExhibitDef, type ReportDef, type ReportTab, type ReportTarget } from "@/lib/reports/types";
import { dataTablesFor } from "@/lib/reports/data-tables";
import { hasReportHeadline, reportHeadline } from "@/lib/reports/report-headlines";
import { FieldControl } from "@/components/scenario/parts";
import { allInvestorFieldsV5, investorViewsV5, type FieldV5 } from "@/components/scenario/investor/views-v5";
import { labLinkSearch } from "@/components/scenario/investor/shell-state";
import { SUMMARY_READS, SummaryDashboard } from "./SummaryDashboard";
import { MemberValueAnalysis } from "./MemberValueReport";
import { CapitalRequirementsAnalysis } from "./CapitalRequirementsReport";
import { FinancialPerformanceAnalysis } from "./FinancialPerformanceReport";
import { EnterpriseScaleAnalysis } from "./EnterpriseScaleReport";
import { MsoProfitabilityAnalysis } from "./MsoProfitabilityReport";
import { ViewTitleMenu } from "@/components/scenario/chrome";
import { money, num } from "@/components/scenario/format";
import { ExhibitView, RENDERER_VERSION, exhibitIdentity } from "./ExhibitView";
import { ReportDetails } from "./ReportDetails";
import { SUMMARY_NARRATIVE_VERSION } from "@/lib/reports/summary-narrative";
import { DataTableView } from "./DataTableView";
import { NOT_AVAILABLE } from "./format";

/**
 * One report screen in the investor Scenario Lab (BP-03 task 035): the
 * report's anatomy over the shared exhibits. Title and question, the computed
 * conclusion (the first exhibit's), each exhibit in the interactive variant
 * at full width, then the evidence models. The report's assumptions are
 * reviewed and edited on its Assumptions view (Ralph's UAT, 2026-12-14: no
 * assumptions pane beside each exhibit).
 *
 * The host runs the engine once per set of inputs (memoized, see
 * scenario/investor/report-run.ts) and passes the result with the inputs;
 * every exhibit reads that one result, so an edit anywhere moves every
 * figure on the screen. This module imports no engine values and computes
 * nothing: exhibits select, formats display (NFR-50).
 *
 * R0 shows the headline exhibit with a link into each report. R6 is never
 * passed for investors (decision M6): the host lists reports by audience.
 *
 * Three views (executive summary design v02, 2026-12-13), as a tablist under
 * the header: Analysis (default, the report above), Data (its supporting
 * tables) and Assumptions (each parameter it depends on, current against the
 * preset value and editable on the one scenario state, then methodology,
 * dependencies and versions). A breadcrumb (Summary › Report › View) leads
 * back to the summary. Changing view never changes the scenario.
 */

type R = InvestorV5Outputs;

/** Families of assumptions: the Scenario Builder stages that ask for them, so the Builder and this view share one structure. */
const FAMILIES: { stage: number; title: string }[] = BUILDER_STAGES.filter((s) => s.number <= 6).map((s) => ({ stage: s.number, title: s.title }));

const FIELD_BY_KEY = new Map<string, FieldV5>(allInvestorFieldsV5.map((f) => [f.key, f]));

/** The views' names, as the tabs and the breadcrumb show them. */
export const TAB_LABELS: Record<ReportTab, string> = { analysis: "Analysis", data: "Data", assumptions: "Assumptions" };

const FIELD_ENTRIES = CATALOG.filter((e) => FIELD_BY_KEY.has(e.id));

/**
 * The parameters a report's Assumptions view lists: the catalog entries whose
 * results reach the report (every family for the summary), in catalog order,
 * grouped by family. Given the inputs, only those that apply to them
 * (appliesTo): bottom up drops the mix and the launch plan, top down the
 * signings by size, and the launch driver itself is the switch under bottom up.
 */
export function reportParameters(reportId: string, inputs?: InvestorV5Inputs): { title: string; entries: CatalogEntry[] }[] {
  const all = reportId === "summary" ? FIELD_ENTRIES : FIELD_ENTRIES.filter((e) => e.reports.includes(reportId as CatalogReportId));
  const entries = inputs
    ? all.filter((e) => appliesTo(e, inputs as unknown as Record<string, number>) && !(e.id === "launchDriver" && launchMode(inputs) === "bottom-up"))
    : all;
  return FAMILIES.map((fam) => ({ title: fam.title, entries: entries.filter((e) => e.builder.stage === fam.stage) })).filter((g) => g.entries.length > 0);
}

/** A parameter's value in its field unit, for the current and preset columns. */
export function paramText(value: number | undefined, unit: FieldV5["unit"]): string {
  if (value === undefined || !Number.isFinite(value)) return NOT_AVAILABLE;
  switch (unit) {
    case "$K":
      return money(value);
    case "$":
      return `$${num(value)}`;
    case "%":
      return `${num(value)}%`;
    case "min":
      return `${num(value)} min`;
    case "months":
      return `${num(value)} months`;
    case "days":
      return `${num(value)} days`;
    case "years":
      return `${num(value)} years`;
    default:
      return num(value);
  }
}

const differs = (a: number | undefined, b: number | undefined) => a !== undefined && b !== undefined && Math.abs(a - b) > 1e-9;

const LINK = "font-medium text-[#2f4fb8] underline underline-offset-2 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]";
const SMALL_BUTTON =
  "border-line-strong min-h-8 rounded-full border bg-white px-3 text-[13px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

/** Names of the parameters a definition depends on, by catalog name. */
const paramNames = (ids: string[]) => ids.map((id) => catalogEntry(id)?.name ?? id);

function DependsOn({ outputs, parameters }: { outputs: string[]; parameters: string[] }) {
  return (
    <dl className="text-fg-mid mt-1.5 grid gap-1 text-[13px] leading-relaxed">
      <div>
        <dt className="text-fg inline font-medium">Engine outputs: </dt>
        <dd className="inline">{outputs.length ? outputs.join(", ") : "None"}</dd>
      </div>
      <div>
        <dt className="text-fg inline font-medium">Parameters: </dt>
        <dd className="inline">{parameters.length ? paramNames(parameters).join(", ") : "All of the report's parameters"}</dd>
      </div>
    </dl>
  );
}

/** The parameters that depend on how the launches are set; the switch shows only where a report reads one. */
const LAUNCH_SWITCH_KEYS = new Set<string>([
  "launchDriver",
  "mixSmall",
  "mixMedium",
  "mixLarge",
  "launches1",
  "launches2",
  "launches3",
  "launches4",
  "launches5",
  "signSmall1",
  "signMedium1",
  "signLarge1",
]);

const MODES: { mode: LaunchMode; label: string; hint: string }[] = [
  { mode: "bottom-up", label: "Bottom up", hint: "Firms signed each year by size; the firm mix follows from them." },
  { mode: "top-down", label: "Top down", hint: "A launch plan, funnel or revenue target, split by the firm mix." },
];

const pct = (x: number) => `${Math.round(x)}%`;

/**
 * Bottom up or top down (Ralph, 2026-12-15), above the parameters: it sets
 * the launch driver, and the list below shows only the parameters that
 * apply. Switching carries the current launches across (launch-mode.ts).
 * Under bottom up it states the mix the signings make, which the engine uses.
 */
function LaunchSwitch({ inputs, onChange }: { inputs: InvestorV5Inputs; onChange?: (next: InvestorV5Inputs) => void }) {
  const mode = launchMode(inputs);
  const mix = signedMix(inputs);
  const firms = signingsBySize(inputs);
  return (
    <div className="border-line grid gap-3 rounded-2xl border bg-white p-4 md:p-5" data-launch-switch={mode}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-fg text-[15px] font-semibold">How the launches are set</h4>
          <p className="text-fg-mid mt-1 text-[13px] leading-relaxed">{MODES.find((m) => m.mode === mode)!.hint}</p>
        </div>
        <div role="group" aria-label="How the launches are set" className="border-line inline-flex rounded-full border p-1">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              aria-pressed={mode === m.mode}
              disabled={!onChange}
              title={m.hint}
              onClick={() => mode !== m.mode && onChange?.(m.mode === "bottom-up" ? toBottomUp(inputs) : toTopDown(inputs))}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold ${mode === m.mode ? "bg-fg text-bg" : "text-fg-mid hover:text-fg"} disabled:cursor-default`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {mode === "bottom-up" && (
        <p className="text-[13px] leading-relaxed" data-signed-mix="">
          {mix
            ? `Firm mix from the signings: Small ${pct(mix.small)}, Medium ${pct(mix.medium)}, Large ${pct(mix.large)} (${firms.total.toLocaleString("en-US")} firms signed over five years).`
            : "No firms are signed yet: set the signings by size below."}
        </p>
      )}
    </div>
  );
}

/** Level 4: the report's parameters, current against the preset, editable in place; then methodology and dependencies. */
function AssumptionsPanel({
  report,
  exhibits,
  tables,
  inputs,
  baseline,
  integer,
  onChange,
  versionLine,
}: {
  report: ReportDef;
  exhibits: ExhibitDef<R>[];
  tables: readonly DataTableDef<R>[];
  inputs: InvestorV5Inputs;
  baseline?: InvestorV5Inputs;
  integer: (key: string) => boolean;
  onChange?: (next: InvestorV5Inputs) => void;
  versionLine: string;
}) {
  const groups = reportParameters(report.reportId, inputs);
  // The switch shows where the report depends on how the launches are set.
  const launchSwitch = reportParameters(report.reportId).some((g) => g.entries.some((e) => LAUNCH_SWITCH_KEYS.has(e.id)));
  const changed = baseline ? groups.flatMap((g) => g.entries).filter((e) => differs(inputs[e.id], baseline[e.id])).length : 0;
  return (
    <div className="grid gap-6">
      <section className="grid gap-3" data-assumptions={report.reportId}>
        <h3 className="text-fg text-[17px] font-semibold leading-snug">Parameters</h3>
        <p className="text-fg-mid max-w-3xl text-[14px] leading-relaxed">
          Each parameter this report depends on, with its current value and the value the selected preset sets.
          {baseline ? ` ${changed === 0 ? "None is changed." : changed === 1 ? "One is changed." : `${changed} are changed.`}` : ""} An edit here changes
          the one scenario, so every report and the summary move with it.
        </p>
        {launchSwitch && <LaunchSwitch inputs={inputs} onChange={onChange} />}
        {groups.map((g) => (
          <section key={g.title} className="border-line rounded-2xl border bg-white p-4 md:p-5">
            <h4 className="text-fg text-[15px] font-semibold">{g.title}</h4>
            <ul className="mt-3 grid gap-5">
              {g.entries.map((e) => {
                const field = FIELD_BY_KEY.get(e.id)!;
                const current = inputs[e.id];
                const preset = baseline?.[e.id];
                const isChanged = differs(current, preset);
                return (
                  <li key={e.id} data-param={e.id} data-changed={isChanged ? "" : undefined} className="border-line grid gap-2 border-b pb-5 last:border-b-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] md:gap-6">
                    <div className="min-w-0">
                      <p className="text-fg flex flex-wrap items-center gap-2 text-[14px] font-semibold">
                        {e.name}
                        {isChanged && <span className="rounded-full bg-[#fff4d6] px-2 py-0.5 text-[12px] font-medium text-[#6b4a00]">Changed</span>}
                      </p>
                      <p className="text-fg-mid mt-1 text-[13px] leading-relaxed">{e.definition}</p>
                      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
                        <dt className="text-fg-mid">Unit</dt>
                        <dd className="m-0">{e.unit || "None"}</dd>
                        <dt className="text-fg-mid">Current</dt>
                        <dd className="m-0 tabular-nums" data-current="">{paramText(current, field.unit)}</dd>
                        {baseline && (
                          <>
                            <dt className="text-fg-mid">Preset</dt>
                            <dd className="m-0 tabular-nums" data-preset="">{paramText(preset, field.unit)}</dd>
                          </>
                        )}
                      </dl>
                      {isChanged && preset !== undefined && (
                        <button
                          type="button"
                          disabled={!onChange}
                          onClick={() => onChange?.({ ...inputs, [e.id]: preset })}
                          aria-label={`Reset ${e.name} to the preset value, ${paramText(preset, field.unit)}`}
                          className={`${SMALL_BUTTON} mt-2`}
                        >
                          Reset to preset
                        </button>
                      )}
                    </div>
                    <FieldControl field={field} integer={integer(e.id)} disabled={!onChange} value={current} onChange={(n) => onChange?.({ ...inputs, [e.id]: n })} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </section>

      <section className="grid gap-4" data-methodology={report.reportId}>
        <h3 className="text-fg text-[17px] font-semibold leading-snug">Methodology and dependencies</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h4 className="text-fg text-[15px] font-semibold">Methodology</h4>
            <p className="text-fg-mid mt-1.5 text-[14px] leading-relaxed">{report.methodology}</p>
          </div>
          {report.disclosures.length > 0 && (
            <div>
              <h4 className="text-fg text-[15px] font-semibold">Disclosures</h4>
              <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-relaxed">
                {report.disclosures.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <ul className="grid gap-3">
          {exhibits.map((e) => (
            <li key={e.exhibitId} data-depends={e.exhibitId} className="border-line rounded-xl border bg-white px-4 py-3">
              <h4 className="text-fg text-[14px] font-semibold">
                {e.title} <span className="text-fg-mid font-normal">(exhibit {e.exhibitId} v{e.version})</span>
              </h4>
              <DependsOn {...e.dependsOn} />
              <p className="text-fg-mid mt-1.5 text-[13px] leading-relaxed">{e.methodology}</p>
              {e.qualifications.length > 0 && (
                <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
                  {e.qualifications.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          {tables.map((t) => (
            <li key={t.tableId} data-depends={t.tableId} className="border-line rounded-xl border bg-white px-4 py-3">
              <h4 className="text-fg text-[14px] font-semibold">
                {t.title} <span className="text-fg-mid font-normal">(table {t.tableId} v{t.version})</span>
              </h4>
              <DependsOn {...t.dependsOn} />
              {t.notes.length > 0 && (
                <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
                  {t.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <p className="text-fg-mid text-[12px] leading-relaxed" data-versions="">
          {[
            versionLine,
            `Report ${report.reportId} v${report.version}`,
            ...exhibits.map((e) => `Exhibit ${e.exhibitId} v${e.version}`),
            ...tables.map((t) => `Table ${t.tableId} v${t.version}`),
            `Renderer v${RENDERER_VERSION}`,
          ].join(" · ")}
        </p>
      </section>
    </div>
  );
}

export type ReportViewProps = {
  report: ReportDef;
  /** The lab's current inputs, shown in the assumption fields. */
  inputs: InvestorV5Inputs;
  /** The engine's result for exactly these inputs (or why there is none), computed once by the host. */
  run: { result: R; error: null } | { result: null; error: string };
  /** Inputs the field controls round to whole numbers. */
  integerKeys?: readonly string[];
  /** Edits an assumption in place; without it the assumptions are read-only. */
  onChange?: (next: InvestorV5Inputs) => void;
  /** From the scenario bar's selections, for each exhibit's identity line. */
  scenarioLabel: string;
  /** The version line as the lab shows it, e.g. "Engine v05.02 | Model v05.01". */
  versionLine: string;
  /** R0: opens a report in the lab (the shell's selection); links fall back to `?report=`. */
  onReport?: (id: string) => void;
  /** Opens an evidence model in the models below the report. */
  onEvidence?: (modelId: string) => void;
  /** Renders an evidence model inside its expander (static and print hosts). */
  renderEvidence?: (modelId: string) => ReactNode;
  /**
   * The reports to choose from: with `onReport`, the title is the report
   * menu ("Select report:"), in place of a row of report buttons (Ralph's
   * UAT, 2026-12-13). Without them the title is a plain heading.
   */
  reports?: readonly ReportDef[];
  /** The view on screen (default Analysis); with `onNavigate` the host owns it, without it the tabs keep their own. */
  tab?: ReportTab;
  /** Analysis: an exhibit to bring into view. */
  exhibit?: string;
  /** Data: a table to bring into view. */
  table?: string;
  /** Opens a drill-down destination (another view, report, exhibit or table); the host keeps the address in step. */
  onNavigate?: (target: ReportTarget) => void;
  /** The preset (axis) values the Assumptions view compares against; without it only current values show. */
  baseline?: InvestorV5Inputs;
  /** Who is looking: picks the report's data tables (default investor). */
  audience?: Audience;
  /** The report's data tables; defaults to the registry's (`dataTablesFor`). Tests and previews pass their own. */
  dataTables?: readonly DataTableDef<R>[];
  /** The Data view's export control, given the ids of the tables on screen (DataExport, wired by the host). */
  renderExport?: (tableIds: string[]) => ReactNode;
  /** Shown at the right of the views (the host's Print analysis menu). */
  printMenu?: ReactNode;
  /** In the lab: notes for the report's (i), such as the activation disclosure (Ralph's UAT, 2026-12-14). */
  notes?: string[];
};

export function ReportView({
  report,
  inputs,
  run,
  integerKeys = [],
  onChange,
  scenarioLabel,
  versionLine,
  onReport,
  onEvidence,
  renderEvidence,
  reports,
  tab: tabProp = "analysis",
  exhibit: exhibitTarget,
  table: tableTarget,
  onNavigate,
  baseline,
  audience = "investor",
  dataTables,
  renderExport,
  printMenu,
  notes = [],
}: ReportViewProps) {
  const uid = useId();
  const integer = (key: string) => integerKeys.includes(key);
  const exhibits = report.exhibits.map((id) => exhibitById(id)).filter((e): e is ExhibitDef<R> => e !== null && e.engine === "investor-v5");
  const tables = dataTables ?? (dataTablesFor(report.reportId, audience) as DataTableDef<R>[]);
  const evidence = report.evidence.map((id) => investorViewsV5.find((v) => v.id === id)).filter((v) => v !== undefined);
  const headline = !run.result
    ? null
    : hasReportHeadline(report.reportId)
      ? reportHeadline(report.reportId, run.result)
      : exhibits[0]
        ? exhibits[0].conclusion(run.result)
        : null;
  const isSummary = report.reportId === "summary";
  // Without a host to own it, the tabs keep the view themselves.
  const [ownTab, setOwnTab] = useState<ReportTab>(tabProp);
  const tab = onNavigate ? tabProp : ownTab;
  const navigate = (target: ReportTarget) => {
    if (onNavigate) onNavigate(target);
    else if (target.report === report.reportId) setOwnTab(target.tab ?? "analysis");
    else onReport?.(target.report);
  };
  /** A link that works without script (`?report=…&tab=…`) and navigates in place with it. */
  const linkTo = (target: ReportTarget) => ({
    href: labLinkSearch("", target.report, null, target) || "?",
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (!onNavigate && !onReport && target.report !== report.reportId) return;
      e.preventDefault();
      navigate(target);
    },
  });

  // A summary link opens its report with its title at the top of the screen, a little below
  // the site header (scroll-mt), and the title focused (Ralph's UAT, 2026-12-13).
  const heading = useRef<HTMLHeadingElement | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  const jumped = useRef(false);
  // The held report header's height, so a jump to an exhibit or table lands below it.
  const head = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = head.current;
    const section = el?.parentElement;
    if (!el || !section) return;
    const set = () => section.style.setProperty("--report-head", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!jumped.current) return;
    jumped.current = false;
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    // The report menu sits in the held row beside the header, so look in the whole section.
    const menu = top.current?.parentElement?.querySelector<HTMLButtonElement>("button[aria-haspopup='listbox']");
    (menu ?? heading.current)?.focus({ preventScroll: true });
  }, [report.reportId]);
  // A click on a view tab brings the report's top back into view, just under the held header,
  // when the page is scrolled past it (Ralph's UAT, 2026-12-14). The header's scroll margin
  // already allows for the site header, the lab toolbar and the held report header.
  const tabJump = useRef(false);
  // Counts tab clicks, so a click on the view already open scrolls too.
  const [tabClicks, setTabClicks] = useState(0);
  useEffect(() => {
    if (!tabJump.current) return;
    tabJump.current = false;
    const frame = requestAnimationFrame(() => {
      const el = top.current;
      if (!el) return;
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      if (el.getBoundingClientRect().top >= margin - 1) return;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [tab, tabClicks]);
  const selectTab = (t: ReportTab) => {
    tabJump.current = true;
    setTabClicks((n) => n + 1);
    navigate({ report: report.reportId, tab: t });
  };
  // A drill-down link brings its exhibit (Analysis) or table (Data) into view.
  const focusId = tab === "analysis" && exhibitTarget ? `exhibit-${exhibitTarget}` : tab === "data" && tableTarget ? `table-${tableTarget}` : null;
  useEffect(() => {
    if (!focusId) return;
    // After a frame, once the held header heights are measured (the lab sets its toolbar's after this effect).
    const frame = requestAnimationFrame(() => document.getElementById(focusId)?.scrollIntoView({ block: "start", behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [focusId, report.reportId]);

  const tabId = (t: ReportTab) => `${uid}-tab-${t}`;
  const panelId = (t: ReportTab) => `${uid}-panel-${t}`;
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = REPORT_TABS.indexOf(tab);
    const next =
      e.key === "ArrowRight" ? REPORT_TABS[(i + 1) % REPORT_TABS.length]
      : e.key === "ArrowLeft" ? REPORT_TABS[(i - 1 + REPORT_TABS.length) % REPORT_TABS.length]
      : e.key === "Home" ? REPORT_TABS[0]
      : e.key === "End" ? REPORT_TABS[REPORT_TABS.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    selectTab(next);
    document.getElementById(tabId(next))?.focus();
  };

  const identityOf = (e: ExhibitDef<R>) => exhibitIdentity(e, { scenarioLabel, asOf: "Current inputs", versionLine });
  const failed =
    run.error !== null ? (
      <p role="alert" className="rounded-xl border border-[#8b2525]/30 bg-[#fdf3f3] px-4 py-3 text-[15px] text-[#8b2525]">
        These assumptions cannot be calculated, so the report&rsquo;s figures are not shown. {run.error}
      </p>
    ) : null;
  // R0's Analysis body: the executive dashboard (task 101), each block linked to its report, view and exhibit.
  const summaryAnalysis = (result: R) => (
    <SummaryDashboard
      result={result}
      audience={audience}
      hrefFor={(target) => linkTo(target).href}
      onNavigate={(target) => {
        jumped.current = target.tab === undefined && target.exhibit === undefined;
        navigate(target);
      }}
      // In the lab the identity line is in the report's (i) (Ralph's UAT, 2026-12-14).
      identity={exhibits[0] && !inLab ? identityOf(exhibits[0]) : undefined}
    />
  );

  const inLab = Boolean(reports && onReport);
  const drillLinks = (
    <>
      <a {...linkTo({ report: report.reportId, tab: "data" })} className={LINK}>
        See the supporting data
      </a>
      <a {...linkTo({ report: report.reportId, tab: "assumptions" })} className={LINK}>
        How this is calculated
      </a>
    </>
  );
  // The report's identity for its (i): the same scenario and version line for every report in this scenario.
  const detailLines = [
    `Scenario: ${scenarioLabel}`,
    `Report ${report.reportId} v${report.version}`,
    isSummary
      ? `Exhibits ${SUMMARY_READS.map((e) => `${e.exhibitId} v${e.version}`).join(", ")}`
      : `Exhibits ${exhibits.map((e) => `${e.exhibitId} v${e.version}`).join(", ")}`,
    `Renderer v${RENDERER_VERSION}${isSummary ? ` · Narrative v${SUMMARY_NARRATIVE_VERSION}` : ""}`,
    "As of Current inputs",
    versionLine,
  ];
  const analysis = (
    <>
      {run.error !== null ? (
        failed
      ) : isSummary ? (
        <div id={`exhibit-${report.exhibits[0]}`} className="scroll-mt-32 md:scroll-mt-[calc(var(--site-h,88px)+var(--lab-bar-h,0px)+var(--report-head,0px)+12px)]">
          {summaryAnalysis(run.result)}
        </div>
      ) : report.reportId === "member-value" ? (
        // The four-question Member Value report (owner brief, 2026-12-16); the schedules stay on Data.
        <MemberValueAnalysis result={run.result} identity={inLab ? undefined : [`Scenario: ${scenarioLabel}`, `Report ${report.reportId} v${report.version}`, "As of Current inputs", versionLine]} />
      ) : report.reportId === "capital-requirements" ? (
        // The four-section Capital Requirements report (owner brief "06 Capital Efficiency", 2026-12-16); the schedules stay on Data.
        <CapitalRequirementsAnalysis result={run.result} identity={inLab ? undefined : [`Scenario: ${scenarioLabel}`, `Report ${report.reportId} v${report.version}`, "As of Current inputs", versionLine]} />
      ) : report.reportId === "financial-performance" ? (
        // The four-section Financial Performance report (owner brief, 2026-12-16); the schedules stay on Data.
        <FinancialPerformanceAnalysis result={run.result} link={linkTo} identity={inLab ? undefined : [`Scenario: ${scenarioLabel}`, `Report ${report.reportId} v${report.version}`, "As of Current inputs", versionLine]} />
      ) : report.reportId === "enterprise-scale" ? (
        // The five-section Enterprise Scale report (owner brief, 2026-12-16); the schedules stay on Data.
        <EnterpriseScaleAnalysis result={run.result} identity={inLab ? undefined : [`Scenario: ${scenarioLabel}`, `Report ${report.reportId} v${report.version}`, "As of Current inputs", versionLine]} />
      ) : report.reportId === "mso-profitability" ? (
        // The four-section Firm-MSO Profitability report (owner brief, 2026-12-16); the schedules stay on Data.
        <MsoProfitabilityAnalysis result={run.result} identity={inLab ? undefined : [`Scenario: ${scenarioLabel}`, `Report ${report.reportId} v${report.version}`, "As of Current inputs", versionLine]} />
      ) : (
        exhibits.map((e) => (
          <div key={e.exhibitId} id={`exhibit-${e.exhibitId}`} className="min-w-0 scroll-mt-32 md:scroll-mt-[calc(var(--site-h,88px)+var(--lab-bar-h,0px)+var(--report-head,0px)+12px)]">
            <ExhibitView
              exhibit={e}
              result={run.result}
              variant="interactive"
              headingLevel={3}
              identity={identityOf(e)}
              presentation={inLab ? { identityFooter: false } : undefined}
            />
          </div>
        ))
      )}

      {/* In the lab these links sit in the report's (i), with the identity line (Ralph's UAT, 2026-12-14). */}
      {!inLab && (
        <p className="text-fg-mid flex flex-wrap gap-x-5 gap-y-1 text-[14px]" data-drill="">
          {drillLinks}
        </p>
      )}

      {evidence.length > 0 && (
        <section data-evidence={report.evidence.join(" ")}>
          <h3 className="text-fg text-[15px] font-semibold">Evidence: {evidence.length === 1 ? "the model" : `the ${evidence.length} models`} behind this report</h3>
          <div className="mt-2 grid gap-2">
            {evidence.map((v) => (
              <details key={v.id} className="border-line rounded-xl border bg-white px-4 py-2">
                <summary className="text-fg min-h-8 cursor-pointer py-1 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
                  {v.title}
                </summary>
                <p className="text-fg-mid mt-1 text-[14px] leading-relaxed">{v.description}</p>
                {onEvidence && (
                  <button
                    type="button"
                    onClick={() => onEvidence(v.id)}
                    className="border-line-strong mt-2 mb-1 min-h-9 rounded-full border bg-white px-4 text-[13px] font-medium hover:border-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    Open {v.title} with its assumptions
                  </button>
                )}
                {renderEvidence && <div className="mt-3 pb-2">{renderEvidence(v.id)}</div>}
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );

  const data =
    run.error !== null ? (
      failed
    ) : tables.length === 0 ? (
      <p className="text-fg-mid rounded-xl bg-[#f6f6f4] px-4 py-3 text-[15px]" data-no-tables="">
        No supporting tables for this report yet.
      </p>
    ) : (
      <>
        {renderExport && <div className="flex flex-wrap justify-end gap-2">{renderExport(tables.map((t) => t.tableId))}</div>}
        {tables.map((t) => (
          <DataTableView key={t.tableId} table={t} result={run.result} />
        ))}
      </>
    );

  const assumptions = (
    <AssumptionsPanel
      report={report}
      exhibits={exhibits}
      tables={tables}
      inputs={inputs}
      baseline={baseline}
      integer={integer}
      onChange={onChange}
      versionLine={versionLine}
    />
  );

  // The trail back to the summary: beside the report menu in the lab, above the title elsewhere.
  const breadcrumb = (spacing: string) => (
        <nav aria-label="Breadcrumb" className={`${spacing} print:hidden`}>
          <ol className="text-fg-mid flex flex-wrap items-center gap-1.5 text-[13px]">
            <li>
              <a {...linkTo({ report: "summary" })} aria-label="Back to Summary" className={LINK}>
                Summary
              </a>
            </li>
            <li aria-hidden="true">›</li>
            <li>
              <a {...linkTo({ report: report.reportId })} className="hover:text-black hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
                {report.title}
              </a>
            </li>
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="text-fg font-medium">
              {TAB_LABELS[tab]}
            </li>
          </ol>
        </nav>
  );

  // The views (Analysis, Data, Assumptions) and the print menu: held with the report menu in the lab.
  const tabsRow = (
    <div className="flex flex-wrap items-center justify-between gap-2">
    <div
      role="tablist"
      aria-label={`${report.title} views`}
      onKeyDown={onTabKey}
      className="border-line-strong inline-flex w-fit max-w-full flex-wrap gap-1 rounded-full border bg-white p-1 print:hidden"
    >
      {REPORT_TABS.map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          id={tabId(t)}
          aria-selected={t === tab}
          aria-controls={panelId(t)}
          tabIndex={t === tab ? 0 : -1}
          onClick={() => selectTab(t)}
          className={`min-h-9 rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 ${
            t === tab ? "bg-black text-white" : "text-fg hover:bg-[#f6f6f4]"
          }`}
        >
          {TAB_LABELS[t]}
        </button>
      ))}
    </div>
      {printMenu}
    </div>
  );
  const lab = Boolean(reports && onReport);
  // What the report covers and, beyond R0, its computed conclusion.
  const intro = (
    <>
      <p className="text-fg-mid mt-1 max-w-3xl text-[15px] leading-relaxed">{report.description}</p>
      {headline && !isSummary && (
        <p data-report-conclusion="" className="mt-3 max-w-3xl rounded-xl bg-[#f6f6f4] px-4 py-3 text-[16px] leading-relaxed">
          {headline}
        </p>
      )}
    </>
  );

  return (
    <section aria-labelledby={`${uid}-h`} data-report={report.reportId} data-tab={tab} className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {/* The report menu, with the breadcrumb beside it, is held under the lab's toolbar while the report scrolls (Ralph's UAT, 2026-12-13). */}
      {reports && onReport && (
        <div ref={head} className="md:sticky md:top-[calc(var(--site-h,88px)+var(--lab-bar-h,0px))] md:z-20 md:-mx-6 md:bg-bg md:px-6 md:pt-2 md:pb-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <ViewTitleMenu
                label="Select report:"
                items={reports.map((r) => ({ id: r.reportId, title: r.title, description: r.question }))}
                active={report.reportId}
                onSelect={onReport}
                aside={isSummary ? undefined : breadcrumb("")}
              />
            </div>
            <div className="ml-auto pt-1">
              <ReportDetails lines={detailLines} links={drillLinks} notes={notes} />
            </div>
          </div>
          <div className="mt-2">{tabsRow}</div>
        </div>
      )}
      <header ref={top} className={`scroll-mt-32 md:scroll-mt-[calc(var(--site-h,88px)+var(--lab-bar-h,0px)+var(--report-head,0px)+12px)] ${lab ? "-mt-2" : ""}`}>
        {/* In the lab the breadcrumb sits beside the report menu (Ralph's UAT, 2026-12-13). */}
        {!isSummary && !lab && breadcrumb("mb-2")}
        {lab ? (
          <>
            <h2 id={`${uid}-h`} className="sr-only">
              {report.title}
            </h2>
          </>
        ) : (
          <h2 id={`${uid}-h`} ref={heading} tabIndex={-1} className="text-[22px] font-semibold tracking-tight focus:outline-none">
            {report.title}
          </h2>
        )}
        {lab ? (
          // In the lab the introduction folds under its question, below the views (Ralph's UAT, 2026-12-13).
          <details data-report-intro="" className="group">
            <summary className="flex min-h-9 cursor-pointer list-none flex-wrap items-baseline gap-x-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] [&::-webkit-details-marker]:hidden">
              <span className="text-[17px] font-medium">{report.question}</span>
              <span className="text-[14px] font-medium text-[#2f4bc0]">
                <span className="group-open:hidden">More</span>
                <span className="hidden group-open:inline">Less</span>
                <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-180">⌄</span>
              </span>
            </summary>
            {intro}
          </details>
        ) : (
          <>
            <p className="mt-1 text-[17px] font-medium">{report.question}</p>
            {intro}
          </>
        )}
      </header>

      {!lab && tabsRow}

      {REPORT_TABS.map((t) =>
        t === tab ? (
          <div key={t} role="tabpanel" id={panelId(t)} aria-labelledby={tabId(t)} data-panel={t} className="grid min-w-0 gap-5">
            {t === "analysis" ? analysis : t === "data" ? data : assumptions}
          </div>
        ) : (
          // Every tab controls a panel; the ones not on screen stay empty (nothing renders twice).
          <div key={t} role="tabpanel" id={panelId(t)} aria-labelledby={tabId(t)} hidden />
        ),
      )}
    </section>
  );
}
