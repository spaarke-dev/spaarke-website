import type { AssumptionSet, SetStatus } from "@/lib/scenario/assumption-sets";
import { network as networkV4, type InvestorInputs } from "@/lib/scenario/investor";
import { calculate as calculateV5, network as networkV5, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef } from "@/lib/reports/types";
import type { NetworkAnnualSource } from "@/lib/reports/exhibits/network-annual-revenue";

/**
 * The engine result Our Pitch's exhibits read (BP-03 task 012, spec FR-19):
 * computed by the Scenario Lab's own engine from the set the lab shows the
 * participant, so the tiles, the chart and the lab always agree. No figure is
 * stored here or anywhere in this repository; without a set there is nothing
 * to show. Once an investor release is published, Our Pitch reads the
 * released snapshot through `releasedPlanResult` instead (task 063); this
 * served-set reader is the path before the first release.
 *
 * `network.annual-revenue` reads only the five annual network rows, which
 * both the investor-v4 and investor-v5 engines produce, so it renders on
 * either. Every other exhibit reads the full investor-v5 result, which is
 * computed only when a referenced exhibit needs it.
 */
export const NETWORK_ANNUAL_REVENUE = "network.annual-revenue";

export type PlanResult = {
  /** Whether Ralph has reconciled the set; an unreconciled set's figures are illustrative. */
  status: SetStatus;
  /** The result an exhibit reads, or null when the served engine cannot supply it. */
  resultFor: <R>(exhibit: ExhibitDef<R>) => R | null;
};

/**
 * The same reader over a released, verified engine result (task 063): the
 * result `releasedResult` (reports/released.ts) returns, never recalculated
 * here. `status` is the reconciliation status of the set the snapshot came
 * from; the caller passes "unreconciled" when it cannot tell.
 */
export function releasedPlanResult(result: ReturnType<typeof calculateV5>, status: SetStatus): PlanResult {
  const network: NetworkAnnualSource = { network: { annual: result.network.annual.slice(0, 5) } };
  const resultFor = <R,>(exhibit: ExhibitDef<R>): R | null => {
    if (exhibit.exhibitId === NETWORK_ANNUAL_REVENUE) return network as R;
    return exhibit.engine === "investor-v5" ? (result as R) : null;
  };
  return { status, resultFor };
}

type ServedSet =AssumptionSet<InvestorInputs> | AssumptionSet<InvestorV5Inputs>;

export function planResult(set: ServedSet | null | undefined): PlanResult | null {
  if (!set) return null;
  try {
    const annual =
      set.engine === "investor-v5"
        ? networkV5(set.inputs as InvestorV5Inputs).annual
        : set.engine === "investor"
          ? networkV4(set.inputs as InvestorInputs).annual
          : null;
    if (!annual || annual.length < 5) return null;
    // The five years the exhibit's periods name; a selection, not a calculation.
    const network: NetworkAnnualSource = { network: { annual: annual.slice(0, 5) } };
    let full: ReturnType<typeof calculateV5> | null | undefined;
    const resultFor = <R,>(exhibit: ExhibitDef<R>): R | null => {
      if (exhibit.exhibitId === NETWORK_ANNUAL_REVENUE) return network as R;
      if (set.engine !== "investor-v5" || exhibit.engine !== "investor-v5") return null;
      if (full === undefined) {
        try {
          full = calculateV5(set.inputs as InvestorV5Inputs);
        } catch {
          full = null;
        }
      }
      return full as R | null;
    };
    return { status: set.status, resultFor };
  } catch {
    // A set the engine refuses shows as pending, never as a guess.
    return null;
  }
}
