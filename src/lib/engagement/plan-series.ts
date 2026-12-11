import type { AssumptionSet, SetStatus } from "@/lib/scenario/assumption-sets";
import { network as networkV4, type InvestorInputs } from "@/lib/scenario/investor";
import { network as networkV5, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";

/**
 * The standard plan's five years for Our Pitch's Investment Proposition tiles
 * (Ralph, 2026-12-11): annual revenue and Firm-MSOs live at each year end,
 * computed by the Scenario Lab's own engine from the set the lab shows the
 * participant, so the tiles and the lab always agree. No figure is stored
 * here or anywhere in this repository; without a set there is nothing to show.
 */
export type PlanSeries = {
  /** Annual external revenue, Y1 to Y5, in thousands of dollars. */
  revenueK: number[];
  /** Firm-MSOs live at the end of each year, Y1 to Y5. */
  live: number[];
  /** Whether Ralph has reconciled the set; an unreconciled set's figures are illustrative. */
  status: SetStatus;
};

export function planSeries(set: AssumptionSet<InvestorInputs> | AssumptionSet<InvestorV5Inputs> | null | undefined): PlanSeries | null {
  if (!set) return null;
  try {
    const annual =
      set.engine === "investor-v5"
        ? networkV5(set.inputs as InvestorV5Inputs).annual
        : set.engine === "investor"
          ? networkV4(set.inputs as InvestorInputs).annual
          : null;
    if (!annual || annual.length < 5) return null;
    const five = annual.slice(0, 5);
    return { revenueK: five.map((y) => y.revenue), live: five.map((y) => y.live), status: set.status };
  } catch {
    // A set the engine refuses shows as pending, never as a guess.
    return null;
  }
}

/** Thousands of dollars as the page writes them: $94.2M, or $850K under a million. */
export function formatRevenueK(k: number): string {
  if (Math.abs(k) >= 1000) return `$${(k / 1000).toFixed(1)}M`;
  return `$${Math.round(k)}K`;
}
