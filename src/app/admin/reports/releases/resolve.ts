/**
 * SERVER-ONLY. Shared by the release page and its server actions (BP-03 task
 * 062): which program, which snapshot, and the staged proposal. Reads only;
 * nothing here writes to storage.
 */
import type { Campaign } from "@/lib/market/campaigns";
import { RENDERER_VERSION } from "@/components/reports/ExhibitView";
import { readStoredSnapshot, stageProposal, type Proposal, type SnapshotRef } from "@/lib/reports/release-admin";
import { currentRelease, ReleaseError, type Release, type ReleaseDeps } from "@/lib/reports/releases";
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
