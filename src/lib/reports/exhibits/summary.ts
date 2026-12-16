/**
 * Exhibit `summary.headlines` (BP-03 task 033, report R0 Executive Financial
 * Summary).
 *
 * The scenario's headline results, one or more per report R1 to R5, each with
 * the report it links into. Composed only from the metric definitions of the
 * reports' own exhibits: the same MetricDef objects, so a summary figure is
 * the report's figure by construction (tested). Nothing here reads the engine
 * any other way; the conclusion uses the same selections and, for the
 * funding outcome, the funding fields the funding summary reads.
 */
import { millions, num } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { INVESTOR_REPORTS } from "../reports";
import { memberFeeBridge } from "./member-fee-bridge";
import { memberValueCaptureV3 } from "./member-value-capture";
import { msoUnitEconomics } from "./mso-unit-economics";
import { networkAnnualRevenue } from "./network-annual-revenue";
import { financeFiveYearSummary } from "./finance-five-year-summary";
import { capitalFundingSummary } from "./capital-funding-summary";

type R = InvestorV5Outputs;

/** One headline: a report's own metric, where it comes from, and the report it opens. */
export type SummaryHeadline = {
  reportId: string;
  reportTitle: string;
  exhibitId: string;
  metric: MetricDef<R>;
};

// Exhibits are typed over the slice of the result they read; every slice is part of R.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function from(reportId: string, exhibit: ExhibitDef<any>, metricId: string): SummaryHeadline {
  const report = INVESTOR_REPORTS.find((r) => r.reportId === reportId);
  if (!report || !report.exhibits.includes(exhibit.exhibitId)) throw new Error(`${exhibit.exhibitId} is not in report ${reportId}`);
  const metric = exhibit.metrics.find((m: MetricDef<R>) => m.metricId === metricId) as MetricDef<R> | undefined;
  if (!metric) throw new Error(`${exhibit.exhibitId} has no metric ${metricId}`);
  return { reportId, reportTitle: report.title, exhibitId: exhibit.exhibitId, metric };
}

/** The headlines in report order, R1 to R5. */
export const SUMMARY_HEADLINES: readonly SummaryHeadline[] = [
  from("member-value", memberFeeBridge, "fee"),
  // Version 3 (2026-12-16): the premium is the capability fee, never the net fee change (which reads negative under levers).
  from("member-value", memberValueCaptureV3, "vcpYear1"),
  from("mso-profitability", msoUnitEconomics, "msoGross"),
  from("mso-profitability", msoUnitEconomics, "msoMargin1"),
  from("enterprise-scale", networkAnnualRevenue, "firms5"),
  from("enterprise-scale", networkAnnualRevenue, "revenue5"),
  from("financial-performance", financeFiveYearSummary, "ebitda5"),
  from("capital-requirements", capitalFundingSummary, "raise"),
  from("capital-requirements", capitalFundingSummary, "trough"),
  from("capital-requirements", capitalFundingSummary, "gapToZero"),
];

const pick = (id: string) => SUMMARY_HEADLINES.find((h) => h.metric.metricId === id)!.metric;
const text = (m: MetricDef<R>, r: R) => {
  const v = m.read(r);
  return v === null ? (m.empty ?? "not available") : m.format(v);
};

function conclusion(r: R): string {
  const firms = pick("firms5").read(r);
  const revenue = pick("revenue5").read(r);
  const ebitda = pick("ebitda5").read(r);
  const gross = pick("msoGross").read(r);
  const f = r.network.funding;

  const scale =
    revenue === null || revenue <= 0
      ? "By Year 5 the network earns no recognized revenue."
      : `By Year 5 the network has ${num(firms ?? 0)} operating Firm-MSOs and ${millions(revenue)} of recognized revenue.`;
  const earnings =
    ebitda === null
      ? ""
      : ebitda < 0
        ? ` Year 5 operating EBITDA is a loss of ${millions(-ebitda)}, before capex and tax.`
        : ` Year 5 operating EBITDA is ${millions(ebitda)}, before capex and tax.`;
  const unit = gross !== null && gross < 0 ? " One Firm-MSO does not cover its delivery cost in Year 1." : "";
  const cash =
    f.firstBreachMonth !== null
      ? ` Shortfall: the scenario's funding leaves cash below zero from month ${f.firstBreachMonth}; a further ${text(pick("gapToZero"), r)} would be needed.`
      : f.minimumBreaches > 0
        ? ` Reserve breach: cash stays above zero but falls below the minimum balance in ${num(f.minimumBreaches)} months; the lowest balance is ${text(pick("trough"), r)}.`
        : ` The scenario's funding keeps cash above zero and above the minimum balance for 60 months; the lowest balance is ${text(pick("trough"), r)}.`;
  return scale + earnings + unit + cash;
}

/** The parts of the result the headlines and the conclusion read, from their source exhibits. */
const SOURCES = [memberFeeBridge, memberValueCaptureV3, msoUnitEconomics, networkAnnualRevenue, financeFiveYearSummary, capitalFundingSummary];
const unique = (xs: string[]) => [...new Set(xs)];

export const summaryHeadlines: ExhibitDef<R> = {
  exhibitId: "summary.headlines",
  version: 1,
  engine: "investor-v5",
  title: "Headline results",
  question: "What does this scenario add up to, from member value to capital?",
  conclusion,
  metrics: SUMMARY_HEADLINES.map((h) => h.metric),
  periods: [],
  series: [],
  table: {
    columns: ["Measure", "Report", "Value"],
    rows: (r) => SUMMARY_HEADLINES.map((h) => ({ label: h.metric.label, cells: [h.reportTitle, text(h.metric, r)], unit: "text" as const })),
  },
  dependsOn: {
    outputs: unique([...SOURCES.flatMap((e) => e.dependsOn.outputs), "network.funding.firstBreachMonth", "network.funding.minimumBreaches"]),
    parameters: unique(SOURCES.flatMap((e) => e.dependsOn.parameters)),
  },
  methodology:
    "Every figure here is a headline metric of a later report, read from the same scenario result by the same definition, so it equals the figure in that report. Operating EBITDA is before capex and tax. The Value Capture Premium is analysis, never revenue.",
  qualifications: [
    "Illustrative scenario, not a forecast or an offer of securities.",
    "Each figure keeps the qualifications of the report it comes from.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};
