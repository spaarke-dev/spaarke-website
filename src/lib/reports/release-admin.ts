/**
 * SERVER-ONLY. The helpers behind the staff release page
 * (/admin/reports/releases, BP-03 contract L4, decision M17, task 062).
 *
 * The page proposes a release for one audience from a snapshot, shows what it
 * changes against the audience's current release, and lets an approver store
 * and publish it. The stages:
 *
 * - **Stage** (`stageProposal`): pure. The manifest (every consumer the
 *   audience has, from `CONSUMERS`), the changed parameters (`diffInputs`
 *   against the current release's snapshot) and the affected exhibits and
 *   consumers (`affectedBy`). Nothing is written.
 * - **Approve** (`approveProposal`): approvers only, checked before any write.
 *   Stores the snapshot (write-once, shared by every audience) and then the
 *   release manifest (`createRelease`, write-once). Storing does not publish.
 * - **Publish** and **roll back** are `publishRelease` and `rollback`
 *   (releases.ts), called from the page as they are.
 *
 * Ids and hashes only: no figure is logged, and the summaries name
 * parameters, exhibits and consumers, never values.
 */
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { affectedBy, CONSUMERS, diffInputs, type Consumer } from "./dependencies";
import { exhibitById } from "./registry";
import { createRelease, currentRelease, publishRelease, ReleaseError, validateDraft, type Release, type ReleaseDeps, type ReleaseDraft, type ReleaseExhibit, type ReleasePointer } from "./releases";
import type { Audience } from "./types";

/** The audiences release 1 covers (decision M17, task 080). */
export const RELEASE_ONE_AUDIENCES: readonly Audience[] = ["investor", "investor-plan"];

export const AUDIENCE_LABELS: Record<Audience, string> = {
  public: "Public",
  investor: "Investors",
  "investor-plan": "Investors with Business Plan access",
  member: "Members",
  corporate: "Corporate clients",
  staff: "Staff",
};

/** What a release needs from a snapshot: its identity and hashes, and its inputs for the diff. */
export type SnapshotRef = {
  snapshotId: string;
  inputHash: string;
  outputHash: string;
  inputs: Readonly<Record<string, unknown>>;
};

/** The consumers that render for an audience, in `CONSUMERS` order. */
export function consumersFor(audience: Audience, consumers: readonly Consumer[] = CONSUMERS): Consumer[] {
  return consumers.filter((c) => c.audience === audience);
}

/**
 * The manifest a release pins: one entry per consumer of the audience, each
 * at its exhibit's latest non-retired version. A consumer whose exhibit is not
 * registered is refused, so a release never pins an exhibit that cannot render.
 */
export function buildManifest(audience: Audience, rendererVersion: string, consumers: readonly Consumer[] = CONSUMERS): ReleaseExhibit[] {
  return consumersFor(audience, consumers).map((c) => {
    const e = exhibitById(c.exhibitId);
    if (!e) throw new ReleaseError(`Consumer ${c.consumerId} names an exhibit that is not registered`);
    return { exhibitId: c.exhibitId, version: e.version, variant: c.variant, rendererVersion, consumer: c.consumerId };
  });
}

/** What changed against the current release, by name. */
export type DiffSummary = {
  /** True when the audience has no release yet: everything is new. */
  firstRelease: boolean;
  /** True when the baseline release's snapshot is not stored, so inputs cannot be compared. */
  baselineMissing: boolean;
  /** Same snapshot output as the current release. */
  sameOutput: boolean;
  /** Input keys whose values differ, sorted. */
  changedParameters: string[];
  /** Exhibits pinned now at a different version than the current release pins. */
  exhibitVersionChanges: { exhibitId: string; consumer: string; from: number | null; to: number }[];
  /** One plain sentence for the page. */
  text: string;
};

export function diffSummary(
  next: Pick<SnapshotRef, "outputHash" | "inputs">,
  manifest: readonly ReleaseExhibit[],
  current: { release: Release; inputs: Readonly<Record<string, unknown>> | null } | null,
): DiffSummary {
  if (!current) {
    return {
      firstRelease: true,
      baselineMissing: false,
      sameOutput: false,
      changedParameters: [],
      exhibitVersionChanges: manifest.map((m) => ({ exhibitId: m.exhibitId, consumer: m.consumer, from: null, to: m.version })),
      text: "This audience has no release yet, so every exhibit and consumer below is new.",
    };
  }
  const changedParameters = current.inputs ? diffInputs(current.inputs, next.inputs) : [];
  const pinned = new Map(current.release.exhibits.map((e) => [`${e.consumer}|${e.exhibitId}`, e.version]));
  const exhibitVersionChanges = manifest
    .map((m) => ({ exhibitId: m.exhibitId, consumer: m.consumer, from: pinned.get(`${m.consumer}|${m.exhibitId}`) ?? null, to: m.version }))
    .filter((c) => c.from !== c.to);
  const sameOutput = current.release.outputHash === next.outputHash;
  const parts: string[] = [];
  if (!current.inputs) parts.push(`The snapshot of release ${current.release.releaseId} is not stored, so its inputs cannot be compared.`);
  else if (changedParameters.length) parts.push(`${changedParameters.length === 1 ? "One parameter differs" : `${changedParameters.length} parameters differ`} from release ${current.release.releaseId}.`);
  else parts.push(`No parameter differs from release ${current.release.releaseId}.`);
  if (sameOutput) parts.push("The outputs are identical.");
  if (exhibitVersionChanges.length) parts.push(`${exhibitVersionChanges.length === 1 ? "One pinned exhibit changes version" : `${exhibitVersionChanges.length} pinned exhibits change version`}.`);
  return { firstRelease: false, baselineMissing: !current.inputs, sameOutput, changedParameters, exhibitVersionChanges, text: parts.join(" ") };
}

/** A staged proposal: everything the approver reviews. Nothing in it is stored. */
export type Proposal = {
  audience: Audience;
  snapshot: Omit<SnapshotRef, "inputs">;
  manifest: ReleaseExhibit[];
  diff: DiffSummary;
  /** The exhibits and consumers of this audience the change reaches; on a first release, all of them. */
  affected: { exhibits: string[]; consumers: Consumer[] };
  /** The release this one would supersede. */
  supersedes: string | null;
};

export function stageProposal(input: {
  audience: Audience;
  snapshot: SnapshotRef;
  current: { release: Release; inputs: Readonly<Record<string, unknown>> | null } | null;
  rendererVersion: string;
  consumers?: readonly Consumer[];
}): Proposal {
  const consumers = input.consumers ?? CONSUMERS;
  const manifest = buildManifest(input.audience, input.rendererVersion, consumers);
  const diff = diffSummary(input.snapshot, manifest, input.current);
  const own = consumersFor(input.audience, consumers);
  let affected: Proposal["affected"];
  if (diff.firstRelease || diff.baselineMissing) {
    affected = { exhibits: [...new Set(own.map((c) => c.exhibitId))], consumers: own };
  } else {
    const a = affectedBy(diff.changedParameters, own);
    const versioned = new Set(diff.exhibitVersionChanges.map((v) => v.exhibitId));
    const exhibits = [...new Set([...a.exhibits.filter((id) => own.some((c) => c.exhibitId === id)), ...versioned])];
    affected = { exhibits, consumers: own.filter((c) => exhibits.includes(c.exhibitId)) };
  }
  const { snapshotId, inputHash, outputHash } = input.snapshot;
  return { audience: input.audience, snapshot: { snapshotId, inputHash, outputHash }, manifest, diff, affected, supersedes: input.current?.release.releaseId ?? null };
}

/** A release id for an audience and time: `<audience>-yyyymmdd-hhmmss`, lowercase. */
export function newReleaseId(audience: Audience, now = new Date()): string {
  const iso = now.toISOString();
  return `${audience}-${iso.slice(0, 10).replace(/-/g, "")}-${iso.slice(11, 19).replace(/:/g, "")}`;
}

export function draftFromProposal(p: Proposal, releaseId: string, rationale: string): ReleaseDraft {
  return {
    releaseId,
    audience: p.audience,
    snapshotId: p.snapshot.snapshotId,
    outputHash: p.snapshot.outputHash,
    exhibits: p.manifest.map((e) => ({ ...e })),
    rationale,
    changedParameters: [...p.diff.changedParameters],
    ...(p.supersedes ? { supersedes: p.supersedes } : {}),
  };
}

// ---------------------------------------------------------------------------
// Snapshots a release pins, stored beside the releases (write-once)
// ---------------------------------------------------------------------------

const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const SNAPSHOT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,80}$/;

/** `<program>/snapshots/<snapshotId>.json` in the private container: one record for every audience that pins it. */
export function snapshotBlobName(program: string, snapshotId: string): string {
  if (!PROGRAM_RE.test(program)) throw new ReleaseError("Invalid program");
  if (!SNAPSHOT_ID_RE.test(snapshotId)) throw new ReleaseError("Invalid snapshot id");
  return `${program}/snapshots/${snapshotId.replace(/:/g, "_")}.json`;
}

/** A stored snapshot record, or null. The page reads only `inputs`, `inputHash` and `outputHash`. */
export async function readStoredSnapshot(deps: Pick<ReleaseDeps, "store">, program: string, snapshotId: string): Promise<(SnapshotRef & Record<string, unknown>) | null> {
  const s = await deps.store.get(snapshotBlobName(program, snapshotId));
  if (!s) return null;
  const r = JSON.parse(s.body) as SnapshotRef & Record<string, unknown>;
  return r && typeof r.inputs === "object" && r.inputs ? r : null;
}

/**
 * Approve a staged proposal: store its snapshot (once; an equal record already
 * stored is reused, a different one under the same id is refused) and then the
 * release manifest. The approver is checked before anything is written.
 */
export async function approveProposal(
  deps: ReleaseDeps,
  program: string,
  proposal: Proposal,
  snapshotRecord: SnapshotRef & Record<string, unknown>,
  releaseId: string,
  rationale: string,
  approver: Principal | null,
): Promise<Release> {
  const isApprover = deps.isApprover ?? ((p: Principal) => canApprove(p));
  if (!approver || !isApprover(approver)) throw new ReleaseError("Only an approver may approve a release");
  if (snapshotRecord.snapshotId !== proposal.snapshot.snapshotId || snapshotRecord.outputHash !== proposal.snapshot.outputHash) {
    throw new ReleaseError("The snapshot no longer matches the staged proposal; stage it again");
  }
  const draft = draftFromProposal(proposal, releaseId, rationale);
  // Check the draft before writing the snapshot, so a bad draft writes nothing.
  validateDraft(draft);
  const name = snapshotBlobName(program, proposal.snapshot.snapshotId);
  if (!(await deps.store.putIfAbsent(name, JSON.stringify(snapshotRecord)))) {
    const stored = await readStoredSnapshot(deps, program, proposal.snapshot.snapshotId);
    if (!stored || stored.outputHash !== proposal.snapshot.outputHash || stored.inputHash !== proposal.snapshot.inputHash) {
      throw new ReleaseError(`A different snapshot is already stored as ${proposal.snapshot.snapshotId}`);
    }
  }
  return createRelease(deps, program, draft, approver);
}

/**
 * Stage, approve and publish one snapshot for an audience in one step: the
 * campaign page's "Publish the live model" (Ralph, 2026-12-17). The same rules
 * as the three steps on the release page: the approver is checked before
 * anything is written, the snapshot and release are written once, and the
 * pointer moves last. If the publish fails after the approval, the release
 * stays stored and unpublished, and the error says so.
 */
export async function publishSnapshot(
  deps: ReleaseDeps,
  program: string,
  input: {
    audience: Audience;
    snapshot: SnapshotRef & Record<string, unknown>;
    rendererVersion: string;
    releaseId: string;
    rationale: string;
    approver: Principal | null;
    consumers?: readonly Consumer[];
  },
): Promise<{ release: Release; pointer: ReleasePointer }> {
  const isApprover = deps.isApprover ?? ((p: Principal) => canApprove(p));
  if (!input.approver || !isApprover(input.approver)) throw new ReleaseError("Only an approver may publish a release");
  const cur = await currentRelease(deps, program, input.audience);
  const stored = cur ? await readStoredSnapshot(deps, program, cur.snapshotId).catch(() => null) : null;
  const proposal = stageProposal({
    audience: input.audience,
    snapshot: input.snapshot,
    current: cur ? { release: cur, inputs: stored?.inputs ?? null } : null,
    rendererVersion: input.rendererVersion,
    ...(input.consumers ? { consumers: input.consumers } : {}),
  });
  const release = await approveProposal(deps, program, proposal, input.snapshot, input.releaseId, input.rationale, input.approver);
  try {
    const pointer = await publishRelease(deps, program, input.audience, release.releaseId, input.approver);
    return { release, pointer };
  } catch (err) {
    const why = err instanceof Error ? err.message : "the publish failed";
    throw new ReleaseError(`Release ${release.releaseId} is approved and stored, but it was not published: ${why}. Publish it from the release page.`);
  }
}

/** The release ids a page can offer to publish: the pointer history and the current release's chain, newest first. */
export function knownReleaseIds(pointerHistory: readonly { releaseId: string; from: string | null }[], chain: readonly string[]): string[] {
  const out: string[] = [];
  const add = (id: string | null | undefined) => {
    if (id && !out.includes(id)) out.push(id);
  };
  [...pointerHistory].reverse().forEach((h) => {
    add(h.releaseId);
    add(h.from);
  });
  chain.forEach(add);
  return out;
}
