/**
 * Exhibit `mso.maturity` (BP-03 task 031, report R2 Firm-MSO Profitability).
 *
 * One Firm-MSO at constant volume over five years: the contracted fee,
 * delivery cost after readiness and retirement, gross profit and the margin
 * path. Margin expansion is a target, not a result, and the conclusion and
 * qualifications say so. Pure selection of investor-v5 `maturity`.
 */
import { pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { INVESTOR_METRICS } from "../metrics";
import { MIX_METHODOLOGY, sizeRows, sizesIn, weightedNote, listOf } from "./firm-sizes";

type R = InvestorV5Outputs;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

const margin = (id: string, label: string, i: number): MetricDef<R> => ({ metricId: id, label, unit: "percent", period: "year", read: (r) => r.maturity[i].margin, format: (n) => pct(n), empty: "Not defined" });
const margin1 = margin("msoMargin1", "Year 1 gross margin, before central cost", 0);
const margin5 = margin("msoMargin5", "Year 5 gross margin, before central cost (target)", 4);

function conclusion(r: R): string {
  const m = r.maturity;
  const first = m[0].margin;
  const last = m[4].margin;
  if (first === null || last === null) return "One Firm-MSO earns no fee in at least one year, so its margin path is not defined.";
  const loss = m.find((y) => y.gross < 0);
  const lossText = loss ? ` One Firm-MSO runs a gross loss in Year ${loss.year}.` : "";
  if (last > first)
    return `Gross margin is targeted to widen from ${pct(first)} in Year 1 to ${pct(last)} in Year 5 as productivity lowers delivery cost after readiness and retirement. The expansion is a target, not a result.${lossText}`;
  if (last < first) return `Gross margin narrows from ${pct(first)} in Year 1 to ${pct(last)} in Year 5: delivery cost rises relative to the fee.${lossText}`;
  return `Gross margin stays at ${pct(first)} from Year 1 to Year 5: this scenario assumes no margin expansion.${lossText}`;
}

/** Version 1 (engine 05.03 and earlier): one firm. Kept so old releases re-render identically. */
export const msoMaturityV1: ExhibitDef<R> = {
  exhibitId: "mso.maturity",
  version: 1,
  engine: "investor-v5",
  title: "Firm-MSO maturity: the margin path over five years",
  question: "How does one Firm-MSO's margin develop as it matures?",
  conclusion,
  metrics: [margin1, margin5, INVESTOR_METRICS.msoGross5],
  periods: YEARS,
  series: [
    { seriesId: "fee", label: "Contracted fee", unit: "usd-k", kind: "line", values: (r) => r.maturity.map((y) => y.revenue) },
    { seriesId: "cost", label: "Delivery cost", unit: "usd-k", kind: "line", values: (r) => r.maturity.map((y) => y.cost) },
    { seriesId: "gross", label: "Gross profit", unit: "usd-k", kind: "bar", values: (r) => r.maturity.map((y) => y.gross) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Contracted fee", cells: r.maturity.map((y) => y.revenue), unit: "usd-k" },
      { label: "Delivery personnel", cells: r.maturity.map((y) => y.costByClass.personnel), unit: "usd-k" },
      { label: "Technology and AI", cells: r.maturity.map((y) => y.costByClass.technology), unit: "usd-k" },
      { label: "Other delivery cost", cells: r.maturity.map((y) => y.costByClass.other), unit: "usd-k" },
      { label: "Dedicated capacity", cells: r.maturity.map((y) => y.costByClass.dedicated), unit: "usd-k" },
      { label: "Assurance and minimum cost", cells: r.maturity.map((y) => y.costByClass.assurance), unit: "usd-k" },
      { label: "Delivery cost", cells: r.maturity.map((y) => y.cost), unit: "usd-k" },
      { label: "Gross profit", cells: r.maturity.map((y) => y.gross), unit: "usd-k" },
      { label: "Gross margin", cells: r.maturity.map((y) => y.margin), unit: "percent" },
      { label: "Operating contribution after illustrative allocated overhead", cells: r.maturity.map((y) => y.contribution), unit: "usd-k" },
    ],
  },
  dependsOn: {
    outputs: ["maturity.revenue", "maturity.cost", "maturity.costByClass", "maturity.gross", "maturity.margin", "maturity.contribution"],
    parameters: [
      "costPersonnel",
      "costTechnology",
      "costOther",
      "costDecline",
      "resourceFloor",
      "assuranceCost",
      "readinessLag",
      "retirementLag",
      "feeEscalation",
      "incrementalOverhead",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "optionFees",
      "dedicatedLoadedCost",
      "dedicatedInCost",
      "comparableBaseline",
      "targetVcpMode",
      "targetVcp",
    ],
  },
  methodology:
    "One Firm-MSO at constant volume over its first five contract years. The fee stays flat unless an explicit contractual escalation applies. Delivery cost is planned line by line and moves only with the productivity assumption, after the readiness and retirement lags, and never below the minimum delivery cost. Gross margin is gross profit over the fee, before central cost.",
  qualifications: [
    "Margin expansion is a target, not a result: it depends on productivity gains being realized and legacy cost being retired.",
    "Before central cost; constant volume.",
    "Illustrative scenario, not a forecast.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** Version 2 (engine 05.04): the mix-weighted Firm-MSO, with each size's margin path. */
function conclusionV2(r: R): string {
  const sizes = sizesIn(r);
  if (!sizes.length) return conclusion(r);
  const path = listOf(sizes.map((x) => `${pct(x.out.maturity[0].margin)} to ${pct(x.out.maturity[4].margin)} for ${x.label}`));
  const losing = sizes.filter((x) => x.out.maturity.some((y) => y.gross < 0)).map((x) => `${x.label} Firm-MSOs`);
  const loss = losing.length ? ` ${listOf(losing)} run a gross loss in at least one year.` : "";
  return `${conclusion(r)} By firm size, gross margin moves from ${path} (a target, not a result).${loss}${weightedNote(r)}`;
}

export const msoMaturity: ExhibitDef<R> = {
  ...msoMaturityV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: msoMaturityV1.table.columns,
    rows: (r) => [
      ...msoMaturityV1.table.rows(r),
      ...sizeRows(r, "Gross profit", "usd-k", (o) => o.maturity.map((y) => y.gross)),
      ...sizeRows(r, "Gross margin", "percent", (o) => o.maturity.map((y) => y.margin)),
    ],
  },
  dependsOn: {
    outputs: [...msoMaturityV1.dependsOn.outputs, "sizes.allMedium", "sizes.weights", "sizes.bySize"],
    parameters: [...msoMaturityV1.dependsOn.parameters, "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology: msoMaturityV1.methodology + MIX_METHODOLOGY,
};
