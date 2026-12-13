/**
 * Exhibit `capital.monthly-cash` (BP-03 task 032, report R5).
 *
 * Sixty monthly closing cash balances with the scenario's funding, negative
 * values included: the model shows a shortfall and never fills it.
 *
 * Pure selection of investor-v5 `network().rows`, `annual` and `funding`.
 */
import { millions, num } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "network">;

const MONTHS = Array.from({ length: 60 }, (_, i) => `M${i + 1}`);
const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

const trough: MetricDef<R> = { metricId: "trough", label: "Lowest cash balance", unit: "usd", period: "point", read: (r) => r.network.funding.troughCash, format: millions };
const troughMonth: MetricDef<R> = { metricId: "troughMonth", label: "Month of the lowest cash balance", unit: "count", period: "month", read: (r) => r.network.funding.troughMonth, format: (n) => `Month ${num(n)}` };
const cash24: MetricDef<R> = { metricId: "cash24", label: "Cash at month 24", unit: "usd", period: "month", read: (r) => r.network.funding.cash24, format: millions };
const cash60: MetricDef<R> = { metricId: "cash60", label: "Cash at month 60", unit: "usd", period: "month", read: (r) => r.network.rows[59].cash, format: millions };

function conclusion(r: R): string {
  const f = r.network.funding;
  if (f.firstBreachMonth !== null) {
    return `Shortfall: cash goes below zero in month ${f.firstBreachMonth} and falls to ${millions(f.troughCash)} at its lowest, in month ${f.troughMonth}. The model shows the shortfall rather than filling it: it means more funding or different assumptions.`;
  }
  return `Cash stays above zero for all 60 months with the scenario's funding; the lowest balance is ${millions(f.troughCash)}, in month ${f.troughMonth}, and month 60 closes at ${millions(r.network.rows[59].cash)}.`;
}

export const capitalMonthlyCash: ExhibitDef<R> = {
  exhibitId: "capital.monthly-cash",
  version: 1,
  engine: "investor-v5",
  title: "Monthly cash",
  question: "How does the cash balance move over sixty months, and does it go below zero?",
  conclusion,
  metrics: [trough, troughMonth, cash24, cash60],
  periods: MONTHS,
  series: [
    { seriesId: "cash", label: "Cash balance", unit: "usd", kind: "area", values: (r) => r.network.rows.map((m) => m.cash) },
    { seriesId: "cumulative", label: "Cumulative operating cash flow", unit: "usd", kind: "line", values: (r) => r.network.rows.map((m) => m.cumulative) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Funding received", cells: r.network.annual.map((y) => y.financing), unit: "usd" },
      { label: "Operating cash flow", cells: r.network.annual.map((y) => y.operatingCashFlow), unit: "usd" },
      { label: "Cash at year end", cells: r.network.annual.map((y) => y.cashEnd), unit: "usd" },
    ],
  },
  dependsOn: {
    outputs: ["network.rows.cash", "network.rows.cumulative", "network.annual.financing", "network.annual.operatingCashFlow", "network.annual.cashEnd", "network.funding.troughCash", "network.funding.troughMonth", "network.funding.firstBreachMonth", "network.funding.cash24"],
    parameters: [
      "fundingMode",
      "seedAmount",
      "seedMonth",
      "openingCash",
      "reserve",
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
      "costPersonnel",
      "costTechnology",
      "costOther",
      "direct1",
      "direct2",
      "launchExpense",
      "collectionLag",
      "otherWorkingCapital",
    ],
  },
  methodology:
    "Cash is opening cash plus the funding events in the scenario (a fixed seed in its month, or the auto-sized raise in month 1) plus the cumulative operating cash flow. Operating cash flow is cash collected less delivery cost, central cost, launch expense and other working capital. A negative balance is a shortfall; no financing outside the scenario fills it.",
  qualifications: ["Illustrative scenario, not a forecast.", "Not funding advice and not the terms of any raise.", "Through month 60 only."],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};
