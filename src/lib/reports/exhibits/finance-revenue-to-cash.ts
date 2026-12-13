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
