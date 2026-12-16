import type { ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { exhibitById, reportById } from "@/lib/reports/registry";
import { hasReportHeadline, reportHeadline } from "@/lib/reports/report-headlines";
import { PRINT_TITLE } from "@/lib/reports/print-modes";
import { MemberValueAnalysis } from "../MemberValueReport";
import { MsoProfitabilityAnalysis } from "../MsoProfitabilityReport";
import { EnterpriseScaleAnalysis } from "../EnterpriseScaleReport";
import { FinancialPerformanceAnalysis } from "../FinancialPerformanceReport";
import { CapitalRequirementsAnalysis } from "../CapitalRequirementsReport";

/**
 * A report printed as a publication chapter (2026-12-16, owner: "For printing we need the layout to be
 * formatted as a publication not a webpage screen print. Build the print to the current layout.").
 *
 * The chapter renders the report's own Analysis component, the one the Analysis tab shows, with the same
 * result: the same sections, order, figures, KPIs and wording, so the printed numbers cannot diverge from the
 * screen. Nothing here reads or formats a figure. What changes is the typesetting, all of it in
 * print-report.css under `.print-report`: a title block, numbered sections whose opening never ends a page, KPI rows as
 * a typeset figure row, numbered figure and table captions (CSS counters), basis notes under each figure,
 * the values of each time-series chart as a small table, and a running header and footer with the page number
 * in the page margin (a named page per report, so the header carries the report's name).
 *
 * No links, buttons or identity line are passed to the Analysis: the title block carries the identity and the
 * print has no navigation. Server-safe (no hooks, no client directive), like PrintAnalysis.
 */

type R = InvestorV5Outputs;

/** The Analysis of each chapter report, as ReportView's Analysis tab renders it, without links or identity. */
export const REPORT_ANALYSES: Readonly<Record<string, (result: R) => ReactNode>> = {
  "member-value": (result) => <MemberValueAnalysis result={result} />,
  "mso-profitability": (result) => <MsoProfitabilityAnalysis result={result} />,
  "enterprise-scale": (result) => <EnterpriseScaleAnalysis result={result} />,
  "financial-performance": (result) => <FinancialPerformanceAnalysis result={result} />,
  "capital-requirements": (result) => <CapitalRequirementsAnalysis result={result} />,
};

export const hasPrintReport = (reportId: string): boolean => reportId in REPORT_ANALYSES;

/**
 * The report's conclusion line, by ReportView's rule: the report-level headline where the report has one,
 * otherwise the first investor-v5 exhibit's conclusion.
 */
export function reportConclusion(reportId: string, result: R): string | null {
  if (hasReportHeadline(reportId)) return reportHeadline(reportId, result);
  const first = (reportById(reportId)?.exhibits ?? []).map((id) => exhibitById(id)).find((e) => e !== null && e.engine === "investor-v5");
  return first ? (first.conclusion as (r: R) => string)(result) : null;
}

/** The identity a chapter's title block prints: as the print's cover and page margin carry it. */
export type PrintReportIdentity = { scenarioLabel: string; versionLine: string; asOf: string; snapshotId?: string };

/** The named page of a report's chapter: its running header carries the report's name. */
export const reportPageName = (reportId: string): string => `print-report-${reportId.replace(/[^a-z0-9-]/gi, "-")}`;

/** CSS string content: quotes, backslashes and markup escaped, one line. */
function cssText(s: string): string {
  return `"${s.replace(/[\r\n]+/g, " ").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/</g, "\\3c ")}"`;
}

/**
 * The page box of a chapter: US Letter, portrait, with the report's name and the series title as a running
 * header, and the identity and page number as a running footer. Page margin boxes print in Chromium 131 and
 * later; other browsers print the pages without them.
 */
export function reportPageCss(reportId: string, title: string, footer: string): string {
  const font = "font:7.5pt Inter,Arial,sans-serif;color:#5b6270";
  return (
    `@page ${reportPageName(reportId)}{size:letter portrait;margin:0.8in 0.75in 0.75in;` +
    `@top-left{content:${cssText(title)};${font};vertical-align:bottom;padding-bottom:10pt}` +
    `@top-right{content:${cssText(`Spaarke · ${PRINT_TITLE.replace(/^Spaarke /, "")}`)};${font};vertical-align:bottom;padding-bottom:10pt}` +
    `@bottom-left{content:${cssText(footer)};${font};vertical-align:top;padding-top:10pt}` +
    `@bottom-right{content:"Page " counter(page) " of " counter(pages);${font};vertical-align:top;padding-top:10pt}}`
  );
}

/**
 * One report as a chapter: the title block (report title, its description and conclusion line as the
 * Analysis tab shows them, the scenario, model and as-of identity), then the report's Analysis. `headingLevel` is the title's level (2 inside Print Analysis, under its
 * cover); the Analysis keeps its own levels below it.
 */
export function PrintReport({
  reportId,
  result,
  identity,
  entryKey,
  headingLevel = 2,
}: {
  reportId: string;
  result: R;
  identity: PrintReportIdentity;
  /** The print plan entry's key, for the page's data-print-entry. */
  entryKey?: string;
  headingLevel?: 1 | 2;
}) {
  const report = reportById(reportId);
  const analysis = REPORT_ANALYSES[reportId];
  if (!report || !analysis) return null;
  const id = (entryKey ?? `report:${reportId}`).replace(/[^a-z0-9-]/gi, "-");
  const H = `h${headingLevel}` as "h2";
  const conclusion = reportConclusion(reportId, result);
  const footer = [`Scenario: ${identity.scenarioLabel}`, identity.versionLine, `As of ${identity.asOf}`].join(" · ");
  const rows: [string, string][] = [
    ["Scenario", identity.scenarioLabel],
    ["Model", identity.versionLine],
    ["As of", identity.asOf],
    ["Snapshot", identity.snapshotId ?? "Not stored (preview)"],
    ["Report", `${report.reportId} v${report.version}`],
  ];
  return (
    <section className="print-report" data-tone="light" data-print-entry={id} data-print-report={reportId} aria-labelledby={`pr-${id}`} style={{ page: reportPageName(reportId) }}>
      <style data-print-report-page="" dangerouslySetInnerHTML={{ __html: reportPageCss(reportId, report.title, footer) }} />
      <header className="pr-title" data-print-title="">
        <p className="pr-kicker">{PRINT_TITLE}</p>
        <H id={`pr-${id}`} className="pr-heading">
          {report.title}
        </H>
        <p className="pr-standfirst">{report.description}</p>
        {conclusion && (
          <p className="pr-conclusion" data-report-conclusion="">
            {conclusion}
          </p>
        )}
        <dl className="pr-identity" data-print-identity="">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {report.disclosures.length > 0 && <p className="pr-disclosure">{report.disclosures.join(" ")}</p>}
      </header>
      <div className="pr-body">{analysis(result)}</div>
    </section>
  );
}
