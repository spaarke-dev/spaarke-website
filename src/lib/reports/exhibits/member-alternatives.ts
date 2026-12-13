/**
 * Exhibit `member.alternatives` (BP-03 task 031, report R1 Member Value;
 * engine 05.03 task 024, decision M14).
 *
 * The member's five-year cost under three alternatives: the status quo, an
 * internal build and the MLO; the demand growth at which the MLO and today's
 * spend cost the same (the scale crossover); and the net capability benefit.
 * Pure selection of investor-v5 `alternatives`. The alternatives' inputs are
 * optional and "not entered" at zero: until the member enters them the
 * conclusion says the comparison needs them instead of claiming a result.
 */
import { millions, money } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { MIX_METHODOLOGY, sizeRows, sizesIn, weightedNote, listOf } from "./firm-sizes";

type R = InvestorV5Outputs;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const NOT_MEANINGFUL = "Not meaningful";

const total = (id: string, label: string, read: (r: R) => number): MetricDef<R> => ({ metricId: id, label, unit: "usd", period: "point", read, format: millions });

const statusQuo5 = total("alternativeStatusQuo5", "Five-year cost: status quo", (r) => r.alternatives.totals.statusQuo);
const build5 = total("alternativeBuild5", "Five-year cost: internal build", (r) => r.alternatives.totals.internalBuild);
const mlo5 = total("alternativeMlo5", "Five-year cost: MLO", (r) => r.alternatives.totals.mlo);
const crossover: MetricDef<R> = {
  metricId: "crossoverGrowth",
  label: "Scale crossover: annual demand growth at which the MLO and today's spend cost the same",
  unit: "percent",
  period: "point",
  read: (r) => r.alternatives.crossoverGrowth,
  format: (n) => `${n.toFixed(1)}%`,
  empty: NOT_MEANINGFUL,
};
const netBenefit1: MetricDef<R> = {
  metricId: "netCapabilityBenefit1",
  label: "Net capability benefit, Year 1 (analysis, not revenue)",
  unit: "usd-k",
  period: "year",
  read: (r) => r.alternatives.netCapabilityBenefit[0].net,
  format: money,
  analysis: true,
};

/** True when the member has entered none of the alternatives' inputs (all at their "not entered" zero). */
export const alternativesAtDefaults = (r: R) => !Object.values(r.alternatives.entered).some(Boolean);

function conclusion(r: R): string {
  const x = r.alternatives;
  if (alternativesAtDefaults(r)) {
    return "The comparison needs the member's inputs: no internal build, transition, new service, margin gain or variable share has been entered, so these figures compare only today's spend with the fee and are not a result.";
  }
  const t = x.totals;
  const versus = (other: number, name: string) => `${t.mlo < other ? "less than" : t.mlo > other ? "more than" : "the same as"} ${name} (${millions(other)})`;
  const against = [versus(t.statusQuo, "the status quo"), ...(x.entered.internalBuild ? [versus(t.internalBuild, "an internal build")] : [])].join(" and ");
  const cost = `Over five years the MLO costs the member ${millions(t.mlo)}: ${against}.`;
  const build = x.entered.internalBuild ? "" : " No internal build is entered.";
  const cross =
    x.crossoverGrowth === null
      ? " The scale crossover is not meaningful for these inputs."
      : ` The MLO and today's spend cost the same at demand growth of ${x.crossoverGrowth.toFixed(1)}% a year.`;
  const net = x.netCapabilityBenefit[0].net;
  const benefit =
    net > 0
      ? ` The net capability benefit is ${money(net)} in Year 1 (analysis, not revenue).`
      : net < 0
        ? ` The net capability benefit is negative in Year 1, ${money(net)}: the incremental MLO cost exceeds the benefits entered (analysis, not revenue).`
        : " The net capability benefit is zero in Year 1 (analysis, not revenue).";
  return cost + build + cross + benefit;
}

/** Version 1 (engine 05.03 and earlier): one firm. Kept so old releases re-render identically. */
export const memberFiveYearAlternativesV1: ExhibitDef<R> = {
  exhibitId: "member.alternatives",
  version: 1,
  engine: "investor-v5",
  title: "Five-year alternatives: status quo, internal build and MLO",
  question: "How does the MLO compare with keeping today's arrangement or building the capability in-house?",
  conclusion,
  metrics: [mlo5, statusQuo5, build5, crossover, netBenefit1],
  periods: YEARS,
  series: [
    { seriesId: "statusQuo", label: "Status quo: today's comparable spend", unit: "usd-k", kind: "line", values: (r) => r.alternatives.years.map((y) => y.statusQuo) },
    { seriesId: "internalBuild", label: "Internal build", unit: "usd-k", kind: "line", values: (r) => r.alternatives.years.map((y) => y.internalBuild) },
    { seriesId: "mlo", label: "MLO: contracted fee and transition", unit: "usd-k", kind: "line", values: (r) => r.alternatives.years.map((y) => y.mlo) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Status quo: today's comparable spend", cells: r.alternatives.years.map((y) => y.statusQuo), unit: "usd-k" },
      { label: "Internal build", cells: r.alternatives.years.map((y) => y.internalBuild), unit: "usd-k" },
      { label: "MLO: contracted fee and transition", cells: r.alternatives.years.map((y) => y.mlo), unit: "usd-k" },
      { label: "New service contribution (analysis)", cells: r.alternatives.netCapabilityBenefit.map((y) => y.newContribution), unit: "usd-k" },
      { label: "Realized margin gain (analysis)", cells: r.alternatives.netCapabilityBenefit.map((y) => y.realizedMarginGain), unit: "usd-k" },
      { label: "Avoided spend: Capability Dividend (analysis)", cells: r.alternatives.netCapabilityBenefit.map((y) => y.avoidedSpend), unit: "usd-k" },
      { label: "Less incremental MLO cost", cells: r.alternatives.netCapabilityBenefit.map((y) => y.incrementalMloCost), unit: "usd-k" },
      { label: "Net capability benefit (analysis, not revenue)", cells: r.alternatives.netCapabilityBenefit.map((y) => y.net), unit: "usd-k" },
    ],
  },
  dependsOn: {
    outputs: [
      "alternatives.entered",
      "alternatives.years.statusQuo",
      "alternatives.years.internalBuild",
      "alternatives.years.mlo",
      "alternatives.totals.statusQuo",
      "alternatives.totals.internalBuild",
      "alternatives.totals.mlo",
      "alternatives.crossoverGrowth",
      "alternatives.netCapabilityBenefit.newContribution",
      "alternatives.netCapabilityBenefit.realizedMarginGain",
      "alternatives.netCapabilityBenefit.avoidedSpend",
      "alternatives.netCapabilityBenefit.incrementalMloCost",
      "alternatives.netCapabilityBenefit.net",
    ],
    parameters: [
      "comparableBaseline",
      "baselineGrowth",
      "avoidedInvestment",
      "buildUpfront",
      "buildIncremental",
      "transitionCost",
      "newServiceRevenue",
      "newServiceMargin",
      "realizedMarginGain",
      "variableShareBaseline",
      "variableShareMlo",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "targetVcpMode",
      "targetVcp",
      "feeEscalation",
    ],
  },
  methodology:
    "The status quo is today's comparable spend, growing at the baseline growth. The internal build is that spend plus the build's running cost, with its upfront cost in Year 1. The MLO is the contracted fee, with the transition cost in Year 1. The scale crossover is the annual demand growth at which the MLO and today's spend cost the same, given the variable share of each; it is shown only when it lies between 0% and 100%. The net capability benefit adds new service contribution, realized margin gain and avoided spend (the Capability Dividend as entered, so the internal build never counts twice) and subtracts the incremental MLO cost.",
  qualifications: [
    "Analysis, not revenue: the net capability benefit and the Capability Dividend appear in no Spaarke revenue.",
    "The alternatives' inputs are the member's own estimates; an input left at zero is not entered and adds nothing.",
    "Illustrative scenario, not a forecast.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** Version 2 (engine 05.04): the mix-weighted firm, with each size's five-year MLO cost and scale crossover. */
function conclusionV2(r: R): string {
  const sizes = sizesIn(r);
  if (!sizes.length) return conclusion(r);
  const costs = listOf(sizes.map((x) => `${millions(x.out.alternatives.totals.mlo)} for ${x.label} firms`));
  return `${conclusion(r)} By firm size, the MLO costs the member ${costs} over five years. The scale crossover is shown by size only, since it belongs to one firm's fee and spend.${weightedNote(r)}`;
}

export const memberFiveYearAlternatives: ExhibitDef<R> = {
  ...memberFiveYearAlternativesV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: memberFiveYearAlternativesV1.table.columns,
    rows: (r) => [
      ...memberFiveYearAlternativesV1.table.rows(r),
      ...sizeRows(r, "MLO: contracted fee and transition", "usd-k", (o) => o.alternatives.years.map((y) => y.mlo)),
      ...sizeRows(r, "Net capability benefit (analysis, not revenue)", "usd-k", (o) => o.alternatives.netCapabilityBenefit.map((y) => y.net)),
      ...sizeRows(r, "Scale crossover, annual demand growth", "percent", (o) => [o.alternatives.crossoverGrowth, "", "", "", ""]),
    ],
  },
  dependsOn: {
    outputs: [...memberFiveYearAlternativesV1.dependsOn.outputs, "sizes.allMedium", "sizes.weights", "sizes.bySize"],
    parameters: [...memberFiveYearAlternativesV1.dependsOn.parameters, "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology:
    memberFiveYearAlternativesV1.methodology +
    MIX_METHODOLOGY +
    " The scale crossover of the mix-weighted firm is not meaningful, because it belongs to one firm's fee and spend; it is shown for each size in the Year 1 column.",
};
