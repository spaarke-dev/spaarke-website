/**
 * Exhibit `finance.five-year-summary` (BP-03 task 032, report R4).
 *
 * Five years from recognized revenue to operating EBITDA and operating cash
 * flow. Labels follow decision M8 ("Operating EBITDA, before capex and tax").
 * Capex, tax and payables are not in the investor engine; per decision M7
 * the table shows them as "Not modeled" text, never as zeros.
 *
 * Pure selection of investor-v5 `network().annual`.
 */
import { millions, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "network">;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
export const NOT_MODELED = "Not modeled";
const EBITDA = "Operating EBITDA, before capex and tax";

const ebitda5: MetricDef<R> = { metricId: "ebitda5", label: "Year 5 operating EBITDA, before capex and tax", unit: "usd", period: "year", read: (r) => r.network.annual[4].ebitda, format: millions };
const ebitda1: MetricDef<R> = { metricId: "ebitda1", label: "Year 1 operating EBITDA, before capex and tax", unit: "usd", period: "year", read: (r) => r.network.annual[0].ebitda, format: millions };
const margin5: MetricDef<R> = { metricId: "margin5", label: "Year 5 gross margin", unit: "percent", period: "year", read: (r) => r.network.annual[4].margin, format: (n) => pct(n) };
const ocf5: MetricDef<R> = { metricId: "ocf5", label: "Year 5 operating cash flow", unit: "usd", period: "year", read: (r) => r.network.annual[4].operatingCashFlow, format: millions };

function conclusion(r: R): string {
  const a = r.network.annual;
  const y5 = a[4];
  if (y5.ebitda < 0) {
    return `Operating EBITDA, before capex and tax, is still negative in Year 5 at ${millions(y5.ebitda)}, on revenue of ${millions(y5.revenue)}; the scenario does not reach operating profit within five years.`;
  }
  const firstPositive = a.findIndex((y) => y.ebitda >= 0);
  const dips = a.some((y, i) => i > firstPositive && y.ebitda < 0);
  const turn = firstPositive === 0 ? "is positive from Year 1" : `turns positive in Year ${firstPositive + 1}`;
  const cash = y5.operatingCashFlow < 0 ? ` Operating cash flow is still negative in Year 5 at ${millions(y5.operatingCashFlow)}.` : "";
  const dip = dips ? " It falls back below zero in at least one later year." : "";
  return `Operating EBITDA, before capex and tax, ${turn} and reaches ${millions(y5.ebitda)} in Year 5 on revenue of ${millions(y5.revenue)}.${dip}${cash}`;
}

export const financeFiveYearSummary: ExhibitDef<R> = {
  exhibitId: "finance.five-year-summary",
  version: 1,
  engine: "investor-v5",
  title: "Five-year financial summary",
  question: "How does scale translate into operating earnings and cash?",
  conclusion,
  metrics: [ebitda5, ebitda1, margin5, ocf5],
  periods: YEARS,
  series: [
    { seriesId: "revenue", label: "Recognized revenue", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.revenue) },
    { seriesId: "gross", label: "Gross profit", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.gross) },
    { seriesId: "ebitda", label: EBITDA, unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.ebitda) },
    { seriesId: "operatingCashFlow", label: "Operating cash flow", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.operatingCashFlow) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Recognized revenue", cells: r.network.annual.map((y) => y.revenue), unit: "usd" },
      { label: "Gross profit", cells: r.network.annual.map((y) => y.gross), unit: "usd" },
      { label: "Central cost", cells: r.network.annual.map((y) => y.central), unit: "usd" },
      { label: "Launch expense", cells: r.network.annual.map((y) => y.launchExpense), unit: "usd" },
      { label: EBITDA, cells: r.network.annual.map((y) => y.ebitda), unit: "usd" },
      { label: "Operating cash flow", cells: r.network.annual.map((y) => y.operatingCashFlow), unit: "usd" },
      { label: "Capital expenditure", cells: YEARS.map(() => NOT_MODELED), unit: "text" },
      { label: "Income tax", cells: YEARS.map(() => NOT_MODELED), unit: "text" },
      { label: "Payables", cells: YEARS.map(() => NOT_MODELED), unit: "text" },
    ],
  },
  dependsOn: {
    outputs: [
      "network.annual.revenue",
      "network.annual.gross",
      "network.annual.margin",
      "network.annual.central",
      "network.annual.launchExpense",
      "network.annual.ebitda",
      "network.annual.operatingCashFlow",
    ],
    parameters: [
      "launches1",
      "launches2",
      "launches3",
      "launches4",
      "launches5",
      "launchDelay",
      "activationRamp",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "comparableBaseline",
      "feeEscalation",
      "costPersonnel",
      "costTechnology",
      "costOther",
      "direct1",
      "direct2",
      "indirectShare",
      "centralGrowth",
      "capacityMode",
      "launchExpense",
      "collectionLag",
      "otherWorkingCapital",
    ],
  },
  methodology:
    "Gross profit is recognized revenue less planned delivery cost. Operating EBITDA, before capex and tax, is gross profit less central cost and launch expense. Operating cash flow is cash collected less delivery cost, central cost, launch expense and other working capital. Capex, tax and payables are not modeled in the investor engine, so EBITA equals EBITDA and free cash flow equals operating cash flow; the approved Business Plan carries the full statements.",
  qualifications: [
    "Illustrative scenario, not a forecast.",
    "Operating EBITDA, before capex and tax; not audited statements.",
    "Capex, tax and payables are not modeled and are shown as such, not as zero.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};
