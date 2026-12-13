/**
 * Exhibit `member.fee-bridge` (BP-03 task 031, report R1 Member Value).
 *
 * The year-one quote at full scope, component by component, to the
 * contracted fee, beside the member's comparable baseline spend. Pure
 * selection of investor-v5 `bridge`; labels follow the lab's member view.
 * Credits are shown as the engine returns them, on a "Less credits" line.
 */
import { millions, money } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { INVESTOR_METRICS } from "../metrics";
import { MIX_METHODOLOGY, sizeRows, sizesIn, weightedNote, listOf } from "./firm-sizes";

type R = InvestorV5Outputs;

const LINES = ["Base fee", "Options", "Expected overage", "Dedicated capacity", "Reimbursables", "Less credits", "Contracted fee"];

const baseLabel = (r: R) => (r.bridge.basis === "relative" ? "Fee priced against the baseline" : "Managed Operating Capacity base");

const baseline: MetricDef<R> = { metricId: "comparableBaseline", label: "Comparable baseline spend, Year 1", unit: "usd", period: "year", read: (r) => r.bridge.comparableBaseline, format: millions };
const overage: MetricDef<R> = { metricId: "feeOverage", label: "Expected overage (not a contracted minimum)", unit: "usd-k", period: "year", read: (r) => r.bridge.overage, format: money };

function conclusion(r: R): string {
  const b = r.bridge;
  if (b.total <= 0) return "The quote produces no contracted fee in Year 1: credits offset every fee component.";
  const fee = millions(b.total);
  const base = millions(b.comparableBaseline);
  const lead =
    b.total > b.comparableBaseline
      ? `The year-one contracted fee of ${fee} is above the member's comparable baseline spend of ${base}, so the member pays more than it spends today for the work.`
      : b.total < b.comparableBaseline
        ? `The year-one contracted fee of ${fee} is below the member's comparable baseline spend of ${base}.`
        : `The year-one contracted fee of ${fee} equals the member's comparable baseline spend.`;
  const tail = b.overage > 0 ? ` It includes ${money(b.overage)} of expected overage, which is not a contracted minimum.` : "";
  return lead + tail;
}

/** Version 1 (engine 05.03 and earlier): one firm. Kept so old releases re-render identically. */
export const memberFeeBridgeV1: ExhibitDef<R> = {
  exhibitId: "member.fee-bridge",
  version: 1,
  engine: "investor-v5",
  title: "Fee bridge to the contracted fee",
  question: "What does a member firm pay, and how is the fee built?",
  conclusion,
  metrics: [INVESTOR_METRICS.fee, baseline, overage],
  periods: LINES,
  series: [
    {
      seriesId: "bridge",
      label: "Year 1 at full scope",
      unit: "usd-k",
      kind: "bar",
      values: (r) => [r.bridge.base, r.bridge.options, r.bridge.overage, r.bridge.dedicated, r.bridge.reimbursables, r.bridge.credits, r.bridge.total],
    },
  ],
  table: {
    columns: ["Line", "Year 1 at full scope"],
    rows: (r) => [
      { label: "Comparable baseline spend", cells: [r.bridge.comparableBaseline], unit: "usd-k" },
      { label: baseLabel(r), cells: [r.bridge.base], unit: "usd-k" },
      { label: "Options", cells: [r.bridge.options], unit: "usd-k" },
      { label: "Expected overage (not a contracted minimum)", cells: [r.bridge.overage], unit: "usd-k" },
      { label: "Dedicated capacity", cells: [r.bridge.dedicated], unit: "usd-k" },
      { label: "Reimbursables", cells: [r.bridge.reimbursables], unit: "usd-k" },
      { label: "Less credits", cells: [r.bridge.credits], unit: "usd-k" },
      { label: "Contracted fee", cells: [r.bridge.total], unit: "usd-k" },
    ],
  },
  dependsOn: {
    outputs: ["bridge.basis", "bridge.comparableBaseline", "bridge.base", "bridge.options", "bridge.overage", "bridge.dedicated", "bridge.reimbursables", "bridge.credits", "bridge.total"],
    parameters: [
      "comparableBaseline",
      "pricingBasis",
      "priceAdjustment",
      "baseFee",
      "optionFees",
      "includedUnits",
      "expectedUnits",
      "overageRate",
      "dedicatedLoadedCost",
      "dedicatedMarkup",
      "dedicatedInCost",
      "reimbursables",
      "credits",
      "targetVcpMode",
      "targetVcp",
    ],
  },
  methodology:
    "The fee is the scenario's quote for one member at full scope in its first contract year: the base fee (priced against the comparable baseline, or from catalog components), options, expected overage above the included units, dedicated capacity and reimbursables, less credits. The comparable baseline is what the firm spends today on the work the MLO takes over.",
  qualifications: [
    "Illustrative scenario, not a forecast or a price offer.",
    "Expected overage depends on demand; it is not a contracted minimum.",
    "The fee stays flat unless an explicit contractual escalation applies.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** Version 2 (engine 05.04): the same quote for the mix-weighted firm, with the contracted fee of each size in the mix. */
function conclusionV2(r: R): string {
  const sizes = sizesIn(r);
  if (!sizes.length) return conclusion(r);
  const fees = listOf(sizes.map((x) => `${millions(x.out.bridge.total)} for ${x.label} firms`));
  const above = sizes.filter((x) => x.out.bridge.total > x.out.bridge.comparableBaseline).map((x) => x.label);
  const pays = above.length && above.length < sizes.length ? ` ${listOf(above)} firms pay more than their comparable baseline spend; the others pay less or the same.` : "";
  return `${conclusion(r)} By firm size, the year-one contracted fee is ${fees}.${pays}${weightedNote(r)}`;
}

export const memberFeeBridge: ExhibitDef<R> = {
  ...memberFeeBridgeV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: memberFeeBridgeV1.table.columns,
    rows: (r) => [
      ...memberFeeBridgeV1.table.rows(r),
      ...sizeRows(r, "Comparable baseline spend", "usd-k", (o) => [o.bridge.comparableBaseline]),
      ...sizeRows(r, "Contracted fee", "usd-k", (o) => [o.bridge.total]),
    ],
  },
  dependsOn: {
    outputs: [...memberFeeBridgeV1.dependsOn.outputs, "sizes.allMedium", "sizes.weights", "sizes.bySize"],
    parameters: [...memberFeeBridgeV1.dependsOn.parameters, "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology: memberFeeBridgeV1.methodology + MIX_METHODOLOGY,
};
