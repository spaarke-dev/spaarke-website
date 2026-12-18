"use server";

/**
 * Server actions of the staff release page (BP-03 task 062, decision M17).
 * Each one checks the admin role, the investor role and a ticked confirmation
 * box; the release rules then check the approver (PLAN_APPROVERS) before any
 * write. Every successful action writes an audit entry with ids only.
 */
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { audit } from "@/lib/market/audit";
import { getCampaign } from "@/lib/market/campaigns";
import { isVisibleTo } from "@/lib/market/visibility";
import { cleanNote } from "@/lib/plan/approval";
import { approveProposal, AUDIENCE_LABELS, RELEASE_ONE_AUDIENCES } from "@/lib/reports/release-admin";
import { SEES_LABELS } from "@/lib/reports/release-status";
import { blobReleaseStore, publishRelease, ReleaseError, rollback, type ReleaseDeps } from "@/lib/reports/releases";
import type { Audience } from "@/lib/reports/types";
import { publishLiveModel, stage } from "./resolve";

const PATH = "/admin/reports/releases";

const text = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

function back(program: string, audience: string, extra: Record<string, string>): string {
  const q = new URLSearchParams({ program, ...extra });
  return `${PATH}?${q.toString()}#audience-${audience}`;
}

/** Signed-in staff who may see investor records, the program they named, and the store; a 404 otherwise. */
async function context(f: FormData) {
  const access = await requireAdmin(PATH);
  if (access.status !== "ok" || !canSeeInvestor(access.principal)) notFound();
  const program = text(f, "program");
  const audience = text(f, "audience") as Audience;
  const campaign = /^[a-z0-9][a-z0-9-]{0,62}$/.test(program) ? await getCampaign(program) : null;
  if (!campaign || campaign.kind !== "raise" || !isVisibleTo(campaign, access.principal.roles)) notFound();
  if (!RELEASE_ONE_AUDIENCES.includes(audience)) notFound();
  const store = blobReleaseStore();
  const who = access.principal.userDetails || `${access.principal.identityProvider}:${access.principal.userId}`;
  return { principal: access.principal, campaign, program, audience, deps: store ? ({ store } satisfies ReleaseDeps) : null, who };
}

function failure(err: unknown): string {
  if (err instanceof ReleaseError || err instanceof RangeError) return err.message;
  console.error("[releases] action failed:", (err as Error).message);
  return "The action failed. Nothing was published; try again.";
}

const CONFIRM = "Tick the confirmation box first.";

/** Writes the audit entry; a failure is reported on the page, never hidden, and never undoes the action. */
async function record(input: Parameters<typeof audit>[0]): Promise<string> {
  try {
    await audit(input);
    return "";
  } catch (err) {
    console.error("[releases] audit entry not written:", (err as Error).message);
    return " The audit entry could not be written; record this action by hand.";
  }
}

export async function approveReleaseAction(f: FormData): Promise<void> {
  const c = await context(f);
  const source = text(f, "source");
  const ref = text(f, "ref");
  const staged = { audience: c.audience, source, ...(ref ? { ref } : {}) };
  let target: string;
  try {
    if (!c.deps) throw new ReleaseError("Storage is not configured");
    if (text(f, "confirm") !== "yes") throw new ReleaseError(CONFIRM);
    const rationale = cleanNote(f.get("rationale"), "a rationale", true);
    const releaseId = text(f, "releaseId");
    const { proposal, snapshot } = await stage(c.deps, c.campaign, c.audience, source, ref, c.who);
    if (proposal.snapshot.outputHash !== text(f, "outputHash") || (proposal.supersedes ?? "") !== text(f, "supersedes")) {
      throw new ReleaseError("The snapshot or the current release changed after you staged this proposal. Review the new proposal and approve again.");
    }
    const r = await approveProposal(c.deps, c.program, proposal, snapshot.record, releaseId, rationale, c.principal);
    const note = await record({
      who: c.who,
      action: "release.approve",
      entity: "release",
      entityId: `${c.program}/${c.audience}/${r.releaseId}`,
      after: { snapshotId: r.snapshotId, outputHash: r.outputHash, exhibits: r.exhibits.length, supersedes: r.supersedes ?? null, changedParameters: r.changedParameters.length },
    });
    target = back(c.program, c.audience, { release: r.releaseId, releaseAudience: c.audience, notice: `Release ${r.releaseId} is approved and stored. It is not published yet.${note}` });
  } catch (err) {
    target = back(c.program, c.audience, { ...staged, error: failure(err) });
  }
  revalidatePath(PATH);
  redirect(target);
}

export async function publishReleaseAction(f: FormData): Promise<void> {
  const c = await context(f);
  const releaseId = text(f, "releaseId");
  let target: string;
  try {
    if (!c.deps) throw new ReleaseError("Storage is not configured");
    if (text(f, "confirm") !== "yes") throw new ReleaseError(CONFIRM);
    const p = await publishRelease(c.deps, c.program, c.audience, releaseId, c.principal);
    const last = p.history[p.history.length - 1];
    const note = await record({ who: c.who, action: "release.publish", entity: "release-pointer", entityId: `${c.program}/${c.audience}`, before: { releaseId: last?.from ?? null }, after: { releaseId: p.releaseId } });
    target = back(c.program, c.audience, { notice: `Release ${releaseId} is now published for ${c.audience}.${note}` });
  } catch (err) {
    target = back(c.program, c.audience, { release: releaseId, releaseAudience: c.audience, error: failure(err) });
  }
  revalidatePath(PATH);
  redirect(target);
}

export async function rollbackReleaseAction(f: FormData): Promise<void> {
  const c = await context(f);
  let target: string;
  try {
    if (!c.deps) throw new ReleaseError("Storage is not configured");
    if (text(f, "confirm") !== "yes") throw new ReleaseError(CONFIRM);
    const p = await rollback(c.deps, c.program, c.audience, c.principal);
    const last = p.history[p.history.length - 1];
    const note = await record({ who: c.who, action: "release.rollback", entity: "release-pointer", entityId: `${c.program}/${c.audience}`, before: { releaseId: last?.from ?? null }, after: { releaseId: p.releaseId } });
    target = back(c.program, c.audience, { notice: `Rolled back: ${c.audience} is served release ${p.releaseId} again.${note}` });
  } catch (err) {
    target = back(c.program, c.audience, { error: failure(err) });
  }
  revalidatePath(PATH);
  redirect(target);
}

/**
 * The campaign page's one-click publish (Ralph, 2026-12-17): stage the served
 * set on its default case, approve it as the signed-in approver and publish it
 * for one audience. Audited as an approve and a publish, like the two steps on
 * this page. Returns to the campaign page.
 */
export async function publishLiveModelAction(f: FormData): Promise<void> {
  const c = await context(f);
  const campaignPath = `/admin/campaigns/${c.program}`;
  const to = (k: "releaseNotice" | "releaseError", msg: string) => `${campaignPath}?${new URLSearchParams({ [k]: msg }).toString()}#releases`;
  let target: string;
  try {
    if (!c.deps) throw new ReleaseError("Storage is not configured");
    if (text(f, "confirm") !== "yes") throw new ReleaseError(CONFIRM);
    const { release, pointer, live } = await publishLiveModel(c.deps, c.campaign, c.audience, c.principal, c.who, text(f, "setVersion"));
    const approved = await record({
      who: c.who,
      action: "release.approve",
      entity: "release",
      entityId: `${c.program}/${c.audience}/${release.releaseId}`,
      after: { snapshotId: release.snapshotId, outputHash: release.outputHash, exhibits: release.exhibits.length, supersedes: release.supersedes ?? null, changedParameters: release.changedParameters.length, setVersion: live.version, via: "campaign-page" },
    });
    const last = pointer.history[pointer.history.length - 1];
    const published = await record({ who: c.who, action: "release.publish", entity: "release-pointer", entityId: `${c.program}/${c.audience}`, before: { releaseId: last?.from ?? null }, after: { releaseId: pointer.releaseId, via: "campaign-page" } });
    target = to("releaseNotice", `${SEES_LABELS[c.audience] ?? AUDIENCE_LABELS[c.audience]} now see release ${release.releaseId}, the live model.${approved || published}`);
  } catch (err) {
    target = to("releaseError", failure(err));
  }
  revalidatePath(PATH);
  revalidatePath(campaignPath);
  redirect(target);
}
