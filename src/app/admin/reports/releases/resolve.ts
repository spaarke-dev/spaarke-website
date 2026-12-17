/**
 * SERVER-ONLY. Shared by the release page and its server actions (BP-03 task
 * 062): which program, which snapshot, and the staged proposal. Reads only;
 * nothing here writes to storage.
 */
import type { Campaign } from "@/lib/market/campaigns";
import { RENDERER_VERSION } from "@/components/reports/ExhibitView";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { newReleaseId, publishSnapshot, readStoredSnapshot, stageProposal, type Proposal, type SnapshotRef } from "@/lib/reports/release-admin";
import { pinnedSnapshot, versionText, type LiveModel, type PinnedSnapshot } from "@/lib/reports/release-status";
import { currentRelease, ReleaseError, type Release, type ReleaseDeps, type ReleasePointer } from "@/lib/reports/releases";
import { makeSnapshot } from "@/lib/reports/snapshot";
import type { Audience } from "@/lib/reports/types";
import { investorV5Engine } from "@/lib/scenario/investor-v5";
import { servedInvestorLab } from "@/lib/scenario/served";
import { listShared } from "@/lib/scenario/store";

export type SnapshotSource = "served" | "stored" | "shared";
export const SNAPSHOT_SOURCES: readonly SnapshotSource[] = ["served", "stored", "shared"];

export type StagedSnapshot = { record: SnapshotRef & Record<string, unknown>; label: string };

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? "")).trim();
export const param = one;

/**
 * The snapshot a proposal pins.
 *
 * - `served`: the set investors are served now, opened on its default case,
 *   calculated here. Its id is derived from the set version and the input
 *   hash, so staging it twice names the same snapshot.
 * - `stored`: a snapshot an earlier release already stored (`ref` is its id).
 * - `shared`: a scenario shared in an engagement of this program (`ref` is
 *   `<engagementId>:<snapshotId>`), recorded as an approved-canonical
 *   snapshot whose parent is the shared one.
 */
export async function resolveSnapshot(deps: Pick<ReleaseDeps, "store">, campaign: Pick<Campaign, "slug" | "kind">, source: string, ref: string, staff: string): Promise<StagedSnapshot> {
  const program = campaign.slug;
  if (source === "served") {
    const lab = await servedInvestorLab(campaign);
    if (!lab) throw new ReleaseError("No assumption set is served for this program yet");
    if (lab.edition !== "v5") throw new ReleaseError("Investors are still served the investor-v4 set; the exhibits read investor-v5, so release from an approved v5 set");
    const inputs = lab.opening;
    const s = makeSnapshot(
      { engine: "investor-v5", engineVersion: investorV5Engine.ENGINE_VERSION, inputs, outputs: investorV5Engine.calculate(inputs) },
      {
        lifecycle: "approved-canonical",
        tenant: { program },
        owner: staff,
        setId: lab.set.version,
        ...(lab.set.modelVersion ? { modelVersion: lab.set.modelVersion } : {}),
        label: `Served set ${lab.set.version}${lab.set.defaultPreset ? `, case ${lab.set.defaultPreset}` : ""}`,
      },
    );
    const snapshotId = `set-${lab.set.version}-${s.inputHash.slice(0, 12)}`;
    return { record: { ...s, snapshotId } as unknown as StagedSnapshot["record"], label: String(s.label) };
  }
  if (source === "stored") {
    if (!ref) throw new ReleaseError("Enter the id of a stored snapshot");
    const s = await readStoredSnapshot(deps, program, ref);
    if (!s) throw new ReleaseError(`No snapshot ${ref} is stored for this program`);
    return { record: s, label: typeof s.label === "string" ? s.label : `Stored snapshot ${ref}` };
  }
  if (source === "shared") {
    const m = /^([0-9a-f]{12}):([0-9a-f]{21})$/.exec(ref);
    if (!m) throw new ReleaseError("Enter a shared scenario as <engagement id>:<snapshot id>");
    const [, engagementId, id] = m;
    const found = (await listShared({ programSlug: program, engagementId }, { engine: "investor-v5" }, 500)).find((s) => s.id === id);
    if (!found) throw new ReleaseError(`No investor-v5 scenario ${id} is shared in engagement ${engagementId}`);
    const s = makeSnapshot(
      { engine: "investor-v5", engineVersion: found.engineVersion, inputs: found.inputs, outputs: found.outputs },
      {
        snapshotId: `shared-${id}`,
        parentId: id,
        lifecycle: "approved-canonical",
        tenant: { program, engagement: engagementId },
        owner: staff,
        ...(found.lineage.setId ? { setId: found.lineage.setId } : {}),
        ...(found.lineage.modelVersion ? { modelVersion: found.lineage.modelVersion } : {}),
        label: `Shared scenario${found.title ? ` "${found.title}"` : ""} by ${found.author.name}`,
      },
    );
    return { record: s as unknown as StagedSnapshot["record"], label: String(s.label) };
  }
  throw new ReleaseError("Choose a snapshot source");
}

/** The audience's current release with its stored snapshot's inputs (null when not stored). */
export async function currentWithInputs(deps: ReleaseDeps, program: string, audience: Audience): Promise<{ release: Release; inputs: Readonly<Record<string, unknown>> | null } | null> {
  const release = await currentRelease(deps, program, audience);
  if (!release) return null;
  const s = await readStoredSnapshot(deps, program, release.snapshotId).catch(() => null);
  return { release, inputs: s?.inputs ?? null };
}

/** Stage a proposal: read-only. */
export async function stage(deps: ReleaseDeps, campaign: Pick<Campaign, "slug" | "kind">, audience: Audience, source: string, ref: string, staff: string): Promise<{ proposal: Proposal; snapshot: StagedSnapshot }> {
  const snapshot = await resolveSnapshot(deps, campaign, source, ref, staff);
  const current = await currentWithInputs(deps, campaign.slug, audience);
  return { proposal: stageProposal({ audience, snapshot: snapshot.record, current, rendererVersion: RENDERER_VERSION }), snapshot };
}

/** The live model a program serves investors: its v5 set version and default case; null when no v5 set is served. */
export async function liveModel(campaign: Pick<Campaign, "slug" | "kind">): Promise<LiveModel | null> {
  const lab = await servedInvestorLab(campaign);
  if (!lab || lab.edition !== "v5") return null;
  const caseLabel = lab.set.defaultPreset ? (lab.cases.find((c) => c.id === lab.set.defaultPreset)?.label ?? lab.set.defaultPreset) : null;
  return { version: lab.set.version, modelVersion: lab.set.modelVersion ?? null, caseLabel };
}

/** The audience's published release and the set behind its snapshot; both null when nothing is published. */
export async function publishedWithSet(deps: ReleaseDeps, program: string, audience: Audience): Promise<{ release: Release | null; pinned: PinnedSnapshot | null }> {
  const release = await currentRelease(deps, program, audience);
  if (!release) return { release: null, pinned: null };
  const record = await readStoredSnapshot(deps, program, release.snapshotId).catch(() => null);
  return { release, pinned: pinnedSnapshot(release.snapshotId, record) };
}

/**
 * The campaign page's one-click publish: a snapshot of the served set on its
 * default case, approved by the signed-in approver and published for the
 * audience. `expectedVersion` is the set version the page showed; a different
 * served version is refused, so the approver publishes what they confirmed.
 */
export async function publishLiveModel(
  deps: ReleaseDeps,
  campaign: Pick<Campaign, "slug" | "kind">,
  audience: Audience,
  approver: Principal,
  staff: string,
  expectedVersion: string,
  now = new Date(),
): Promise<{ release: Release; pointer: ReleasePointer; live: LiveModel }> {
  // Checked before anything is read or calculated; publishSnapshot checks again before any write.
  if (!(deps.isApprover ?? ((p: Principal) => canApprove(p)))(approver)) throw new ReleaseError("Only an approver may publish a release");
  const live = await liveModel(campaign);
  if (!live) throw new ReleaseError("No approved investor-v5 model is served for this campaign");
  if (live.version !== expectedVersion) {
    throw new ReleaseError(`The live model changed to version ${versionText(live)} after the page loaded. Review it and publish again.`);
  }
  const snapshot = await resolveSnapshot(deps, campaign, "served", "", staff);
  if (snapshot.record.setId !== expectedVersion) throw new ReleaseError("The live model changed while publishing. Review it and publish again.");
  const { release, pointer } = await publishSnapshot(deps, campaign.slug, {
    audience,
    snapshot: snapshot.record,
    rendererVersion: RENDERER_VERSION,
    releaseId: newReleaseId(audience, now),
    rationale: `Published the live model, version ${versionText(live)}, on its ${live.caseLabel ?? "default case"}, from the campaign page.`,
    approver,
  });
  return { release, pointer, live };
}
