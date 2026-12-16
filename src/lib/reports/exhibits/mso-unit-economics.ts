/**
 * Exhibit `mso.unit-economics` (BP-03 task 031, report R2 Firm-MSO
 * Profitability).
 *
 * One Firm-MSO in its first full-scope year: the contracted fee, delivery
 * cost line by line, gross profit and gross margin, before central cost.
 * A waterfall-like table and bar series. Pure selection of investor-v5
 * `maturity[0]`; labels follow the lab's Firm-MSO view.
 */
import { millions, money, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { INVESTOR_METRICS } from "../metrics";
import { MIX_METHODOLOGY, sizeRows, sizesIn, weightedNote, listOf } from "./firm-sizes";

type R = InvestorV5Outputs;
type Year = R["maturity"][number];

const COST_LINES: [label: string, read: (y: Year) => number][] = [
  ["Delivery personnel", (y) => y.costByClass.personnel],
  ["Technology and AI", (y) => y.costByClass.technology],
  ["Other delivery cost", (y) => y.costByClass.other],
  ["Dedicated capacity", (y) => y.costByClass.dedicated],
  ["Assurance and minimum cost", (y) => y.costByClass.assurance],
];

const fee1: MetricDef<R> = { metricId: "msoFee1", label: "Year-one contracted fee", unit: "usd", period: "year", read: (r) => r.maturity[0].revenue, format: millions };
const cost1: MetricDef<R> = { metricId: "msoCost1", label: "Year 1 delivery cost", unit: "usd-k", period: "year", read: (r) => r.maturity[0].cost, format: money };
const margin1: MetricDef<R> = { metricId: "msoMargin1", label: "Year 1 gross margin, before central cost", unit: "percent", period: "year", read: (r) => r.maturity[0].margin, format: (n) => pct(n), empty: "Not defined" };

function conclusion(r: R): string {
  const y = r.maturity[0];
  if (y.revenue <= 0) return "One Firm-MSO earns no fee in Year 1 in this scenario, so no gross margin is defined.";
  const largest = COST_LINES.reduce((best, line) => (line[1](y) > best[1](y) ? line : best));
  const driver = y.cost > 0 ? ` ${largest[0]} is the largest delivery cost line.` : "";
  if (y.gross < 0)
    return `One Firm-MSO does not cover its delivery cost in Year 1: delivery cost of ${money(y.cost)} exceeds the fee of ${money(y.revenue)}, a gross loss of ${money(y.gross)} before any central cost.${driver}`;
  if (y.gross === 0) return `One Firm-MSO only breaks even in Year 1: delivery cost equals the fee of ${money(y.revenue)}, before any central cost.${driver}`;
  return `One Firm-MSO earns a gross profit of ${money(y.gross)} on a fee of ${money(y.revenue)} in Year 1, a ${pct(y.margin)} gross margin before central cost.${driver}`;
}

/** Version 1 (engine 05.03 and earlier): one firm. Kept so old releases re-render identically. */
export const msoUnitEconomicsV1: ExhibitDef<R> = {
  exhibitId: "mso.unit-economics",
  version: 1,
  engine: "investor-v5",
  title: "Firm-MSO unit economics, Year 1",
  question: "Does one Firm-MSO cover its delivery cost?",
  conclusion,
  metrics: [fee1, cost1, INVESTOR_METRICS.msoGross, margin1],
  periods: ["Contracted fee", ...COST_LINES.map(([label]) => label), "Gross profit"],
  series: [
    {
      seriesId: "waterfall",
      label: "Year 1 at full scope",
      unit: "usd-k",
      kind: "bar",
      values: (r) => [r.maturity[0].revenue, ...COST_LINES.map(([, read]) => read(r.maturity[0])), r.maturity[0].gross],
    },
  ],
  table: {
    columns: ["Line", "Year 1 at full scope"],
    rows: (r) => {
      const y = r.maturity[0];
      return [
        { label: "Contracted fee", cells: [y.revenue], unit: "usd-k" },
        ...COST_LINES.map(([label, read]) => ({ label: `Less ${label.charAt(0).toLowerCase()}${label.slice(1)}`, cells: [read(y)], unit: "usd-k" as const })),
        { label: "Delivery cost", cells: [y.cost], unit: "usd-k" },
        { label: "Gross profit before central cost", cells: [y.gross], unit: "usd-k" },
        { label: "Gross margin", cells: [y.margin], unit: "percent" },
        { label: "Operating contribution after illustrative allocated overhead", cells: [y.contribution], unit: "usd-k" },
      ];
    },
  },
  dependsOn: {
    outputs: [
      "maturity.revenue",
      "maturity.costByClass.personnel",
      "maturity.costByClass.technology",
      "maturity.costByClass.other",
      "maturity.costByClass.dedicated",
      "maturity.costByClass.assurance",
      "maturity.cost",
      "maturity.gross",
      "maturity.margin",
      "maturity.contribution",
    ],
    parameters: [
      "costPersonnel",
      "costTechnology",
      "costOther",
      "resourceFloor",
      "assuranceCost",
      "dedicatedLoadedCost",
      "dedicatedInCost",
      "incrementalOverhead",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "optionFees",
      "includedUnits",
      "expectedUnits",
      "overageRate",
      "dedicatedMarkup",
      "reimbursables",
      "credits",
      "comparableBaseline",
      "targetVcpMode",
      "targetVcp",
    ],
  },
  methodology:
    "One Firm-MSO at full scope over its first contract year: the contracted fee less delivery cost by line gives gross profit before central cost. Delivery cost is planned line by line, independent of price: a higher or lower fee changes the margin, not the cost. Delivery cost is treated as external cost in full, including the technology and shared-services share, until finance reconciles the split. The operating contribution after an illustrative allocated overhead is a standalone diagnostic; the network model deducts the full central budget once instead.",
  qualifications: [
    "Before central cost: central operations are covered in Enterprise Scale and Financial Performance.",
    "Illustrative scenario, not a forecast.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** Version 2 (engine 05.04): the mix-weighted Firm-MSO, with each size's gross profit and margin, and a plain statement when a size does not cover its delivery cost. */
function conclusionV2(r: R): string {
  const sizes = sizesIn(r);
  if (!sizes.length) return conclusion(r);
  const losing = sizes.filter((x) => x.out.maturity[0].gross < 0);
  const loss = losing.length
    ? ` ${listOf(losing.map((x) => `${x.label} Firm-MSOs`))} do not cover their delivery cost in Year 1 (gross profit of ${listOf(losing.map((x) => `${money(x.out.maturity[0].gross)} for ${x.label}`))}, before any central cost).`
    : "";
  const margins = listOf(sizes.map((x) => `${pct(x.out.maturity[0].margin)} for ${x.label}`));
  return `${conclusion(r)} By firm size, Year 1 gross margin is ${margins}.${loss}${weightedNote(r)}`;
}

export const msoUnitEconomics: ExhibitDef<R> = {
  ...msoUnitEconomicsV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: msoUnitEconomicsV1.table.columns,
    rows: (r) => [
      ...msoUnitEconomicsV1.table.rows(r),
      ...sizeRows(r, "Contracted fee", "usd-k", (o) => [o.maturity[0].revenue]),
      ...sizeRows(r, "Delivery cost", "usd-k", (o) => [o.maturity[0].cost]),
      ...sizeRows(r, "Gross profit before central cost", "usd-k", (o) => [o.maturity[0].gross]),
      ...sizeRows(r, "Gross margin", "percent", (o) => [o.maturity[0].margin]),
    ],
  },
  dependsOn: {
    outputs: [...msoUnitEconomicsV1.dependsOn.outputs, "sizes.allMedium", "sizes.weights", "sizes.bySize"],
    parameters: [...msoUnitEconomicsV1.dependsOn.parameters, "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology: msoUnitEconomicsV1.methodology + MIX_METHODOLOGY,
  // Round 2 (owner review, 2026-12-16): the detailed classifications move from the Analysis tab to Assumptions.
  qualifications: [
    ...msoUnitEconomicsV1.qualifications,
    "A full-scope first-contract-year run rate on the annual contracted fee, not recognized annual P&L: recognized revenue is lower while scope activates.",
    "Under the three value levers, existing operations is the member's operating cost base as it transfers to the Firm-MSO, its workforce included: the model classes it as one delivery cost line, so delivery personnel shows no separate amount, not a zero cost. New capabilities is Spaarke's cost of delivering the enhanced capabilities, not the Value Capture Premium.",
  ],
};
