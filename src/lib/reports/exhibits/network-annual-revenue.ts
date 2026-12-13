/**
 * Exhibit `network.annual-revenue` (BP-03 task 010): the first shared exhibit
 * and the vertical slice through the lab, Our Pitch, the Business Plan,
 * Print Analysis and deck exports.
 *
 * Pure selection of investor-v5 `network().annual`; no arithmetic on
 * financial quantities. The conclusion compares figures the engine already
 * produced and states a decline as plainly as growth.
 */
import { millions, num } from "@/components/scenario/format";
import type { MetricDef, ExhibitDef } from "../types";

/**
 * What the exhibit reads: the five annual network rows. The investor-v5
 * result has this shape, and the Business Plan supplies it from its own
 * statements and operating months (`src/lib/plan/exhibit-sources.ts`), so the
 * lab and the plan render one definition.
 */
export type NetworkAnnualSource = {
  network: { annual: readonly { revenue: number; live: number; launches: number }[] };
};
type R = NetworkAnnualSource;

const revenue5: MetricDef<R> = { metricId: "revenue5", label: "Year 5 recognized revenue", unit: "usd", period: "year", read: (r) => r.network.annual[4].revenue, format: millions };
const firms5: MetricDef<R> = { metricId: "firms5", label: "Year 5 operating Firm-MSOs", unit: "count", period: "year", read: (r) => r.network.annual[4].live, format: num };

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

function conclusion(r: R): string {
  const a = r.network.annual;
  const first = a[0].revenue;
  const last = a[4].revenue;
  const live = a[4].live;
  const falls = a.some((y, i) => i > 0 && y.revenue < a[i - 1].revenue);
  if (last <= 0) return "The network earns no recognized revenue by Year 5 in this scenario.";
  if (last < first) return `Recognized revenue falls to ${millions(last)} in Year 5, below Year 1, with ${num(live)} Firm-MSOs operating.`;
  if (falls) return `Recognized revenue reaches ${millions(last)} in Year 5 with ${num(live)} Firm-MSOs operating, but it falls in at least one year along the way.`;
  return `Recognized revenue grows every year to ${millions(last)} in Year 5, with ${num(live)} Firm-MSOs operating.`;
}

export const networkAnnualRevenue: ExhibitDef<R> = {
  exhibitId: "network.annual-revenue",
  version: 1,
  engine: "investor-v5",
  title: "Network and revenue growth",
  question: "How fast does the network grow, and what revenue does it earn?",
  conclusion,
  metrics: [revenue5, firms5],
  periods: YEARS,
  series: [
    { seriesId: "revenue", label: "Recognized revenue", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.revenue) },
    { seriesId: "live", label: "Operating Firm-MSOs at year end", unit: "count", kind: "line", values: (r) => r.network.annual.map((y) => y.live) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "New launches", cells: r.network.annual.map((y) => y.launches), unit: "count" },
      { label: "Operating Firm-MSOs at year end", cells: r.network.annual.map((y) => y.live), unit: "count" },
      { label: "Recognized revenue", cells: r.network.annual.map((y) => y.revenue), unit: "usd" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.revenue", "network.annual.live", "network.annual.launches"],
    parameters: ["launches1", "launches2", "launches3", "launches4", "launches5", "launchDelay", "activationRamp", "pricingBasis", "priceAdjustment", "baseFee", "comparableBaseline", "feeEscalation"],
  },
  methodology:
    "Revenue is the sum of fees each Firm-MSO earns in the month, across every cohort, added up by year. Launches follow the scenario's schedule, delay and activation ramp. Only external fees count; analytical figures such as the Value Capture Premium are never revenue.",
  qualifications: [
    "Illustrative scenario, not a forecast.",
    "Launch counts are targets before delays; they are not guaranteed live counts.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};
