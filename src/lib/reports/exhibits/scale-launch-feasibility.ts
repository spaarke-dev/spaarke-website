/**
 * Exhibit `scale.launch-feasibility` (BP-03 task 032, report R3).
 *
 * Planned launches in each year, after the launch delay, against the members
 * the acquisition funnel is expected to sign in a year. A year with more
 * launches than expected signings is a shortfall, named in the conclusion.
 *
 * Pure selection of investor-v5 `acquisition` and its 05.03
 * `launchFeasibility`; the engine sets the shortfall flags.
 */
import { money, num } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { LaunchDriver } from "@/lib/scenario/commercial/types";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "acquisition"> & Partial<Pick<InvestorV5Outputs, "launchPlan">>;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

const signed: MetricDef<R> = { metricId: "signed", label: "Expected signed members a year", unit: "count", period: "year", read: (r) => r.acquisition.signed, format: num };
const designed: MetricDef<R> = { metricId: "designed", label: "Expected business cases a year", unit: "count", period: "year", read: (r) => r.acquisition.designed, format: num };
const cac: MetricDef<R> = { metricId: "cac", label: "Allocated acquisition cost per member", unit: "usd-k", period: "year", read: (r) => r.acquisition.cac, format: money };
const beyond: MetricDef<R> = { metricId: "beyondHorizon", label: "Planned launches beyond month 60", unit: "count", period: "point", read: (r) => r.acquisition.launchFeasibility.beyondHorizon, format: num };

function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function conclusion(r: R): string {
  const f = r.acquisition.launchFeasibility;
  const short = f.years.filter((y) => y.shortfall);
  const tail = f.beyondHorizon > 0 ? ` ${num(f.beyondHorizon)} planned launches fall after month 60 and are outside the horizon.` : "";
  if (!short.length) return `Expected signings of ${num(r.acquisition.signed)} members a year cover the planned launches in every year.${tail}`;
  const worst = short[short.length - 1];
  return (
    `Shortfall: planned launches exceed the members the funnel is expected to sign in ${list(short.map((y) => `Year ${y.year}`))}. ` +
    `In Year ${worst.year}, ${num(worst.planned)} launches are planned against ${num(worst.expectedSigned)} expected signings, so the launch plan needs a larger funnel or a slower schedule.${tail}`
  );
}

/** Version 1 (engine 05.03 and earlier): launches from the plan only. Kept so old releases re-render identically. */
export const scaleLaunchFeasibilityV1: ExhibitDef<R> = {
  exhibitId: "scale.launch-feasibility",
  version: 1,
  engine: "investor-v5",
  title: "Planned launches against the acquisition funnel",
  question: "Can the acquisition funnel sign enough members to support the launch plan?",
  conclusion,
  metrics: [signed, designed, cac, beyond],
  periods: YEARS,
  series: [
    { seriesId: "planned", label: "Planned launches", unit: "count", kind: "bar", values: (r) => r.acquisition.launchFeasibility.years.map((y) => y.planned) },
    { seriesId: "expectedSigned", label: "Expected signed members", unit: "count", kind: "line", values: (r) => r.acquisition.launchFeasibility.years.map((y) => y.expectedSigned) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Planned launches, after the launch delay", cells: r.acquisition.launchFeasibility.years.map((y) => y.planned), unit: "count" },
      { label: "Expected signed members", cells: r.acquisition.launchFeasibility.years.map((y) => y.expectedSigned), unit: "count" },
      { label: "Funnel shortfall", cells: r.acquisition.launchFeasibility.years.map((y) => (y.shortfall ? "Shortfall" : "None")), unit: "text" },
    ],
  },
  dependsOn: {
    outputs: [
      "acquisition.signed",
      "acquisition.designed",
      "acquisition.cac",
      "acquisition.launchFeasibility.years.planned",
      "acquisition.launchFeasibility.years.expectedSigned",
      "acquisition.launchFeasibility.years.shortfall",
      "acquisition.launchFeasibility.beyondHorizon",
    ],
    parameters: ["qualified", "designRate", "signRate", "acquisitionSpend", "launches1", "launches2", "launches3", "launches4", "launches5", "launchDelay"],
  },
  methodology:
    "Planned launches are counted in the year their launch month falls, after the launch delay. Expected signings are the qualified opportunities times the design rate times the signing rate, a fractional expectation for one year. A year with more planned launches than expected signings is a shortfall. The check never changes the launches the network model runs.",
  qualifications: [
    "Illustrative scenario, not a forecast.",
    "A diagnostic, not a pipeline: a signed agreement is neither revenue nor a launched Firm-MSO.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** What set the launches (engine 05.04), in words. */
export const DRIVER_TEXT: Record<LaunchDriver, string> = {
  plan: "the launch plan",
  funnel: "the acquisition funnel's expected signings",
  target: "the Year 5 revenue target",
  tiers: "the signings by firm size",
};

/** Version 2 (engine 05.04): names what set the launches, the plan, the funnel, the revenue target or (05.05) the signings by firm size. */
function conclusionV2(r: R): string {
  const driver = r.launchPlan?.driver ?? "plan";
  if (driver === "plan") return conclusion(r);
  const how =
    driver === "funnel"
      ? "Launches in this scenario are set by the acquisition funnel: each year launches the whole number of members it is expected to sign."
      : driver === "tiers"
        ? "Launches in this scenario are set by the signings by firm size: each firm goes live after its size's onboarding time."
        : "Launches in this scenario are set by the Year 5 revenue target: the launch plan is scaled, keeping its shape, to the smallest plan that reaches it.";
  return `${how} ${conclusion(r)}`;
}

export const scaleLaunchFeasibility: ExhibitDef<R> = {
  ...scaleLaunchFeasibilityV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: scaleLaunchFeasibilityV1.table.columns,
    rows: (r) => [
      ...scaleLaunchFeasibilityV1.table.rows(r),
      ...(r.launchPlan
        ? [{ label: `Launches by plan year, set by ${DRIVER_TEXT[r.launchPlan.driver]}`, cells: r.launchPlan.launches, unit: "count" as const }]
        : []),
    ],
  },
  dependsOn: {
    outputs: [...scaleLaunchFeasibilityV1.dependsOn.outputs, "launchPlan.driver", "launchPlan.launches"],
    parameters: [...scaleLaunchFeasibilityV1.dependsOn.parameters, "launchDriver", "revenueTarget5"],
  },
  methodology:
    "Launches come from one driver (engine 05.04): the launch plan as entered, the acquisition funnel (each year launches the whole number of members the funnel is expected to sign, spread over the year like the plan) or the Year 5 revenue target (the plan scaled to the smallest plan that reaches it). " +
    scaleLaunchFeasibilityV1.methodology.replace("The check never changes the launches the network model runs.", "The check itself never changes the launches the network model runs."),
};
