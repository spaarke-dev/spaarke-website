/**
 * SERVER-ONLY, STAFF ROUTES ONLY. The staff-only exhibit registry (BP-03
 * task 071): the R6 Enterprise & Investment Value exhibits, staff-only until
 * decision M6 releases them.
 *
 * Kept apart from the shared registry on purpose. `registry.ts` loads
 * `BUILT_IN_EXHIBITS`, and client components and investor routes reach it
 * (ReportView, Our Pitch, the investor lab); registering R6 there would pull
 * the investment module into their bundles. Only staff routes (under
 * src/app/admin and src/app/api/admin) import this module; the import-graph
 * test (src/components/scenario/import-graph.test.ts) and
 * scripts/check-engagement.mts enforce it.
 *
 * The exhibits never reach the shared registry, so `exhibitById` on an
 * investor surface cannot resolve them; staff hosts resolve through
 * `staffExhibitById`, which falls back to the shared registry.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { investment, readEngine, type InvestmentInputs, type InvestmentOutputs } from "@/lib/scenario/investment";
import { exhibitById, reportById } from "./registry";
import type { ExhibitDef } from "./types";
import { investmentValuationMatrix } from "./r6/valuation-matrix";
import { investmentOwnershipProceeds } from "./r6/ownership-proceeds";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;

/** Staff-only exhibits, in display order. */
export const STAFF_EXHIBITS: readonly AnyExhibit[] = [investmentValuationMatrix, investmentOwnershipProceeds];

/** The R6 exhibit ids (report `investment-value`). */
export const R6_EXHIBIT_IDS = ["investment.valuation-matrix", "investment.ownership-proceeds"] as const;

const index = new Map<string, AnyExhibit>();
for (const e of STAFF_EXHIBITS) {
  const k = `${e.exhibitId}@${e.version}`;
  if (index.has(k) || exhibitById(e.exhibitId, e.version)) throw new Error(`Exhibit ${k} is already registered`);
  if (!/^[a-z]+(\.[a-z0-9-]+)+$/.test(e.exhibitId)) throw new Error(`Exhibit id ${e.exhibitId} must look like domain.name`);
  if (!(e.audiences.length === 1 && e.audiences[0] === "staff")) throw new Error(`Staff exhibit ${e.exhibitId} must have the staff audience only`);
  index.set(k, e);
}

/** A staff-only exhibit, or any shared one; the latest non-retired version when none is given. */
export function staffExhibitById(id: string, version?: number): AnyExhibit | null {
  if (version !== undefined) return index.get(`${id}@${version}`) ?? exhibitById(id, version);
  const own = STAFF_EXHIBITS.filter((e) => e.exhibitId === id && e.status !== "retired").sort((a, b) => b.version - a.version)[0];
  return own ?? exhibitById(id);
}

/** A report's exhibits for a staff host, resolved through both registries, in the report's order. */
export function staffReportExhibits(reportId: string): AnyExhibit[] {
  return (reportById(reportId)?.exhibits ?? []).map((id) => staffExhibitById(id)).filter((e): e is AnyExhibit => e !== null);
}

/**
 * The R6 exhibits' result: `investment()` over the scenario's engine run and,
 * optionally, a downside run. Inputs come from a staff assumption set or, until
 * one carries them, the synthetic staff fixture (r6/fixture.ts).
 */
export function investmentSource(
  inputs: InvestmentInputs,
  scenario: { outputs: Pick<InvestorV5Outputs, "network">; label?: string },
  downside?: { outputs: Pick<InvestorV5Outputs, "network">; label?: string },
): InvestmentOutputs {
  const cases = [readEngine(scenario.outputs, scenario.label ?? "Scenario")];
  if (downside) cases.push(readEngine(downside.outputs, downside.label ?? "Downside"));
  return investment(inputs, cases);
}
