/**
 * What investors see, in plain words (Ralph, 2026-12-17). Pure: the campaign
 * page and the release page read storage and pass the facts in; this module
 * only decides the state and writes the sentences.
 *
 * - **none**: the audience has no published release. Investors see the live
 *   model on its default case.
 * - **matches**: the published release pins a snapshot of the live set
 *   version, made from the served set itself.
 * - **behind**: the published release pins an older (or other) set version.
 * - **other**: the release pins the live version, but from a snapshot that is
 *   not the served set on its default case (a shared scenario, say).
 *
 * Ids, versions and names only: never a figure.
 */
import type { Release } from "./releases";
import type { Audience } from "./types";

/** The audiences the campaign page shows, in the words it uses. */
export const SEES_LABELS: Partial<Record<Audience, string>> = {
  investor: "All investors",
  "investor-plan": "Investors with Business Plan access",
};

/** A model version as people read it: the model release, when the set has one, and the set version. */
export type ModelVersion = { version: string; modelVersion?: string | null };

export function versionText(v: ModelVersion): string {
  return v.modelVersion ? `${v.modelVersion} (set ${v.version})` : v.version;
}

/** The snapshot a release pins, as far as the set behind it goes. */
export type PinnedSnapshot = {
  /** The set version the snapshot was made from; null when it cannot be told. */
  version: string | null;
  modelVersion?: string | null;
  /** True when the snapshot was made from the served set on its default case. */
  fromServedSet: boolean;
};

/** A served-set snapshot id is `set-<version>-<12 hex>` (resolve.ts). */
const SERVED_ID_RE = /^set-(.+)-[0-9a-f]{12}$/;

/**
 * The set behind a release's snapshot: the stored record's `setId` and
 * `modelVersion` when the record is stored, otherwise the version read back
 * from a served-set snapshot id.
 */
export function pinnedSnapshot(snapshotId: string, record: Readonly<Record<string, unknown>> | null): PinnedSnapshot {
  const m = SERVED_ID_RE.exec(snapshotId);
  const fromServedSet = Boolean(m);
  const setId = typeof record?.setId === "string" && record.setId ? record.setId : (m?.[1] ?? null);
  const modelVersion = typeof record?.modelVersion === "string" && record.modelVersion ? record.modelVersion : null;
  return { version: setId, modelVersion, fromServedSet };
}

/** The live model the campaign serves: its v5 set version and default case. Null when no v5 set is served. */
export type LiveModel = ModelVersion & { caseLabel: string | null };

export type ReleaseState = "none" | "matches" | "behind" | "other";

export type ReleaseStatus = {
  state: ReleaseState;
  /** "Published: release ..." or "No release yet: ...". */
  current: string;
  /** Whether it matches the live model, in one line; empty when there is no live model to compare to. */
  comparison: string;
};

const caseText = (live: LiveModel) => live.caseLabel ?? "default case";

/**
 * The state of one audience. `formatDate` turns the approval time into the
 * page's date format.
 */
export function releaseStatus(
  release: Pick<Release, "releaseId" | "approvedBy" | "approvedAt"> | null,
  pinned: PinnedSnapshot | null,
  live: LiveModel | null,
  formatDate: (iso: string) => string = (iso) => iso.slice(0, 10),
): ReleaseStatus {
  if (!release) {
    return {
      state: "none",
      current: live
        ? `No release yet: investors see the live model's ${caseText(live)} (version ${versionText(live)}).`
        : "No release yet, and no approved investor-v5 model is served.",
      comparison: "",
    };
  }
  const model = pinned?.version ? `model ${versionText({ version: pinned.version, modelVersion: pinned.modelVersion })}` : "model version not recorded";
  const current = `Published: release ${release.releaseId}, ${model}, approved by ${release.approvedBy} on ${formatDate(release.approvedAt)}.`;
  if (!live) return { state: "behind", current, comparison: "No approved investor-v5 model is served, so this release cannot be compared to it." };
  const seen = pinned?.version ? versionText({ version: pinned.version, modelVersion: pinned.modelVersion }) : "an unrecorded version";
  if (pinned?.version !== live.version) {
    return {
      state: "behind",
      current,
      comparison: `The live model is version ${versionText(live)}; investors still see version ${seen}. Publish to bring them up to date.`,
    };
  }
  if (!pinned.fromServedSet) {
    return {
      state: "other",
      current,
      comparison: `This release is built on the live model, version ${versionText(live)}, but not on its ${caseText(live)}. Publish to show investors the ${caseText(live)}.`,
    };
  }
  return { state: "matches", current, comparison: "Matches the live model." };
}

/** Whether the one-click publish is offered, and if not, why. */
export type PublishGate = { allowed: boolean; reason: string };

export function publishGate(input: { approver: boolean; state: ReleaseState; live: LiveModel | null; storage: boolean }): PublishGate {
  if (!input.approver) return { allowed: false, reason: "Only the approvers named in PLAN_APPROVERS can publish." };
  if (!input.storage) return { allowed: false, reason: "Storage is not configured." };
  if (!input.live) return { allowed: false, reason: "No approved investor-v5 model is served yet, so there is nothing to publish." };
  if (input.state === "matches") return { allowed: false, reason: "Investors already see the live model." };
  return { allowed: true, reason: "" };
}

/**
 * Whether publishing `candidate` would move the audience back: it was approved
 * before the release published now. Release ids carry the time, so they break
 * a tie or stand in for a missing time.
 */
export function isOlderRelease(candidate: Pick<Release, "releaseId" | "approvedAt">, current: Pick<Release, "releaseId" | "approvedAt"> | null): boolean {
  if (!current || candidate.releaseId === current.releaseId) return false;
  const a = Date.parse(candidate.approvedAt);
  const b = Date.parse(current.approvedAt);
  if (Number.isFinite(a) && Number.isFinite(b) && a !== b) return a < b;
  return candidate.releaseId < current.releaseId;
}
