/**
 * Exhibit `scale.operating-leverage` (BP-03 task 032, report R3).
 *
 * The two layers of operating leverage: the lean-operator view at the
 * scenario's network size (central cost share, revenue per central dollar,
 * break-even size, stepped capacity) and the five-year network, where central
 * cost is set against the revenue and gross profit of a growing network.
 *
 * Pure selection of investor-v5 `scale`, `capacity` and `network().annual`;
 * the conclusion only compares figures the engine already produced.
 */
import { millions, money, num, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "network" | "scale" | "capacity">;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const multiple = (n: number) => `${n.toFixed(1)}x`;

const centralShare: MetricDef<R> = { metricId: "centralShare", label: "Central cost as a share of revenue", unit: "percent", period: "steady-state", read: (r) => r.scale.centralShare, format: (n) => pct(n) };
const perCentralDollar: MetricDef<R> = { metricId: "revenuePerCentralDollar", label: "Revenue per central dollar", unit: "multiple", period: "steady-state", read: (r) => r.scale.revenuePerCentralDollar, format: multiple };
const centralPerMso: MetricDef<R> = { metricId: "centralPerMso", label: "Central cost per MSO", unit: "usd-k", period: "steady-state", read: (r) => r.scale.centralPerMso, format: money };
const breakEven: MetricDef<R> = { metricId: "breakEven", label: "Steady-state break-even MSOs", unit: "count", period: "steady-state", read: (r) => r.scale.breakEven, format: num };
const capacityShare: MetricDef<R> = { metricId: "capacityShare", label: "Central cost as a share of annualized fees, stepped capacity", unit: "percent", period: "steady-state", read: (r) => r.capacity.share, format: (n) => pct(n) };

function conclusion(r: R): string {
  const s = r.scale;
  if (s.centralShare === null || s.revenuePerCentralDollar === null) return `At ${num(s.members)} Firm-MSOs the network earns no fees, so central cost has no revenue to spread over.`;
  const lead = `At ${num(s.members)} Firm-MSOs, central cost is ${pct(s.centralShare)} of revenue and each central dollar supports ${multiple(s.revenuePerCentralDollar)} in revenue.`;
  const cover =
    s.breakEven === null
      ? " Gross profit per Firm-MSO is not positive, so no network size covers the central budget."
      : s.afterCentral < 0
        ? ` Gross profit does not cover the central budget at this size: ${money(s.afterCentral)} after central cost, with break-even at ${num(s.breakEven)} Firm-MSOs.`
        : ` Gross profit covers the central budget from ${num(s.breakEven)} Firm-MSOs.`;
  const y5 = r.network.annual[4];
  const network = y5.gross < y5.central ? ` In the five-year network, central cost of ${millions(y5.central)} still exceeds Year 5 gross profit of ${millions(y5.gross)}.` : "";
  const stepped = r.capacity.contribution < 0 ? ` With stepped central capacity, contribution before launches is negative at ${money(r.capacity.contribution)}.` : "";
  return lead + cover + network + stepped;
}

export const scaleOperatingLeverage: ExhibitDef<R> = {
  exhibitId: "scale.operating-leverage",
  version: 1,
  engine: "investor-v5",
  title: "Central operating leverage",
  question: "Does central cost shrink as a share of revenue as the network grows?",
  conclusion,
  metrics: [centralShare, perCentralDollar, centralPerMso, breakEven, capacityShare],
  periods: YEARS,
  series: [
    { seriesId: "revenue", label: "Recognized revenue", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.revenue) },
    { seriesId: "gross", label: "Gross profit", unit: "usd", kind: "bar", values: (r) => r.network.annual.map((y) => y.gross) },
    { seriesId: "central", label: "Central cost", unit: "usd", kind: "line", values: (r) => r.network.annual.map((y) => y.central) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Operating Firm-MSOs at year end", cells: r.network.annual.map((y) => y.live), unit: "count" },
      { label: "Recognized revenue", cells: r.network.annual.map((y) => y.revenue), unit: "usd" },
      { label: "Gross profit", cells: r.network.annual.map((y) => y.gross), unit: "usd" },
      { label: "Central cost", cells: r.network.annual.map((y) => y.central), unit: "usd" },
    ],
  },
  dependsOn: {
    outputs: [
      "scale.members",
      "scale.centralShare",
      "scale.revenuePerCentralDollar",
      "scale.centralPerMso",
      "scale.breakEven",
      "scale.afterCentral",
      "capacity.share",
      "capacity.contribution",
      "network.annual.live",
      "network.annual.revenue",
      "network.annual.gross",
      "network.annual.central",
    ],
    parameters: [
      "scaleMembers",
      "scaleBudget",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "comparableBaseline",
      "costPersonnel",
      "costTechnology",
      "costOther",
      "capacityMode",
      "baseCapacity",
      "capacityIncrement",
      "capacityCost",
      "direct1",
      "direct2",
      "indirectShare",
      "centralGrowth",
      "launches1",
      "launches2",
      "launches3",
      "launches4",
      "launches5",
    ],
  },
  methodology:
    "The lean-operator figures hold the central budget and the contracted fee constant at the scenario's network size; gross profit uses the planned delivery cost of one Firm-MSO at full scope, and launch expense is excluded. The stepped-capacity share adds a capacity cost for each step above the base capacity. The five-year view sets the network's central cost against its recognized revenue and gross profit by year.",
  qualifications: ["Illustrative scenario, not a forecast.", "The capacity steps are planning hypotheses, not staffing limits or a capacity guarantee."],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};
