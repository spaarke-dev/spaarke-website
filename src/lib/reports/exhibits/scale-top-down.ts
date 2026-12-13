/**
 * Exhibit `scale.top-down` (engine release 05.04, report R3 Enterprise Scale).
 *
 * The top-down check against the Year 5 revenue target: the target beside the
 * bottom-up launch plan's Year 5 revenue, the launches the target needs by
 * year and in total against the plan's, and the launches the funnel can sign.
 * Pure selection of investor-v5 `topDown`; the engine scales the plan to the
 * target and sets the shortfall flags. Until a target is entered the
 * conclusion says it is not set and no ratio is shown.
 */
import { millions, num } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { listOf } from "./firm-sizes";
import { DRIVER_TEXT } from "./scale-launch-feasibility";

type R = Pick<InvestorV5Outputs, "topDown">;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
export const TARGET_NOT_SET = "Revenue target not set: enter a Year 5 revenue target.";
const NOT_SET = "Not set";

const needed = (r: R) => (r.topDown.needed && r.topDown.needed.reachable ? r.topDown.needed : null);

const target: MetricDef<R> = { metricId: "revenueTarget5", label: "Year 5 revenue target", unit: "usd", period: "year", read: (r) => (r.topDown.set ? r.topDown.target : null), format: millions, empty: NOT_SET };
const planRevenue: MetricDef<R> = { metricId: "planRevenue5", label: "Year 5 recognized revenue of the launch plan", unit: "usd", period: "year", read: (r) => r.topDown.plan.revenue5, format: millions };
const revenueGap: MetricDef<R> = { metricId: "revenueGap5", label: "Revenue gap to the target, Year 5", unit: "usd", period: "year", read: (r) => r.topDown.revenueGap, format: millions, empty: NOT_SET };
const neededTotal: MetricDef<R> = { metricId: "targetFirms", label: "Firm-MSOs the target needs over five years", unit: "count", period: "point", read: (r) => needed(r)?.total ?? null, format: num, empty: NOT_SET };
const firmGap: MetricDef<R> = { metricId: "targetFirmGap", label: "Firm-MSOs the target needs beyond the launch plan", unit: "count", period: "point", read: (r) => r.topDown.firmGap, format: num, empty: NOT_SET };

function conclusion(r: R): string {
  const t = r.topDown;
  if (!t.set) return TARGET_NOT_SET;
  const drives = t.driver === "target" ? " The revenue target sets the launches in this scenario." : ` The launches in this scenario are set by ${DRIVER_TEXT[t.driver]}; the target is a cross-check.`;
  const reach =
    t.planReachesTarget
      ? `The launch plan reaches the Year 5 revenue target of ${millions(t.target)}: it earns ${millions(t.plan.revenue5)} in Year 5.`
      : `The launch plan falls short of the Year 5 revenue target of ${millions(t.target)}: it earns ${millions(t.plan.revenue5)} in Year 5, a gap of ${millions(t.revenueGap ?? 0)}.`;
  const n = t.needed;
  if (!n) return reach + drives;
  if (!n.reachable) return `${reach} The target is out of reach: ${num(n.cap)} Firm-MSOs, ten times the launch plan or at most 1,000, still fall short of it.${drives}`;
  const gap = t.firmGap ?? 0;
  const firms =
    gap > 0
      ? ` The target needs ${num(n.total)} Firm-MSOs launched over five years, ${num(gap)} more than the plan's ${num(t.plan.total)}.`
      : gap < 0
        ? ` The target needs ${num(n.total)} Firm-MSOs launched over five years, ${num(-gap)} fewer than the plan's ${num(t.plan.total)}.`
        : ` The target needs ${num(n.total)} Firm-MSOs launched over five years, the same as the plan.`;
  const short = t.funnel.filter((y) => y.shortfall);
  const funnel = short.length
    ? ` Shortfall: the funnel is not expected to sign the launches the target needs in ${listOf(short.map((y) => `Year ${y.year}`))}.`
    : " The funnel is expected to sign the launches the target needs in every year.";
  return reach + firms + funnel + drives;
}

export const scaleTopDown: ExhibitDef<R> = {
  exhibitId: "scale.top-down",
  version: 1,
  engine: "investor-v5",
  title: "Top-down check: the revenue target",
  question: "Does the bottom-up plan reach the Year 5 revenue target, and can the funnel sign the launches the target needs?",
  conclusion,
  metrics: [target, planRevenue, revenueGap, neededTotal, firmGap],
  periods: YEARS,
  series: [
    { seriesId: "plan", label: "Launch plan", unit: "count", kind: "bar", values: (r) => r.topDown.plan.launches },
    { seriesId: "needed", label: "Launches the target needs", unit: "count", kind: "bar", values: (r) => needed(r)?.launches ?? YEARS.map(() => null) },
    { seriesId: "expectedSigned", label: "Expected signed members", unit: "count", kind: "line", values: (r) => (r.topDown.funnel.length ? r.topDown.funnel.map((y) => y.expectedSigned) : YEARS.map(() => null)) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => {
      const t = r.topDown;
      const n = needed(r);
      const missing = YEARS.map(() => (t.set ? "Out of reach" : NOT_SET));
      return [
        { label: `Launch plan by plan year (${num(t.plan.total)} in total)`, cells: t.plan.launches, unit: "count" },
        { label: n ? `Launches the target needs by plan year (${num(n.total)} in total)` : "Launches the target needs by plan year", cells: n ? n.launches : missing, unit: n ? "count" : "text" },
        { label: "Launches the target needs, after the launch delay", cells: n ? n.launchesAfterDelay : missing, unit: n ? "count" : "text" },
        { label: "Expected signed members", cells: t.funnel.length ? t.funnel.map((y) => y.expectedSigned) : missing, unit: t.funnel.length ? "count" : "text" },
        { label: "Funnel shortfall against the target's launches", cells: t.funnel.length ? t.funnel.map((y) => (y.shortfall ? "Shortfall" : "None")) : missing, unit: "text" },
      ];
    },
  },
  dependsOn: {
    outputs: [
      "topDown.set",
      "topDown.target",
      "topDown.driver",
      "topDown.plan.launches",
      "topDown.plan.total",
      "topDown.plan.revenue5",
      "topDown.needed",
      "topDown.planReachesTarget",
      "topDown.revenueGap",
      "topDown.firmGap",
      "topDown.funnel",
      "topDown.anyShortfall",
    ],
    parameters: ["revenueTarget5", "launchDriver", "launches1", "launches2", "launches3", "launches4", "launches5", "launchDelay", "activationRamp", "qualified", "designRate", "signRate", "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology:
    "The bottom-up plan is the launch plan as entered, run through the network model to its Year 5 recognized revenue. The launches the target needs keep the plan's year-by-year shape: the plan is scaled by one factor and rounded to whole Firm-MSOs (largest remainder), and the smallest such plan whose Year 5 recognized revenue is at or above the target is the answer, searched up to ten times the plan or 1,000 Firm-MSOs. The firm mix applies to the needed launches as to the plan. Expected signings are the qualified opportunities times the design and signing rates, a fractional expectation for one year; a year in which the target needs more launches, after the launch delay, than the funnel is expected to sign is a shortfall. With no target entered, no comparison is shown.",
  qualifications: [
    "Illustrative scenario, not a forecast.",
    "The revenue target is a planning input, not a projection; reaching it depends on signing and launching the Firm-MSOs it needs.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};
