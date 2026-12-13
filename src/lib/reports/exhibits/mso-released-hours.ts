/**
 * Exhibit `mso.released-hours` (BP-03 task 031, report R2 Firm-MSO
 * Profitability).
 *
 * One repeatable process: the hours the MLO releases against the cash it
 * actually saves. Modeled savings compare costs and are not cash; realized
 * savings count only the released labor spend actually removed (the
 * realization share), after the full technology cost. Pure selection of
 * investor-v5 `workflow`.
 */
import { money, num, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { INVESTOR_METRICS } from "../metrics";
import { MIX_METHODOLOGY, sizeRows, sizesIn, weightedNote, listOf } from "./firm-sizes";

type R = InvestorV5Outputs;

const hours: MetricDef<R> = { metricId: "releasedHours", label: "Released hours a year", unit: "hours", period: "year", read: (r) => r.workflow.hours, format: num };
const modeled: MetricDef<R> = { metricId: "modeledSaving", label: "Modeled annual savings (not cash)", unit: "usd-k", period: "year", read: (r) => r.workflow.saving, format: money };
const reduction: MetricDef<R> = { metricId: "modeledReduction", label: "Modeled cost reduction (not cash)", unit: "percent", period: "year", read: (r) => r.workflow.reduction, format: (n) => pct(n), empty: "Not defined" };

function conclusion(r: R): string {
  const w = r.workflow;
  if (w.hours <= 0) return "The process releases no hours in this scenario, so there is no saving to realize.";
  const h = `${num(w.hours)} hours`;
  if (w.realized <= 0)
    return `The MLO releases ${h} a year, but realized cash savings are ${money(w.realized)}: the labor spend actually removed does not cover the full technology cost. Released hours are capacity, not cash.`;
  if (w.realized < w.saving)
    return `The MLO releases ${h} a year. Of ${money(w.saving)} in modeled savings, ${money(w.realized)} is realized as cash, because only the labor spend actually removed counts.`;
  return `The MLO releases ${h} a year, and the full ${money(w.realized)} of savings is realized as cash after the technology cost.`;
}

/** Version 1 (engine 05.03 and earlier): one firm. Kept so old releases re-render identically. */
export const msoReleasedHoursV1: ExhibitDef<R> = {
  exhibitId: "mso.released-hours",
  version: 1,
  engine: "investor-v5",
  title: "Released hours versus realized cash savings",
  question: "How much of the productivity gain becomes cash?",
  conclusion,
  metrics: [hours, modeled, INVESTOR_METRICS.workflowRealized, reduction],
  periods: ["Before the change", "With MLO"],
  series: [
    { seriesId: "labor", label: "Labor cost (modeled)", unit: "usd-k", kind: "bar", values: (r) => [r.workflow.beforeAnnual, r.workflow.afterLaborAnnual] },
    { seriesId: "technology", label: "Technology cost (modeled; none before the change)", unit: "usd-k", kind: "bar", values: (r) => [null, r.workflow.afterTechAnnual] },
  ],
  table: {
    columns: ["Measure", "Annual"],
    rows: (r) => [
      { label: "Released hours", cells: [r.workflow.hours], unit: "hours" },
      { label: "Labor cost before the change (modeled)", cells: [r.workflow.beforeAnnual], unit: "usd-k" },
      { label: "Labor cost with MLO (modeled)", cells: [r.workflow.afterLaborAnnual], unit: "usd-k" },
      { label: "Technology cost with MLO", cells: [r.workflow.afterTechAnnual], unit: "usd-k" },
      { label: "Modeled savings (not cash)", cells: [r.workflow.saving], unit: "usd-k" },
      { label: "Modeled cost reduction (not cash)", cells: [r.workflow.reduction], unit: "percent" },
      { label: "Realized cash savings, after the full technology cost", cells: [r.workflow.realized], unit: "usd-k" },
    ],
  },
  dependsOn: {
    outputs: ["workflow.hours", "workflow.beforeAnnual", "workflow.afterLaborAnnual", "workflow.afterTechAnnual", "workflow.saving", "workflow.reduction", "workflow.realized"],
    parameters: ["workflowVolume", "beforeMinutes", "afterMinutes", "hourly", "techPerUnit", "realization"],
  },
  methodology:
    "Released hours are the minutes saved per transaction times the annual transactions. The modeled saving compares the cost before and after the change, technology included; it is not cash. Realized cash savings count only the share of released labor spend actually removed, net of the full technology cost, never released hours times a salary. Hours that are not retired stay capacity, and none of this is revenue.",
  qualifications: [
    "Released hours are capacity, not cash, until spend is removed.",
    "One repeatable process, illustrative; not a forecast of firm-wide savings.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** Version 2 (engine 05.04): the mix-weighted firm's process, with each size's realized savings. */
function conclusionV2(r: R): string {
  const sizes = sizesIn(r);
  if (!sizes.length) return conclusion(r);
  // The process terms are often the same for every size; then there is nothing to add by size.
  if (new Set(sizes.map((x) => x.out.workflow.realized)).size === 1) return conclusion(r) + weightedNote(r);
  const realized = listOf(sizes.map((x) => `${money(x.out.workflow.realized)} for ${x.label} firms`));
  const none = sizes.filter((x) => x.out.workflow.hours > 0 && x.out.workflow.realized <= 0).map((x) => x.label);
  const tail = none.length ? ` For ${listOf(none)} firms the labor spend removed does not cover the technology cost.` : "";
  return `${conclusion(r)} By firm size, realized cash savings are ${realized}.${tail}${weightedNote(r)}`;
}

export const msoReleasedHours: ExhibitDef<R> = {
  ...msoReleasedHoursV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: msoReleasedHoursV1.table.columns,
    rows: (r) => [
      ...msoReleasedHoursV1.table.rows(r),
      ...sizeRows(r, "Released hours", "hours", (o) => [o.workflow.hours]),
      ...sizeRows(r, "Realized cash savings, after the full technology cost", "usd-k", (o) => [o.workflow.realized]),
    ],
  },
  dependsOn: {
    outputs: [...msoReleasedHoursV1.dependsOn.outputs, "sizes.allMedium", "sizes.weights", "sizes.bySize"],
    parameters: [...msoReleasedHoursV1.dependsOn.parameters, "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology: msoReleasedHoursV1.methodology + MIX_METHODOLOGY,
};
