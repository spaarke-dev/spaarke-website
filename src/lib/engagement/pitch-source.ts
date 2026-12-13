import { exhibitById } from "@/lib/reports/registry";
import { isPinned, releasedIdentity } from "@/lib/reports/release-identity";
import type { Released } from "@/lib/reports/released";
import type { ExhibitDef, Variant } from "@/lib/reports/types";
import type { ServedLab } from "@/lib/scenario/served";
import { versionLabel } from "@/lib/scenario/versions";
import type { Opportunity } from "./pitch";
import { planResult, releasedPlanResult, type PlanResult } from "./plan-series";

/**
 * What Our Pitch's exhibit tiles read (BP-03 task 012, spec FR-19): the
 * engine result, the identity printed with each exhibit, and the
 * participant's audiences, decided on the server (contract L5).
 */
export type PitchExhibits = {
  plan: PlanResult;
  scenarioLabel: string;
  asOf: string;
  versionLine: string;
  /** The released snapshot, printed with each exhibit (task 063). */
  snapshotId?: string;
  visible: (exhibit: ExhibitDef<unknown>, variant: Variant) => boolean;
  /**
   * Set once an investor release is published (task 063): the release's id
   * and approval date, and whether its manifest pins an exhibit for Our Pitch
   * at this id, version and variant. An exhibit it does not pin shows
   * "Pending release", never a live figure. Absent before the first release.
   */
  release?: {
    releaseId: string;
    approvedAt: string;
    pinned: (exhibit: ExhibitDef<unknown>, variant: Variant) => boolean;
  };
};

/**
 * What a tile shows (task 063): the exhibit when it can render (registered,
 * readable by this participant, pinned by the release when there is one, and
 * computable from the result), "pending-release" when a release is published
 * but does not pin it, or null (the tile's own pending text).
 */
export function pitchTile(ref: Opportunity["metrics"][number]["exhibit"], plan: PitchExhibits | null) {
  if (!ref || !plan) return null;
  const exhibit = exhibitById(ref.id) as ExhibitDef<unknown> | null;
  if (!exhibit || !plan.visible(exhibit, ref.variant)) return null;
  if (plan.release && !plan.release.pinned(exhibit, ref.variant)) return "pending-release" as const;
  const result = plan.plan.resultFor(exhibit);
  return result === null ? null : { exhibit, result, variant: ref.variant };
}

/**
 * Where Our Pitch's exhibits read from (BP-03 task 012, task 063). The rule,
 * in order:
 *
 * 1. No investor release published (`released` is null): the set the
 *    Scenario Lab shows, opened on its default case, as before the first
 *    release. Its footnote marks the figures illustrative unless the set is
 *    reconciled.
 * 2. A release published and verified: the released snapshot's result, and
 *    only the exhibits its manifest pins for Our Pitch (id, version and
 *    variant); any other exhibit tile shows "Pending release". The identity
 *    names the release, its snapshot and its approval date.
 * 3. A release published but not servable (its snapshot missing, on another
 *    engine version, or not reproducing its hashes): every exhibit tile shows
 *    "Pending release". The served set is never swapped in.
 *
 * Pure: the caller loads the lab and the release and supplies the audience check.
 */
export function pitchExhibitsFor(
  lab: ServedLab | null,
  released: Released | null,
  visible: (exhibit: ExhibitDef<unknown>, variant: Variant) => boolean,
): PitchExhibits | null {
  if (released) {
    if (!released.ok) {
      const r = released.release;
      return {
        plan: { status: "unreconciled", resultFor: () => null },
        scenarioLabel: r ? `Release ${r.releaseId}` : "Investor release",
        asOf: r ? r.approvedAt.slice(0, 10) : "",
        versionLine: "",
        visible,
        release: { releaseId: r?.releaseId ?? "", approvedAt: r?.approvedAt ?? "", pinned: () => false },
      };
    }
    const { release, snapshot, result } = released;
    // The set's own status when the snapshot came from the set served now; otherwise it cannot be told, so illustrative.
    const status = lab && snapshot.setId && snapshot.setId === lab.set.version ? lab.set.status : "unreconciled";
    const id = releasedIdentity(release);
    return {
      plan: releasedPlanResult(result, status),
      scenarioLabel: id.scenarioLabel,
      asOf: id.asOf,
      snapshotId: id.snapshotId,
      versionLine: versionLabel(snapshot.engineVersion, { modelVersion: snapshot.modelVersion, version: snapshot.setId }),
      visible,
      release: {
        releaseId: release.releaseId,
        approvedAt: release.approvedAt,
        pinned: (exhibit, variant) => isPinned(release, "our-pitch", exhibit.exhibitId, exhibit.version, variant),
      },
    };
  }
  if (!lab) return null;
  // Before the first release: a v5 lab opens on the set's default case, so the exhibits read the same opening inputs.
  const plan = planResult(lab.edition === "v5" ? { ...lab.set, inputs: lab.opening } : lab.set);
  if (!plan) return null;
  const preset = lab.edition === "v5" ? lab.cases.find((c) => c.id === lab.set.defaultPreset)?.label : undefined;
  return {
    plan,
    scenarioLabel: preset ?? "Standard plan",
    asOf: lab.set.approvedAt ?? `set ${lab.set.version}`,
    versionLine: versionLabel(lab.set.engineVersion, lab.set),
    visible,
  };
}
