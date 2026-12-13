/**
 * A synthetic test exhibit for the renderer preview and tests (BP-03 task
 * 006). Not registered in the library: the real `network.annual-revenue`
 * exhibit arrives with task 010. Pure selections of investor-v5 outputs, no
 * arithmetic and no figures; hosts pass a result from the synthetic fixture.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { INVESTOR_METRICS } from "@/lib/reports/metrics";
import type { ExhibitDef } from "@/lib/reports/types";

type R = InvestorV5Outputs;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

export const PREVIEW_EXHIBIT: ExhibitDef<R> = {
  exhibitId: "preview.annual-revenue",
  version: 1,
  title: "Network revenue and EBITDA by year (preview)",
  question: "How do the network's revenue and EBITDA develop over five years?",
  conclusion: (r) => {
    const first = r.network.annual[0].revenue;
    const last = r.network.annual[4].revenue;
    const end = INVESTOR_METRICS.revenue5.format(last);
    if (last > first) return `Recognized revenue rises to ${end} in Year 5.`;
    if (last < first) return `Recognized revenue falls to ${end} in Year 5.`;
    return `Recognized revenue holds at ${end} in Year 5.`;
  },
  metrics: [INVESTOR_METRICS.revenue5, INVESTOR_METRICS.ebitda5, INVESTOR_METRICS.firms5],
  series: [
    { seriesId: "revenue", label: "Recognized revenue", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.revenue) },
    { seriesId: "ebitda", label: "EBITDA", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.ebitda) },
  ],
  periods: YEARS,
  table: {
    columns: ["Measure", ...YEARS],
    rows: (r) => [
      { label: "Recognized revenue", unit: "usd", cells: r.network.annual.map((y) => y.revenue) },
      { label: "Gross profit", unit: "usd", cells: r.network.annual.map((y) => y.gross) },
      { label: "EBITDA", unit: "usd", cells: r.network.annual.map((y) => y.ebitda) },
      { label: "Operating Firm-MSOs, year end", unit: "count", cells: r.network.annual.map((y) => y.live) },
    ],
  },
  dependsOn: { outputs: ["network.annual.revenue", "network.annual.gross", "network.annual.ebitda", "network.annual.live"], parameters: [] },
  methodology:
    "Annual figures are the engine's monthly network results summed by year: recognized revenue, gross profit after delivery cost, and EBITDA after central and launch costs. Firm-MSO counts are at year end.",
  qualifications: ["Synthetic test inputs, not Spaarke's assumptions.", "Rounded for display; the data table carries the engine's values in the stated unit."],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["staff"],
  status: "draft",
  engine: "investor-v5",
};
