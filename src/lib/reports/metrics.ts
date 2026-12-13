/**
 * Metric definitions over the investor-v5 result (BP-03 contract L1).
 *
 * These are the library's form of the lab's figure registry (`FIGURES_V5`
 * in what-if-v5.ts): the same ids and labels, but each reads an already
 * calculated result instead of running the engine, so every surface reads
 * the same numbers from one snapshot. A test proves they equal FIGURES_V5.
 *
 * Pure selection: no arithmetic on financial quantities.
 */
import { millions, money, num, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { MetricDef } from "./types";

type R = InvestorV5Outputs;
const metric = (m: MetricDef<R>) => m;

export const INVESTOR_METRICS = {
  firms5: metric({ metricId: "firms5", label: "Year 5 operating Firm-MSOs", unit: "count", period: "year", read: (r) => r.network.annual[4].live, format: num }),
  revenue5: metric({ metricId: "revenue5", label: "Year 5 recognized revenue", unit: "usd", period: "year", read: (r) => r.network.annual[4].revenue, format: millions }),
  ebitda5: metric({ metricId: "ebitda5", label: "Year 5 EBITDA", unit: "usd", period: "year", read: (r) => r.network.annual[4].ebitda, format: millions }),
  ebitda1: metric({ metricId: "ebitda1", label: "Year 1 EBITDA", unit: "usd", period: "year", read: (r) => r.network.annual[0].ebitda, format: millions }),
  margin5: metric({ metricId: "margin5", label: "Year 5 gross margin", unit: "percent", period: "year", read: (r) => r.network.annual[4].margin, format: (n) => pct(n) }),
  raise: metric({ metricId: "raise", label: "Auto-sized 24-month raise", unit: "usd", period: "point", read: (r) => r.network.funding.autoRaise24, format: millions }),
  trough: metric({ metricId: "trough", label: "Lowest cash balance with the chosen funding", unit: "usd", period: "point", read: (r) => r.network.funding.troughCash, format: millions }),
  fee: metric({ metricId: "fee", label: "Year-one contracted fee", unit: "usd", period: "year", read: (r) => r.bridge.total, format: millions }),
  vcp: metric({ metricId: "vcp", label: "Value Capture Premium against the baseline, Year 1 (analysis)", unit: "usd", period: "year", read: (r) => r.member[0].vcp, format: money, analysis: true }),
  partnerProfit: metric({ metricId: "partnerProfit", label: "Profit per partner, Year 1", unit: "usd", period: "year", read: (r) => r.member[0].partnerAfter, format: money }),
  msoGross: metric({ metricId: "msoGross", label: "Firm-MSO Year 1 gross profit", unit: "usd", period: "year", read: (r) => r.maturity[0].gross, format: money }),
  msoGross5: metric({ metricId: "msoGross5", label: "Firm-MSO Year 5 gross profit", unit: "usd", period: "year", read: (r) => r.maturity[4].gross, format: money }),
  portfolioFees: metric({ metricId: "portfolioFees", label: "Portfolio annualized fees", unit: "usd", period: "steady-state", read: (r) => r.portfolio.revenue, format: millions }),
  portfolioGross: metric({ metricId: "portfolioGross", label: "Portfolio annual gross profit", unit: "usd", period: "steady-state", read: (r) => r.portfolio.gross, format: millions }),
  breakEven: metric({ metricId: "breakEven", label: "Steady-state break-even Firm-MSOs", unit: "count", period: "steady-state", read: (r) => r.scale.breakEven, format: num }),
  workflowSaving: metric({ metricId: "workflowSaving", label: "Annual savings", unit: "usd", period: "year", read: (r) => r.workflow.saving, format: money }),
  workflowRealized: metric({ metricId: "workflowRealized", label: "Realized savings, after the full technology cost", unit: "usd", period: "year", read: (r) => r.workflow.realized, format: money }),
  signed: metric({ metricId: "signed", label: "Expected signed members", unit: "count", period: "year", read: (r) => r.acquisition.signed, format: num }),
} satisfies Record<string, MetricDef<R>>;

export type InvestorMetricId = keyof typeof INVESTOR_METRICS;
