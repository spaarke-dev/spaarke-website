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

// ---------------------------------------------------------------------------
// Version 2 (engine 05.19): below EBITDA to net income, and free cash flow
// ---------------------------------------------------------------------------

const entered = (r: R) => r.network.financials.entered;
const at5 = (r: R) => r.network.annual[4];
const NOT_MEANINGFUL = "Not meaningful";

const depreciation5: MetricDef<R> = { metricId: "depreciation5", label: "Year 5 depreciation", unit: "usd", period: "year", read: (r) => (entered(r).capex ? at5(r).depreciation : null), format: millions, empty: NOT_MODELED };
const ebit5: MetricDef<R> = { metricId: "ebit5", label: "Year 5 EBIT (operating EBITDA less depreciation)", unit: "usd", period: "year", read: (r) => at5(r).ebit, format: millions };
const tax5: MetricDef<R> = { metricId: "tax5", label: "Year 5 income tax", unit: "usd", period: "year", read: (r) => (entered(r).tax ? at5(r).tax : null), format: millions, empty: NOT_MODELED };
const netIncome5: MetricDef<R> = { metricId: "netIncome5", label: "Year 5 net income", unit: "usd", period: "year", read: (r) => at5(r).netIncome, format: millions };
const capex5: MetricDef<R> = { metricId: "capex5", label: "Year 5 capital expenditure", unit: "usd", period: "year", read: (r) => (entered(r).capex ? at5(r).capex : null), format: millions, empty: NOT_MODELED };
const fcf5: MetricDef<R> = { metricId: "fcf5", label: "Year 5 free cash flow, after capex and tax", unit: "usd", period: "year", read: (r) => at5(r).freeCashFlow, format: millions };
const fcfMargin5: MetricDef<R> = { metricId: "fcfMargin5", label: "Year 5 free cash flow margin", unit: "percent", period: "year", read: (r) => at5(r).fcfMargin, format: (n) => pct(n), empty: NOT_MEANINGFUL };
const ruleOf40Ebitda5: MetricDef<R> = {
  metricId: "ruleOf40Ebitda5",
  label: "Year 5 Rule of 40: revenue growth plus EBITDA margin",
  unit: "percent",
  period: "year",
  read: (r) => at5(r).ruleOf40,
  format: (n) => pct(n),
  empty: NOT_MEANINGFUL,
};
const ruleOf40Fcf5: MetricDef<R> = {
  metricId: "ruleOf40Fcf5",
  label: "Year 5 Rule of 40: revenue growth plus free cash flow margin",
  unit: "percent",
  period: "year",
  read: (r) => at5(r).ruleOf40Fcf,
  format: (n) => pct(n),
  empty: NOT_MEANINGFUL,
};

/** A row of figures when its input is entered, otherwise "Not modeled" text, never zeros (decision M7). */
const modeledRow = (label: string, on: boolean, cells: number[]) => (on ? { label, cells, unit: "usd" as const } : { label, cells: YEARS.map(() => NOT_MODELED), unit: "text" as const });
const percentRow = (label: string, cells: (number | null)[]) => ({ label, cells, unit: "percent" as const });

/**
 * Version 2 (engine 05.19): the same summary carried below EBITDA. Depreciation
 * of the capital expenditure gives EBIT; income tax on positive EBIT after
 * losses carried forward gives net income; operating cash flow less capex and
 * tax paid gives free cash flow, with its margin and the Rule of 40. Capex,
 * depreciation and tax read "Not modeled" while their inputs are not entered.
 * Version 1 stays registered so old releases re-render identically.
 */
export const financeFiveYearSummaryV2: ExhibitDef<R> = {
  ...financeFiveYearSummary,
  version: 2,
  conclusion: (r) => {
    const on = entered(r);
    const y5 = at5(r);
    if (!on.capex && !on.tax) return conclusion(r);
    return `${conclusion(r)} After depreciation and income tax, Year 5 net income is ${millions(y5.netIncome)}, and free cash flow after capex and tax is ${millions(y5.freeCashFlow)}.`;
  },
  metrics: [ebitda5, ebitda1, margin5, ocf5, depreciation5, ebit5, tax5, netIncome5, capex5, fcf5, fcfMargin5, ruleOf40Ebitda5, ruleOf40Fcf5],
  series: [
    ...financeFiveYearSummary.series,
    { seriesId: "netIncome", label: "Net income", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.netIncome) },
    { seriesId: "freeCashFlow", label: "Free cash flow, after capex and tax", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.freeCashFlow) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => {
      const a = r.network.annual;
      const on = entered(r);
      return [
        { label: "Recognized revenue", cells: a.map((y) => y.revenue), unit: "usd" },
        percentRow("Revenue growth over the prior year", a.map((y) => y.revenueGrowth)),
        { label: "Gross profit", cells: a.map((y) => y.gross), unit: "usd" },
        { label: "Central cost", cells: a.map((y) => y.central), unit: "usd" },
        { label: "Launch expense", cells: a.map((y) => y.launchExpense), unit: "usd" },
        modeledRow("Bad debt", on.badDebt, a.map((y) => y.badDebt)),
        { label: EBITDA, cells: a.map((y) => y.ebitda), unit: "usd" },
        percentRow("EBITDA margin", a.map((y) => y.ebitdaMargin)),
        modeledRow("Depreciation", on.capex, a.map((y) => y.depreciation)),
        { label: "EBIT", cells: a.map((y) => y.ebit), unit: "usd" },
        modeledRow("Income tax", on.tax, a.map((y) => y.tax)),
        { label: "Net income", cells: a.map((y) => y.netIncome), unit: "usd" },
        { label: "Operating cash flow", cells: a.map((y) => y.operatingCashFlow), unit: "usd" },
        modeledRow("Capital expenditure", on.capex, a.map((y) => y.capex)),
        modeledRow("Income tax paid", on.tax, a.map((y) => y.taxPaid)),
        { label: "Free cash flow, after capex and tax", cells: a.map((y) => y.freeCashFlow), unit: "usd" },
        percentRow("Free cash flow margin", a.map((y) => y.fcfMargin)),
        percentRow("Rule of 40: revenue growth plus EBITDA margin", a.map((y) => y.ruleOf40)),
        percentRow("Rule of 40: revenue growth plus free cash flow margin", a.map((y) => y.ruleOf40Fcf)),
        modeledRow("Payables at year end", on.payables, a.map((y) => y.payables)),
      ];
    },
  },
  dependsOn: {
    outputs: [
      ...financeFiveYearSummary.dependsOn.outputs,
      "network.annual.revenueGrowth",
      "network.annual.badDebt",
      "network.annual.ebitdaMargin",
      "network.annual.depreciation",
      "network.annual.ebit",
      "network.annual.tax",
      "network.annual.netIncome",
      "network.annual.capex",
      "network.annual.taxPaid",
      "network.annual.freeCashFlow",
      "network.annual.fcfMargin",
      "network.annual.ruleOf40",
      "network.annual.ruleOf40Fcf",
      "network.annual.payables",
      "network.financials.entered",
    ],
    parameters: [...financeFiveYearSummary.dependsOn.parameters, "capex1", "capex2", "capex3", "capex4", "capex5", "depreciationLife", "taxRate", "payablesDays", "badDebtRate", "onboardingLimit"],
  },
  methodology:
    "Gross profit is recognized revenue less planned delivery cost. Operating EBITDA is gross profit less central cost, launch expense and bad debt (the share of billed revenue never collected). EBIT is EBITDA less straight-line depreciation of the capital expenditure, from the month it is spent; the model has no interest, so EBIT is the pre-tax income. Income tax is the tax rate on each year's positive EBIT after losses carried forward from earlier years, booked and paid in the year's last month; net income is EBIT less income tax. Operating cash flow is cash collected, net of bad debt, less operating costs paid after the payables days and other working capital. Free cash flow is operating cash flow less capital expenditure and income tax paid. Revenue growth is recognized revenue over the prior year's. The Rule of 40 adds revenue growth to the EBITDA margin; the variant adds it to the free cash flow margin. Both are undefined in Year 1.",
  qualifications: [
    "Illustrative scenario, not a forecast.",
    "Operating EBITDA, EBIT and net income from the scenario's inputs; not audited statements.",
    "Capex, depreciation, income tax and payables read Not modeled while their inputs are not entered, not zero.",
  ],
};
