/**
 * The dependency index (BP-03 contract L4, spec FR-09, task 061).
 *
 * From parameter and output ids to exhibits (the registry's `dependsOn`) to
 * consumers (the list below), so a changed assumption lists every surface it
 * reaches before a release. Pure: no storage, no figures.
 *
 * Add a consumer here when a surface starts rendering an exhibit; a release
 * manifest (releases.ts) names consumers by these ids.
 */
import { allExhibits } from "./registry";
import { INVESTOR_REPORTS } from "./reports";
import type { Audience, Variant } from "./types";

export type Surface = "lab" | "our-pitch" | "plan" | "print" | "deck";

export type Consumer = {
  consumerId: string;
  surface: Surface;
  exhibitId: string;
  variant: Variant;
  audience: Audience;
};

/** Exhibits the investor deck places, besides the revenue card (task 064 mapping, deck README). */
export const DECK_EXHIBITS = [
  "member.fee-bridge",
  "mso.unit-economics",
  "mso.maturity",
  "scale.launch-feasibility",
  "mso.released-hours",
  "scale.operating-leverage",
  "finance.five-year-summary",
  "capital.funding-summary",
  "capital.monthly-cash",
  "capital.tornado",
] as const;

export const CONSUMERS: readonly Consumer[] = [
  { consumerId: "lab.network-annual-revenue", surface: "lab", exhibitId: "network.annual-revenue", variant: "interactive", audience: "investor" },
  { consumerId: "our-pitch.network-annual-revenue", surface: "our-pitch", exhibitId: "network.annual-revenue", variant: "exhibit", audience: "investor" },
  // Our Pitch's `plan:revenue` tile is the card variant (task 012); pinned too, so it renders from a release (task 063).
  { consumerId: "our-pitch.network-annual-revenue-card", surface: "our-pitch", exhibitId: "network.annual-revenue", variant: "card", audience: "investor" },
  // The Investment Proposition (PropositionSection) reads the Plan Case's headline figures and trajectory; without
  // these pins any published release sent Our Pitch back to the older, material-only layout (Ralph, 2026-12-16).
  { consumerId: "our-pitch.summary-kpis", surface: "our-pitch", exhibitId: "summary.kpis", variant: "card", audience: "investor" },
  { consumerId: "our-pitch.summary-trajectory", surface: "our-pitch", exhibitId: "summary.trajectory", variant: "card", audience: "investor" },
  { consumerId: "plan.network-annual-revenue", surface: "plan", exhibitId: "network.annual-revenue", variant: "detailed", audience: "investor-plan" },
  { consumerId: "print.network-annual-revenue", surface: "print", exhibitId: "network.annual-revenue", variant: "exhibit", audience: "investor" },
  { consumerId: "deck.network-annual-revenue", surface: "deck", exhibitId: "network.annual-revenue", variant: "card", audience: "investor" },
  // The private investor deck's finance slides (task 064, decision M18): slide-sized exhibit exports.
  ...DECK_EXHIBITS.map((exhibitId): Consumer => ({ consumerId: `deck.${exhibitId}`, surface: "deck", exhibitId, variant: "exhibit", audience: "investor" })),
  // The lab's report screens (task 035) render every exhibit of the investor reports R0 to R5.
  ...INVESTOR_REPORTS.filter((r) => r.audiences.includes("investor"))
    .flatMap((r) => r.exhibits)
    .filter((exhibitId) => exhibitId !== "network.annual-revenue")
    .map((exhibitId): Consumer => ({ consumerId: `lab.${exhibitId}`, surface: "lab", exhibitId, variant: "interactive", audience: "investor" })),
];

export type Affected = {
  /** Exhibit ids whose `dependsOn` names any of the ids, in registry order. */
  exhibits: string[];
  /** The consumers of those exhibits, in `CONSUMERS` order. */
  consumers: Consumer[];
};

/**
 * The exhibits and consumers a change reaches. Ids are parameter ids (such as
 * `launches3`) or engine output ids (such as `network.annual.revenue`).
 * Every registered version of an exhibit counts, retired ones excepted.
 */
export function affectedBy(ids: readonly string[], consumers: readonly Consumer[] = CONSUMERS): Affected {
  const changed = new Set(ids);
  const exhibits: string[] = [];
  for (const e of allExhibits()) {
    if (e.status === "retired" || exhibits.includes(e.exhibitId)) continue;
    if ([...e.dependsOn.parameters, ...e.dependsOn.outputs].some((d) => changed.has(d))) exhibits.push(e.exhibitId);
  }
  return { exhibits, consumers: consumers.filter((c) => exhibits.includes(c.exhibitId)) };
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * The input keys whose values differ between two input objects, sorted. A key
 * present on one side only counts as changed. Selection only: values are
 * compared, never combined.
 */
export function diffInputs(before: Readonly<Record<string, unknown>>, after: Readonly<Record<string, unknown>>): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((k) => !(k in before) || !(k in after) || !same(before[k], after[k])).sort();
}
