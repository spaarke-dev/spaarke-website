/**
 * Exhibit `finance.revenue-to-cash` (BP-03 task 032, report R4).
 *
 * Revenue earned, billed and collected by year, with the year-end balances
 * that sit between them (receivables, contract liabilities).
 *
 * Pure selection of investor-v5 `network().annual`; the conclusion only
 * compares figures the engine already produced.
 */
import { millions } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "network">;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

const collected5: MetricDef<R> = { metricId: "collected5", label: "Year 5 cash collected", unit: "usd", period: "year", read: (r) => r.network.annual[4].collected, format: millions };
const earned5: MetricDef<R> = { metricId: "earned5", label: "Year 5 revenue earned", unit: "usd", period: "year", read: (r) => r.network.annual[4].revenue, format: millions };
const receivables5: MetricDef<R> = { metricId: "receivables5", label: "Receivables at the end of Year 5", unit: "usd", period: "year", read: (r) => r.network.annual[4].receivables, format: millions };
const liabilities5: MetricDef<R> = { metricId: "contractLiabilities5", label: "Contract liabilities at the end of Year 5", unit: "usd", period: "year", read: (r) => r.network.annual[4].contractLiabilities, format: millions };

function conclusion(r: R): string {
  const a = r.network.annual;
  const y5 = a[4];
  if (y5.revenue <= 0) return "The network earns no revenue by Year 5 in this scenario, so there is nothing to bill or collect.";
  const trailing = a.filter((y) => y.collected < y.revenue).map((y) => `Year ${y.year}`);
  if (!trailing.length) return `Cash collected keeps pace with revenue earned in every year; Year 5 collections are ${millions(y5.collected)} on ${millions(y5.revenue)} earned.`;
  return `Collections trail revenue earned in ${trailing.join(", ")}. In Year 5, ${millions(y5.collected)} is collected against ${millions(y5.revenue)} earned, with ${millions(y5.receivables)} receivable at year end.`;
}

export const financeRevenueToCash: ExhibitDef<R> = {
  exhibitId: "finance.revenue-to-cash",
  version: 1,
  engine: "investor-v5",
  title: "Revenue earned, billed and collected",
  question: "How quickly does earned revenue become cash?",
  conclusion,
  metrics: [collected5, earned5, receivables5, liabilities5],
  periods: YEARS,
  series: [
    { seriesId: "earned", label: "Earned", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.revenue) },
    { seriesId: "billed", label: "Billed", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.billed) },
    { seriesId: "collected", label: "Collected", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.collected) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Revenue earned", cells: r.network.annual.map((y) => y.revenue), unit: "usd" },
      { label: "Billed", cells: r.network.annual.map((y) => y.billed), unit: "usd" },
      { label: "Collected", cells: r.network.annual.map((y) => y.collected), unit: "usd" },
      { label: "Receivables at year end", cells: r.network.annual.map((y) => y.receivables), unit: "usd" },
      { label: "Contract liabilities at year end", cells: r.network.annual.map((y) => y.contractLiabilities), unit: "usd" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.revenue", "network.annual.billed", "network.annual.collected", "network.annual.receivables", "network.annual.contractLiabilities"],
    parameters: ["baseBilling", "optionBilling", "advanceMonths", "collectionLag", "launches1", "launches2", "launches3", "launches4", "launches5", "launchDelay", "activationRamp", "pricingBasis", "priceAdjustment", "baseFee", "feeEscalation"],
  },
  methodology:
    "Revenue is earned as services are delivered, billed under the billing terms and collected after the collection lag. Advance billing shows as a contract liability; billed but uncollected amounts are receivables. Only external fees count.",
  qualifications: ["Illustrative scenario, not a forecast.", "Collections assume every invoice is paid after the lag; bad debt is not modeled."],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

// ---------------------------------------------------------------------------
// Version 2 (engine 05.19): bad debt, payables, and cash after capex and tax
// ---------------------------------------------------------------------------

const NOT_MODELED = "Not modeled";
const on = (r: R) => r.network.financials.entered;
const y5 = (r: R) => r.network.annual[4];

const badDebt5: MetricDef<R> = { metricId: "badDebt5", label: "Year 5 bad debt", unit: "usd", period: "year", read: (r) => (on(r).badDebt ? y5(r).badDebt : null), format: millions, empty: NOT_MODELED };
const payables5: MetricDef<R> = { metricId: "payables5", label: "Payables at the end of Year 5", unit: "usd", period: "year", read: (r) => (on(r).payables ? y5(r).payables : null), format: millions, empty: NOT_MODELED };
const operatingCashFlow5: MetricDef<R> = { metricId: "operatingCashFlow5", label: "Year 5 operating cash flow", unit: "usd", period: "year", read: (r) => y5(r).operatingCashFlow, format: millions };
const freeCashFlow5: MetricDef<R> = { metricId: "freeCashFlow5", label: "Year 5 free cash flow, after capex and tax", unit: "usd", period: "year", read: (r) => y5(r).freeCashFlow, format: millions };

const figures = (label: string, cells: number[]) => ({ label, cells, unit: "usd" as const });
const modeled = (label: string, entered: boolean, cells: number[]) => (entered ? figures(label, cells) : { label, cells: YEARS.map(() => NOT_MODELED), unit: "text" as const });

/**
 * Version 2 (engine 05.19): the same view of earned, billed and collected,
 * with the bad debt written off, the operating costs paid after the payables
 * days and the payables at year end, then operating cash flow to free cash
 * flow after capex and income tax paid. Bad debt, payables, capex and tax read
 * "Not modeled" while their inputs are not entered. Version 1 stays registered
 * so old releases re-render identically.
 */
export const financeRevenueToCashV2: ExhibitDef<R> = {
  ...financeRevenueToCash,
  version: 2,
  conclusion: (r) => {
    const base = conclusion(r);
    const a = y5(r);
    const parts: string[] = [];
    if (on(r).badDebt) parts.push(`${millions(a.badDebt)} of Year 5 billings is written off as bad debt`);
    if (on(r).payables) parts.push(`${millions(a.payables)} of operating cost is still payable at the end of Year 5`);
    return parts.length ? `${base} ${parts.join(", and ")}.`.replace(/^(.)/, (c) => c.toUpperCase()) : base;
  },
  metrics: [collected5, earned5, receivables5, liabilities5, badDebt5, payables5, operatingCashFlow5, freeCashFlow5],
  table: {
    columns: YEARS,
    rows: (r) => {
      const a = r.network.annual;
      const e = on(r);
      return [
        ...financeRevenueToCash.table.rows(r),
        modeled("Bad debt written off", e.badDebt, a.map((y) => y.badDebt)),
        modeled("Operating costs paid", e.payables, a.map((y) => y.costsPaid)),
        modeled("Payables at year end", e.payables, a.map((y) => y.payables)),
        figures("Operating cash flow", a.map((y) => y.operatingCashFlow)),
        modeled("Capital expenditure", e.capex, a.map((y) => y.capex)),
        modeled("Income tax paid", e.tax, a.map((y) => y.taxPaid)),
        figures("Free cash flow, after capex and tax", a.map((y) => y.freeCashFlow)),
      ];
    },
  },
  dependsOn: {
    outputs: [
      ...financeRevenueToCash.dependsOn.outputs,
      "network.annual.badDebt",
      "network.annual.costsPaid",
      "network.annual.payables",
      "network.annual.operatingCashFlow",
      "network.annual.capex",
      "network.annual.taxPaid",
      "network.annual.freeCashFlow",
      "network.financials.entered",
    ],
    parameters: [...financeRevenueToCash.dependsOn.parameters, "badDebtRate", "payablesDays", "capex1", "capex2", "capex3", "capex4", "capex5", "taxRate", "depreciationLife"],
  },
  methodology:
    "Revenue is earned as services are delivered, billed under the billing terms and collected after the collection lag, less the bad debt share of billed revenue, which is never collected. Advance billing shows as a contract liability; billed but uncollected amounts are receivables. Operating costs (delivery, central and launch cost) are paid after the days payable outstanding; those not yet paid are payables. Operating cash flow is cash collected less operating costs paid and other working capital; free cash flow is operating cash flow less capital expenditure and income tax paid. Only external fees count.",
  qualifications: ["Illustrative scenario, not a forecast.", "Bad debt, payables, capex and income tax read Not modeled while their inputs are not entered, not zero."],
};
