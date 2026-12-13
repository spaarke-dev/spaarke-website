"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs, InvestorV5Key } from "@/lib/scenario/commercial/types";
import { CATALOG, type CatalogReportId, type WizardStep } from "@/lib/scenario/catalog";
import { exhibitById } from "@/lib/reports/registry";
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import type { ExhibitDef, ExhibitIdentity, ReportDef } from "@/lib/reports/types";
import { FieldControl } from "@/components/scenario/parts";
import { allInvestorFieldsV5, investorViewsV5, type FieldV5 } from "@/components/scenario/investor/views-v5";
import { labLinkSearch } from "@/components/scenario/investor/shell-state";
import { ViewTitleMenu } from "@/components/scenario/chrome";
import { ExhibitView, IdentityFooter, exhibitIdentity } from "./ExhibitView";
import { NOT_AVAILABLE } from "./format";

/**
 * One report screen in the investor Scenario Lab (BP-03 task 035): the
 * report's anatomy over the shared exhibits. Title and question, the computed
 * conclusion (the first exhibit's), each exhibit in the interactive variant
 * with the report's relevant assumptions beside it, grouped by family and
 * editable in place, then methodology, disclosures and the evidence models.
 *
 * The host runs the engine once per set of inputs (memoized, see
 * scenario/investor/report-run.ts) and passes the result with the inputs;
 * every exhibit reads that one result, so an edit anywhere moves every
 * figure on the screen. This module imports no engine values and computes
 * nothing: exhibits select, formats display (NFR-50).
 *
 * R0 shows the headline exhibit with a link into each report. R6 is never
 * passed for investors (decision M6): the host lists reports by audience.
 */

type R = InvestorV5Outputs;

/** Families of assumptions, by the wizard step that asks for them (design: Wizard). */
const FAMILIES: { step: WizardStep; title: string }[] = [
  { step: 2, title: "Member economics and the quote" },
  { step: 3, title: "Delivery economics" },
  { step: 4, title: "Scale and execution" },
  { step: 5, title: "Capital, billing and funding" },
  { step: "advanced", title: "Further assumptions" },
];

const FIELD_BY_KEY = new Map<string, FieldV5>(allInvestorFieldsV5.map((f) => [f.key, f]));

/**
 * The assumptions an exhibit shows: the catalog entries whose results reach
 * this report and that the exhibit depends on (all of the report's, when the
 * exhibit names none of them), in catalog order, grouped by family.
 */
export function assumptionFamilies(reportId: string, exhibit: Pick<ExhibitDef<unknown>, "dependsOn">): { title: string; fields: FieldV5[] }[] {
  const ofReport = CATALOG.filter((e) => e.reports.includes(reportId as CatalogReportId) && FIELD_BY_KEY.has(e.id));
  const used = ofReport.filter((e) => exhibit.dependsOn.parameters.includes(e.id));
  const entries = used.length ? used : ofReport;
  return FAMILIES.map((fam) => ({ title: fam.title, fields: entries.filter((e) => e.wizardStep === fam.step).map((e) => FIELD_BY_KEY.get(e.id)!) })).filter((g) => g.fields.length > 0);
}

function Assumptions({
  families,
  inputs,
  integer,
  onChange,
}: {
  families: { title: string; fields: FieldV5[] }[];
  inputs: InvestorV5Inputs;
  integer: (key: string) => boolean;
  onChange?: (next: InvestorV5Inputs) => void;
}) {
  return (
    <div className="grid gap-2">
      {families.map((fam) => (
        <details key={fam.title} className="border-line rounded-xl border bg-white px-3 py-2">
          <summary className="text-fg min-h-8 cursor-pointer py-1 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
            {fam.title} ({fam.fields.length})
          </summary>
          <div className="mt-2 grid gap-5 pb-2">
            {fam.fields.map((field) => (
              <FieldControl
                key={field.key}
                field={field}
                integer={integer(field.key)}
                disabled={!onChange}
                value={inputs[field.key as InvestorV5Key]}
                onChange={(n) => onChange?.({ ...inputs, [field.key]: n })}
              />
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

/**
 * R0 as one table (Ralph's UAT, 2026-12-13): each headline measure, its
 * value in a small rounded cell, and the report it comes from as a link into
 * that report (last column). The values are the reports' own metrics (SUMMARY_HEADLINES),
 * so each equals the figure in its report.
 */
function SummaryTable({ result, onReport, identity }: { result: R; onReport?: (id: string) => void; identity: ExhibitIdentity }) {
  const uid = useId();
  return (
    <section aria-labelledby={`${uid}-h`} data-exhibit="summary.headlines" className="border-line rounded-2xl border bg-white p-4 md:p-5">
      <h3 id={`${uid}-h`} className="text-fg text-[17px] font-semibold leading-snug">
        Headline results
      </h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[34rem] border-separate border-spacing-y-1.5 text-left text-[14px]">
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
              const go = (e: MouseEvent<HTMLAnchorElement>) => {
                if (!onReport) return;
                e.preventDefault();
                onReport(h.reportId);
              };
              return (
                <tr key={h.metric.metricId} data-metric={h.metric.metricId}>
                  <th scope="row" className="text-fg py-1 pr-4 align-middle font-normal">
                    {h.metric.label}
                  </th>
                  <td className="py-1 pr-4 text-right align-middle">
                    <span className="border-line inline-block min-w-[7.5rem] rounded-xl border bg-[#f6f6f4] px-3 py-1.5 text-[16px] font-semibold tabular-nums">
                      {v === null ? (h.metric.empty ?? NOT_AVAILABLE) : h.metric.format(v)}
                    </span>
                  </td>
                  <td className="py-1 pl-2 align-middle">
                    <a
                      href={labLinkSearch("", h.reportId) || "?"}
                      onClick={go}
                      data-report-link={h.reportId}
                      className="text-[14px] font-medium text-[#2f4fb8] underline underline-offset-2 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
                    >
                      {h.reportTitle}
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <IdentityFooter identity={identity} />
    </section>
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
};

export function ReportView({ report, inputs, run, integerKeys = [], onChange, scenarioLabel, versionLine, onReport, onEvidence, renderEvidence, reports }: ReportViewProps) {
  const uid = useId();
  const integer = (key: string) => integerKeys.includes(key);
  const exhibits = report.exhibits.map((id) => exhibitById(id)).filter((e): e is ExhibitDef<R> => e !== null && e.engine === "investor-v5");
  const evidence = report.evidence.map((id) => investorViewsV5.find((v) => v.id === id)).filter((v) => v !== undefined);
  const headline = run.result && exhibits[0] ? exhibits[0].conclusion(run.result) : null;
  // A summary link opens its report with its title at the top of the screen, a little below
  // the site header (scroll-mt), and the title focused (Ralph's UAT, 2026-12-13).
  const heading = useRef<HTMLHeadingElement | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  const jumped = useRef(false);
  const jump = onReport
    ? (id: string) => {
        jumped.current = true;
        onReport(id);
      }
    : undefined;
  useEffect(() => {
    if (!jumped.current) return;
    jumped.current = false;
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    const menu = top.current?.querySelector<HTMLButtonElement>("button[aria-haspopup='listbox']");
    (menu ?? heading.current)?.focus({ preventScroll: true });
  }, [report.reportId]);

  return (
    <section aria-labelledby={`${uid}-h`} data-report={report.reportId} className="grid gap-5">
      <header ref={top} className="scroll-mt-32">
        {reports && onReport ? (
          <>
            <h2 id={`${uid}-h`} className="sr-only">
              {report.title}
            </h2>
            <ViewTitleMenu
              label="Select report:"
              items={reports.map((r) => ({ id: r.reportId, title: r.title, description: r.question }))}
              active={report.reportId}
              onSelect={onReport}
            />
          </>
        ) : (
          <h2 id={`${uid}-h`} ref={heading} tabIndex={-1} className="text-[22px] font-semibold tracking-tight focus:outline-none">
            {report.title}
          </h2>
        )}
        <p className="mt-1 text-[17px] font-medium">{report.question}</p>
        <p className="text-fg-mid mt-1 max-w-3xl text-[15px] leading-relaxed">{report.description}</p>
        {headline && (
          <p data-report-conclusion="" className="mt-3 max-w-3xl rounded-xl bg-[#f6f6f4] px-4 py-3 text-[16px] leading-relaxed">
            {headline}
          </p>
        )}
      </header>

      {run.error !== null ? (
        <p role="alert" className="rounded-xl border border-[#8b2525]/30 bg-[#fdf3f3] px-4 py-3 text-[15px] text-[#8b2525]">
          These assumptions cannot be calculated, so the report&rsquo;s figures are not shown. {run.error}
        </p>
      ) : (
        <>
          {report.reportId === "summary" && exhibits[0] ? (
            <SummaryTable
              result={run.result}
              onReport={jump}
              identity={exhibitIdentity(exhibits[0], { scenarioLabel, asOf: "Current inputs", versionLine })}
            />
          ) : exhibits.map((e) => (
            <ExhibitView
              key={e.exhibitId}
              exhibit={e}
              result={run.result}
              variant="interactive"
              headingLevel={3}
              identity={exhibitIdentity(e, { scenarioLabel, asOf: "Current inputs", versionLine })}
              assumptions={<Assumptions families={assumptionFamilies(report.reportId, e)} inputs={inputs} integer={integer} onChange={onChange} />}
            />
          ))}
        </>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-fg text-[15px] font-semibold">Methodology</h3>
          <p className="text-fg-mid mt-1.5 text-[14px] leading-relaxed">{report.methodology}</p>
        </div>
        {report.disclosures.length > 0 && (
          <div>
            <h3 className="text-fg text-[15px] font-semibold">Disclosures</h3>
            <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-relaxed">
              {report.disclosures.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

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
    </section>
  );
}
