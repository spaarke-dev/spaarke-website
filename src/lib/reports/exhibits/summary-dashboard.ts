/**
 * The R0 executive dashboard exhibits (BP-03 task 101; design, "Executive
 * summary and progressive drill-down", revision of 2026-12-13).
 *
 * "From commercial opportunity to enterprise value": six compact exhibits
 * that read in 15 to 20 seconds, each a pure selection of investor-v5
 * outputs. Where a figure is a report's own headline, the exhibit reuses that
 * report's MetricDef object, so the dashboard figure equals the report figure
 * by construction. Two ratios the engine does not output (EBITDA and central
 * expenditure as a share of revenue) are derived here from engine fields of
 * the same year, labeled "derived", and null when revenue is not positive.
 *
 * Every block names the report, view and exhibit it drills into
 * (`SUMMARY_SOURCES`, `KPI_SOURCES`): the dashboard has no figures of its own.
 */
import { millions, num, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { assessFunding, type FundingAssessment } from "../funding-assessment";
import type { ExhibitDef, MetricDef, ReportTarget } from "../types";
import { networkAnnualRevenue } from "./network-annual-revenue";
import { financeFiveYearSummary } from "./finance-five-year-summary";
import { msoUnitEconomics } from "./mso-unit-economics";
import { msoMaturity } from "./mso-maturity";
import { memberValueCapture } from "./member-value-capture";
import { capitalFundingSummary } from "./capital-funding-summary";
import { capitalMonthlyCash } from "./capital-monthly-cash";

type R = InvestorV5Outputs;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const MONTHS = Array.from({ length: 60 }, (_, i) => `M${i + 1}`);
const AUDIENCES: ExhibitDef<R>["audiences"] = ["investor", "investor-plan", "staff"];
const VARIANTS: ExhibitDef<R>["variants"] = ["card", "exhibit", "interactive", "detailed"];
const ILLUSTRATIVE = "Illustrative scenario, not a forecast or an offer of securities.";

// Exhibits are typed over the slice of the result they read; every slice is part of R.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function own(exhibit: ExhibitDef<any>, metricId: string): MetricDef<R> {
  const m = exhibit.metrics.find((x: MetricDef<R>) => x.metricId === metricId) as MetricDef<R> | undefined;
  if (!m) throw new Error(`${exhibit.exhibitId} has no metric ${metricId}`);
  return m;
}

/** A ratio of two engine figures of the same period, in percent; null when the denominator is not positive. Derived, labeled so. */
export const derivedShare = (part: number, whole: number): number | null => (whole > 0 ? (part / whole) * 100 : null);

const unique = (xs: string[]) => [...new Set(xs)];
const percent = (n: number) => pct(n);
const monthText = (n: number) => `Month ${num(n)}`;

// ---------------------------------------------------------------- A. KPIs

const firms5 = own(networkAnnualRevenue, "firms5");
const revenue5 = own(networkAnnualRevenue, "revenue5");
const ebitda5 = own(financeFiveYearSummary, "ebitda5");
const ebitdaMargin5: MetricDef<R> = {
  metricId: "ebitdaMargin5",
  label: "Year 5 operating EBITDA margin (derived)",
  unit: "percent",
  period: "year",
  read: (r) => derivedShare(r.network.annual[4].ebitda, r.network.annual[4].revenue),
  format: percent,
  empty: "Not defined",
};

function kpiConclusion(r: R): string {
  const y5 = r.network.annual[4];
  if (y5.revenue <= 0) return "By Year 5 the network earns no recognized revenue, so no EBITDA margin is defined.";
  const m = ebitdaMargin5.read(r);
  const earn =
    y5.ebitda < 0
      ? `operating EBITDA is a loss of ${millions(-y5.ebitda)} (a ${percent(m ?? 0)} margin), before capex and tax`
      : `operating EBITDA is ${millions(y5.ebitda)}, a ${percent(m ?? 0)} margin before capex and tax`;
  const note = y5.ebitda > 0 ? " Positive EBITDA alone does not make the plan self-funding: the capital assessment says whether it is." : "";
  return `By Year 5, ${num(y5.live)} Firm-MSOs are operating and recognized revenue is ${millions(y5.revenue)}; ${earn}.${note}`;
}

/** Version 1 (before the investor story of 2026-12-16). Kept so old releases re-render identically. */
export const summaryKpisV1: ExhibitDef<R> = {
  exhibitId: "summary.kpis",
  version: 1,
  engine: "investor-v5",
  title: "Year 5 headline metrics",
  question: "How large and how profitable is the network by Year 5?",
  conclusion: kpiConclusion,
  metrics: [firms5, revenue5, ebitda5, ebitdaMargin5],
  periods: [],
  series: [],
  table: {
    columns: ["Measure", "Year 5"],
    rows: (r) => [
      { label: firms5.label, cells: [firms5.read(r)], unit: "count" },
      { label: revenue5.label, cells: [revenue5.read(r)], unit: "usd" },
      { label: ebitda5.label, cells: [ebitda5.read(r)], unit: "usd" },
      { label: ebitdaMargin5.label, cells: [ebitdaMargin5.read(r) ?? "Not defined"], unit: "percent" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.live", "network.annual.revenue", "network.annual.ebitda"],
    parameters: unique([...networkAnnualRevenue.dependsOn.parameters, ...financeFiveYearSummary.dependsOn.parameters]),
  },
  methodology:
    "Operating Firm-MSOs are those live at the end of Year 5. Recognized revenue sums the fees each Firm-MSO earns by month. Operating EBITDA is before capex and tax. The EBITDA margin is derived here as Year 5 operating EBITDA divided by Year 5 recognized revenue, both engine outputs.",
  qualifications: [ILLUSTRATIVE, "Each figure keeps the qualifications of the report it comes from.", "The EBITDA margin is derived from two engine outputs; it is not defined when revenue is zero."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

const fundingOf = (r: R) => r.network.funding;
const capitalNeeded: MetricDef<R> = {
  metricId: "capitalNeeded",
  label: "Required operating capital: peak operating need through month 60, before reserves",
  unit: "usd",
  period: "point",
  read: (r) => fundingOf(r).fundingToSustainability ?? null,
  format: millions,
};
const fundingSelected: MetricDef<R> = { metricId: "fundingSelected", label: "Selected funding", unit: "usd", period: "point", read: (r) => fundingOf(r).capitalSelected ?? null, format: millions };
const cashPositive: MetricDef<R> = {
  metricId: "cashPositive",
  label: "Operating cash flow positive, and stays positive, from",
  unit: "count",
  period: "month",
  read: (r) => fundingOf(r).firstSustainedPositiveMonth,
  format: (n) => `Month ${num(n)}`,
  empty: "Not within 60 months",
};

/**
 * Version 2 (the investor story, 2026-12-16): the headline adds the capital
 * the plan needs against the selected funding and the month operating cash
 * flow turns positive and stays positive, beside Year 5 revenue and EBITDA.
 */
export const summaryKpis: ExhibitDef<R> = {
  ...summaryKpisV1,
  version: 2,
  question: "How large and how profitable is the network by Year 5, and is the selected funding enough to get there?",
  metrics: [...summaryKpisV1.metrics, capitalNeeded, fundingSelected, cashPositive],
  table: {
    ...summaryKpisV1.table,
    rows: (r) => [
      ...summaryKpisV1.table.rows(r),
      { label: capitalNeeded.label, cells: [capitalNeeded.read(r)], unit: "usd" },
      { label: fundingSelected.label, cells: [fundingSelected.read(r)], unit: "usd" },
      { label: cashPositive.label, cells: [cashPositive.read(r) === null ? "Not within 60 months" : cashPositive.format(cashPositive.read(r)!)], unit: "text" },
    ],
  },
  dependsOn: {
    outputs: unique([...summaryKpisV1.dependsOn.outputs, "network.funding.fundingToSustainability", "network.funding.capitalSelected", "network.funding.firstSustainedPositiveMonth"]),
    parameters: unique([...summaryKpisV1.dependsOn.parameters, ...capitalFundingSummary.dependsOn.parameters]),
  },
  methodology:
    summaryKpisV1.methodology +
    " Capital needed is the external funding that keeps cash at or above zero through month 60, before any reserve; the month cash flow turns positive is the first month from which operating cash flow stays at or above zero through month 60, judged over each billing period.",
};

// ------------------------------------------------- B. Five-year trajectory

const ebitdaMarginSeries = (r: R) => r.network.annual.map((y) => derivedShare(y.ebitda, y.revenue));

function trajectoryConclusion(r: R): string {
  const a = r.network.annual;
  const firstPositive = a.findIndex((y) => y.ebitda >= 0);
  const turn =
    firstPositive < 0
      ? "Operating EBITDA stays negative in every year of the five."
      : firstPositive === 0
        ? "Operating EBITDA is positive from Year 1."
        : `Operating EBITDA is negative through Year ${firstPositive} and turns positive in Year ${firstPositive + 1}.`;
  return `Recognized revenue moves from ${millions(a[0].revenue)} in Year 1 to ${millions(a[4].revenue)} in Year 5, and gross profit from ${millions(a[0].gross)} to ${millions(a[4].gross)}. ${turn}`;
}

export const summaryTrajectory: ExhibitDef<R> = {
  exhibitId: "summary.trajectory",
  version: 1,
  engine: "investor-v5",
  title: "Five-year trajectory",
  question: "How do revenue, gross profit and operating EBITDA develop over five years?",
  conclusion: trajectoryConclusion,
  metrics: [own(financeFiveYearSummary, "ebitda1"), ebitda5, own(financeFiveYearSummary, "margin5"), ebitdaMargin5],
  periods: YEARS,
  series: [
    { seriesId: "revenue", label: "Recognized revenue", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.revenue) },
    { seriesId: "gross", label: "Gross profit", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.gross) },
    { seriesId: "ebitda", label: "Operating EBITDA", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.ebitda) },
    { seriesId: "grossMargin", label: "Gross margin", unit: "percent", kind: "line", values: (r) => r.network.annual.map((y) => y.margin) },
    { seriesId: "ebitdaMargin", label: "Operating EBITDA margin (derived)", unit: "percent", kind: "line", values: ebitdaMarginSeries },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Recognized revenue", cells: r.network.annual.map((y) => y.revenue), unit: "usd" },
      { label: "Gross profit", cells: r.network.annual.map((y) => y.gross), unit: "usd" },
      { label: "Central cost", cells: r.network.annual.map((y) => y.central), unit: "usd" },
      { label: "Launch expense", cells: r.network.annual.map((y) => y.launchExpense), unit: "usd" },
      { label: "Operating EBITDA, before capex and tax", cells: r.network.annual.map((y) => y.ebitda), unit: "usd" },
      { label: "Gross margin", cells: r.network.annual.map((y) => y.margin), unit: "percent" },
      { label: "Operating EBITDA margin (derived)", cells: ebitdaMarginSeries(r), unit: "percent" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.revenue", "network.annual.gross", "network.annual.central", "network.annual.launchExpense", "network.annual.ebitda", "network.annual.margin"],
    parameters: financeFiveYearSummary.dependsOn.parameters,
  },
  methodology:
    "Annual sums of the network's monthly schedule. Gross profit is recognized revenue less Firm-MSO delivery cost; operating EBITDA deducts central cost and launch expense, before capex and tax. Money and percentages are drawn on separate charts. The EBITDA margin is derived as operating EBITDA over recognized revenue for the year.",
  qualifications: [ILLUSTRATIVE, "Operating EBITDA, before capex and tax; not audited statements.", "Margins are not defined in a year without revenue."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

// ------------------------------------------------ B. Operating Firm-MSOs

function networkConclusion(r: R): string {
  const y5 = r.network.annual[4];
  const exits = r.network.annual.some((y) => y.exits > 0) ? " Some Firm-MSOs exit along the way, so operating counts sit below launches." : "";
  return `By the end of Year 5, ${num(y5.live)} Firm-MSOs are operating and ${num(y5.fullScope)} of them are fully activated.${exits}`;
}

export const summaryNetwork: ExhibitDef<R> = {
  exhibitId: "summary.network",
  version: 1,
  engine: "investor-v5",
  title: "Operating Firm-MSOs",
  question: "How many Firm-MSOs launch, operate and reach full activation each year?",
  conclusion: networkConclusion,
  metrics: [
    firms5,
    { metricId: "fullScope5", label: "Year 5 fully activated Firm-MSOs", unit: "count", period: "year", read: (r) => r.network.annual[4].fullScope, format: num },
    { metricId: "launches5", label: "Firm-MSOs launched in Year 5", unit: "count", period: "year", read: (r) => r.network.annual[4].launches, format: num },
  ],
  periods: YEARS,
  series: [
    { seriesId: "launches", label: "Launched in the year", unit: "count", kind: "bar", values: (r) => r.network.annual.map((y) => y.launches) },
    { seriesId: "live", label: "Operating at year end", unit: "count", kind: "bar", values: (r) => r.network.annual.map((y) => y.live) },
    { seriesId: "fullScope", label: "Fully activated at year end", unit: "count", kind: "bar", values: (r) => r.network.annual.map((y) => y.fullScope) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Launched in the year", cells: r.network.annual.map((y) => y.launches), unit: "count" },
      { label: "Operating at year end", cells: r.network.annual.map((y) => y.live), unit: "count" },
      { label: "Fully activated at year end", cells: r.network.annual.map((y) => y.fullScope), unit: "count" },
      { label: "Exits in the year", cells: r.network.annual.map((y) => y.exits), unit: "count" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.launches", "network.annual.live", "network.annual.fullScope", "network.annual.exits"],
    parameters: unique([...networkAnnualRevenue.dependsOn.parameters, "launchDelay", "activationRamp"]),
  },
  methodology:
    "Launched counts the Firm-MSOs that start in the year; operating counts those live at year end; fully activated counts those at full scope at year end. Exits are launches less the change in operating Firm-MSOs.",
  qualifications: [ILLUSTRATIVE, "Launch counts are targets before delays, not guaranteed live counts."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

// ---------------------------------------------------- C. Unit economics

const fee1 = own(msoUnitEconomics, "msoFee1");
const cost1 = own(msoUnitEconomics, "msoCost1");
const gross1 = own(msoUnitEconomics, "msoGross");
const margin1 = own(msoUnitEconomics, "msoMargin1");
const margin5Target = own(msoMaturity, "msoMargin5");
const vcp1 = own(memberValueCapture, "vcpYear1");

/** Version 1 (before the visual refinement of 2026-12-14). Kept so old releases re-render identically. */
export const summaryUnitEconomicsV1: ExhibitDef<R> = {
  exhibitId: "summary.unit-economics",
  version: 1,
  engine: "investor-v5",
  title: "Firm-MSO unit economics",
  question: "Does a representative Firm-MSO earn a margin over its delivery cost, and how does that margin mature?",
  conclusion: (r) => {
    const base = msoUnitEconomics.conclusion(r);
    const path = msoMaturity.conclusion(r);
    return `${base} ${path}`;
  },
  metrics: [fee1, cost1, gross1, margin1, margin5Target, vcp1],
  periods: YEARS,
  series: [
    {
      seriesId: "margin",
      label: "Gross margin, before central cost (Years 2 to 5 a target)",
      unit: "percent",
      kind: "line",
      values: (r) => r.maturity.map((y) => y.margin),
    },
  ],
  table: {
    columns: ["Measure", "Year 1", "Year 2 (target)", "Year 3 (target)", "Year 4 (target)", "Year 5 (target)"],
    rows: (r) => [
      { label: "Contracted fee", cells: r.maturity.map((y) => y.revenue), unit: "usd-k" },
      { label: "Delivery cost", cells: r.maturity.map((y) => y.cost), unit: "usd-k" },
      { label: "Gross profit", cells: r.maturity.map((y) => y.gross), unit: "usd-k" },
      { label: "Gross margin", cells: r.maturity.map((y) => y.margin), unit: "percent" },
    ],
  },
  dependsOn: {
    outputs: unique([...msoUnitEconomics.dependsOn.outputs, ...msoMaturity.dependsOn.outputs, "member.vcp"]),
    parameters: unique([...msoUnitEconomics.dependsOn.parameters, ...msoMaturity.dependsOn.parameters]),
  },
  methodology:
    "One representative Firm-MSO at full scope: with a firm mix it is the mix-weighted average Firm-MSO, with every firm Medium the base terms. The contracted fee less delivery cost gives gross profit before central cost. Margin expansion after Year 1 comes from technology-led productivity after readiness and retirement and is a target, not a result. The Value Capture Premium is the member's analysis against its comparable baseline; it is never Spaarke revenue.",
  qualifications: [ILLUSTRATIVE, "Before central cost.", "Margin expansion is a target, not a result.", "The Value Capture Premium is analysis, not revenue."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/** Year 1 delivery cost as a share of the Year 1 contracted fee, in percent (derived); null when the fee is not positive. */
const costShare1: MetricDef<R> = {
  metricId: "msoCostShare1",
  label: "Year 1 delivery cost as a share of the contracted fee (derived)",
  unit: "percent",
  period: "year",
  read: (r) => derivedShare(r.maturity[0].cost, r.maturity[0].revenue),
  format: percent,
  empty: "Not defined",
};

/** Year 5 (target) less Year 1 gross margin, in percentage points (derived); null when either margin is not defined. */
const marginChange: MetricDef<R> = {
  metricId: "msoMarginChange",
  label: "Gross margin change, Year 1 to Year 5 target, percentage points (derived)",
  unit: "percent",
  period: "year",
  read: (r) => {
    const a = r.maturity[0].margin;
    const b = r.maturity[4].margin;
    return a === null || b === null ? null : b - a;
  },
  format: (n) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(n).toFixed(1)} percentage points`,
  empty: "Not defined",
};

/**
 * Version 2 (visual refinement, 2026-12-14): adds the Year 1 delivery-cost
 * share of the fee and the Year 1 to Year 5 margin change, both derived from
 * engine fields of the representative Firm-MSO, for the fee split and the
 * margin comparison.
 */
export const summaryUnitEconomics: ExhibitDef<R> = {
  ...summaryUnitEconomicsV1,
  version: 2,
  metrics: [...summaryUnitEconomicsV1.metrics, costShare1, marginChange],
  methodology:
    summaryUnitEconomicsV1.methodology +
    " The delivery-cost share is derived as Year 1 delivery cost over the Year 1 contracted fee; the margin change is the Year 5 target gross margin less the Year 1 gross margin, in percentage points.",
  qualifications: [...summaryUnitEconomicsV1.qualifications, "The delivery-cost share and the margin change are derived from engine outputs; neither is defined without a fee."],
};

// --------------------------------------------------- D. Operating leverage

const centralShareSeries = (r: R) => r.network.annual.map((y) => derivedShare(y.central, y.revenue));

export const summaryOperatingLeverage: ExhibitDef<R> = {
  exhibitId: "summary.operating-leverage",
  version: 1,
  engine: "investor-v5",
  title: "Operating leverage",
  question: "Does the Firm-MSO delivery margin hold while central expenditure falls as a share of revenue?",
  conclusion: (r) => {
    const a = r.network.annual;
    const share1 = derivedShare(a[0].central, a[0].revenue);
    const share5 = derivedShare(a[4].central, a[4].revenue);
    if (share5 === null) return "The network earns no recognized revenue in Year 5, so central expenditure has no revenue to spread over.";
    const from = share1 === null ? "" : ` from ${percent(share1)} in Year 1`;
    const direction = share1 !== null && share5 > share1 ? "rises" : "falls";
    return `Central expenditure ${direction}${from} to ${percent(share5)} of revenue in Year 5, while the Firm-MSO delivery margin is ${percent(a[4].margin ?? 0)} in Year 5.`;
  },
  metrics: [
    own(financeFiveYearSummary, "margin5"),
    {
      metricId: "centralShare5",
      label: "Year 5 central expenditure as a share of revenue (derived)",
      unit: "percent",
      period: "year",
      read: (r) => derivedShare(r.network.annual[4].central, r.network.annual[4].revenue),
      format: percent,
      empty: "Not defined",
    },
  ],
  periods: YEARS,
  series: [
    { seriesId: "deliveryMargin", label: "Firm-MSO delivery margin", unit: "percent", kind: "line", values: (r) => r.network.annual.map((y) => y.margin) },
    { seriesId: "centralShare", label: "Central expenditure, share of revenue (derived)", unit: "percent", kind: "line", values: centralShareSeries },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Recognized revenue", cells: r.network.annual.map((y) => y.revenue), unit: "usd" },
      { label: "Firm-MSO delivery cost", cells: r.network.annual.map((y) => y.delivery), unit: "usd" },
      { label: "Central expenditure", cells: r.network.annual.map((y) => y.central), unit: "usd" },
      { label: "Firm-MSO delivery margin", cells: r.network.annual.map((y) => y.margin), unit: "percent" },
      { label: "Central expenditure, share of revenue (derived)", cells: centralShareSeries(r), unit: "percent" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.revenue", "network.annual.delivery", "network.annual.central", "network.annual.margin"],
    parameters: unique([...financeFiveYearSummary.dependsOn.parameters, "scaleBudget"]),
  },
  methodology:
    "From the annual network schedules: the Firm-MSO delivery margin is recognized revenue less delivery cost, over revenue (an engine output). Central expenditure as a share of revenue is derived here as the year's central cost over the year's recognized revenue.",
  qualifications: [ILLUSTRATIVE, "The central share is derived from two engine outputs; it is not defined in a year without revenue."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

// -------------------------------------------------- E. Capital sufficiency

const f = (r: R) => r.network.funding;
const usd = (id: string, label: string, read: (r: R) => number | null | undefined): MetricDef<R> => ({
  metricId: id,
  label,
  unit: "usd",
  period: "point",
  read: (r) => read(r) ?? null,
  format: millions,
});

const capitalMetrics: MetricDef<R>[] = [
  usd("capitalSelected", "Selected funding", (r) => f(r).capitalSelected),
  own(capitalFundingSummary, "raise"),
  usd("fundingToSustainability", "Funding through sustainability, before reserve", (r) => f(r).fundingToSustainability),
  own(capitalMonthlyCash, "trough"),
  own(capitalMonthlyCash, "troughMonth"),
  { metricId: "firstNegativeMonth", label: "First month below zero", unit: "count", period: "month", read: (r) => f(r).firstBreachMonth, format: monthText, empty: "Never" },
  usd("minimumLiquidity", "Minimum liquidity", (r) => f(r).minimumLiquidity),
  usd("gapToZero", "Gap to zero", (r) => f(r).gapToZero),
  usd("gapToMinimum", "Gap to the minimum liquidity", (r) => f(r).gapToMinimum),
  { metricId: "sustainedMonth", label: "Sustained positive monthly cash flow from", unit: "count", period: "month", read: (r) => f(r).firstSustainedPositiveMonth, format: monthText, empty: "Not within 60 months" },
];

/** The capital assessment (two flags: cash-flow sustainability and funding sufficiency), from the engine's funding summary. */
export const capitalAssessment = (r: R): FundingAssessment => assessFunding(r.network.funding, r.network.annual[4].ebitda);

export const summaryCapital: ExhibitDef<R> = {
  exhibitId: "summary.capital",
  version: 1,
  engine: "investor-v5",
  title: "Capital sufficiency",
  question: "Does the selected funding carry the plan to sustained positive cash flow, above zero and above the minimum liquidity?",
  conclusion: (r) => {
    const a = capitalAssessment(r);
    return `${a.headline}. ${a.detail}`;
  },
  metrics: capitalMetrics,
  periods: MONTHS,
  series: [{ seriesId: "cash", label: "Cash balance", unit: "usd", kind: "line", values: (r) => r.network.rows.map((m) => m.cash) }],
  table: {
    columns: ["Measure", "Value"],
    rows: (r) =>
      capitalMetrics.map((m) => {
        const v = m.read(r);
        return { label: m.label, cells: [v === null ? (m.empty ?? "N/A") : m.unit === "usd" ? v : m.format(v)], unit: m.unit === "usd" ? ("usd" as const) : ("text" as const) };
      }),
  },
  dependsOn: {
    outputs: unique([
      ...capitalMonthlyCash.dependsOn.outputs,
      ...capitalFundingSummary.dependsOn.outputs,
      "network.funding.capitalSelected",
      "network.funding.autoRaise24",
      "network.funding.fundingToSustainability",
      "network.funding.minimumLiquidity",
      "network.funding.gapToZero",
      "network.funding.gapToMinimum",
      "network.funding.minimumBreaches",
      "network.funding.firstSustainedPositiveMonth",
      "network.annual.ebitda",
    ]),
    parameters: unique([...capitalMonthlyCash.dependsOn.parameters, ...capitalFundingSummary.dependsOn.parameters]),
  },
  methodology:
    "Cash follows the scenario's funding events; no deficit is filled by financing outside the scenario. Two separate flags: cash-flow sustainability (monthly operating cash flow turns and stays positive within 60 months) and funding sufficiency (cash stays above zero and above the minimum liquidity with the selected funding). Positive Year 5 EBITDA alone never reads as sustainable. Funding through sustainability is the external funding that keeps cash at or above zero through month 60, before any reserve.",
  qualifications: [ILLUSTRATIVE, "Not funding advice and not the terms of any raise.", "Through month 60 only."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

// ----------------------------------------------------------- the dashboard

/** The dashboard's exhibits, in display order (blocks A to E; F is R6, resolved by staff hosts only). */
export const SUMMARY_DASHBOARD_EXHIBITS = [summaryKpis, summaryTrajectory, summaryNetwork, summaryUnitEconomics, summaryOperatingLeverage, summaryCapital] as const;

/**
 * The investor story's order (2026-12-16): why firms join, one Firm-MSO by contract year, the portfolio, the parent, cash and
 * capital, and what has to be true. Each card names the canonical exhibit it draws.
 */
export const SUMMARY_STORY = [
  { key: "recurring", exhibitId: "revenue.recurring", eyebrow: "01 / Revenue and growth" },
  { key: "payback", exhibitId: "mso.member-payback", eyebrow: "02 / Unit economics" },
  { key: "leverage", exhibitId: "scale.revenue-delivery", eyebrow: "03 / Operating leverage" },
  { key: "capital", exhibitId: "summary.capital", eyebrow: "04 / Capital efficiency" },
  { key: "member", exhibitId: "member.value-waterfall", eyebrow: "05 / Member value" },
  { key: "growth", exhibitId: "member.scale-economics", eyebrow: "06 / Member scale economics" },
  { key: "risks", exhibitId: "capital.tornado", eyebrow: "Sensitivities" },
] as const;

/** A drill-down link: what it opens and how it reads. */
export type SummaryLink = { label: string; target: ReportTarget };

const link = (label: string, report: string, exhibit: string): SummaryLink => ({ label, target: { report, tab: "analysis", exhibit } });

/**
 * Where each block drills into: the owning report's Analysis view and exhibit.
 * The first link is primary: its report's Data and Assumptions views complete
 * the block's footer ("Source report / View data / Assumptions").
 */
export const SUMMARY_SOURCES: Record<string, SummaryLink[]> = {
  "summary.kpis": [link("Financial Performance", "financial-performance", "finance.five-year-summary")],
  "summary.assessment": [link("Capital Efficiency & Productivity", "capital-requirements", "capital.funding-summary")],
  "summary.trajectory": [link("Financial Performance", "financial-performance", "finance.five-year-summary")],
  "summary.network": [link("Enterprise Scale", "enterprise-scale", "network.annual-revenue")],
  "member.value-capture": [link("Member Value", "member-value", "member.value-capture")],
  "summary.unit-economics": [link("Firm-MSO Profitability", "mso-profitability", "mso.unit-economics")],
  "summary.operating-leverage": [
    link("Enterprise Scale", "enterprise-scale", "scale.operating-leverage"),
    link("Firm-MSO Profitability", "mso-profitability", "mso.maturity"),
  ],
  "summary.capital": [link("Capital Efficiency & Productivity", "capital-requirements", "capital.monthly-cash")],
  "summary.investment": [link("Enterprise & Investment Value", "investment-value", "investment.valuation-matrix")],
  "mso.contract-year": [link("Firm-MSO Profitability", "mso-profitability", "mso.contract-year")],
  "scale.seasoned-margin": [link("Enterprise Scale", "enterprise-scale", "scale.seasoned-margin")],
  "finance.contribution-bridge": [link("Financial Performance", "financial-performance", "finance.contribution-bridge")],
  "capital.tornado": [link("Capital Efficiency & Productivity", "capital-requirements", "capital.tornado")],
  "revenue.recurring": [link("Enterprise Scale", "enterprise-scale", "revenue.recurring")],
  "mso.member-payback": [link("Firm-MSO Profitability", "mso-profitability", "mso.member-payback")],
  "scale.revenue-delivery": [link("Financial Performance", "financial-performance", "scale.revenue-delivery")],
  "member.value-waterfall": [link("Member Value", "member-value", "member.value-waterfall")],
  "member.scale-economics": [link("Member Value", "member-value", "member.scale-economics")],
};

/** The Firm-MSO detail behind block 04's progressive disclosure: the margin path and the productivity ledger. */
export const UNIT_ECONOMICS_DETAIL: SummaryLink[] = [
  link("Margin maturity", "mso-profitability", "mso.maturity"),
  link("Released hours and productivity", "mso-profitability", "mso.released-hours"),
];

/** Where each headline KPI drills into. */
export const KPI_SOURCES: Record<string, SummaryLink> = {
  firms5: link("Enterprise Scale", "enterprise-scale", "network.annual-revenue"),
  revenue5: link("Enterprise Scale", "enterprise-scale", "network.annual-revenue"),
  ebitda5: link("Financial Performance", "financial-performance", "finance.five-year-summary"),
  ebitdaMargin5: link("Financial Performance", "financial-performance", "finance.five-year-summary"),
  capitalNeeded: link("Capital Efficiency & Productivity", "capital-requirements", "capital.funding-summary"),
  fundingSelected: link("Capital Efficiency & Productivity", "capital-requirements", "capital.funding-summary"),
  cashPositive: link("Capital Efficiency & Productivity", "capital-requirements", "capital.monthly-cash"),
};

/** The Data view of a link's report (level 3 of the drill-down). */
export const dataTarget = (t: ReportTarget): ReportTarget => ({ report: t.report, tab: "data" });

/** The Assumptions view of a link's report (level 4 of the drill-down). */
export const assumptionsTarget = (t: ReportTarget): ReportTarget => ({ report: t.report, tab: "assumptions" });
