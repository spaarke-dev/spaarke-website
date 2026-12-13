"use server";

/**
 * Server actions of the staff Pitch deck page (Update Pitch Deck, owner
 * decision 2026-12-13). Each checks the admin role, the investor role and the
 * campaign; publish and roll back also need a ticked confirmation box, and the
 * deck rules check the approver (PLAN_APPROVERS) before any write. Every
 * successful action writes an audit entry with versions and ids only.
 */
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { audit } from "@/lib/market/audit";
import { getCampaign } from "@/lib/market/campaigns";
import { forgetSlideManifest } from "@/lib/market/investor-files";
import { isVisibleTo } from "@/lib/market/visibility";
import { DeckError, KEEP } from "@/lib/reports/deck-map";
import { blobDeckStore, publishDeckVersion, rollbackDeck, saveExhibitMap, whoIs, type DeckDeps } from "@/lib/reports/deck-versions";

const PATH = "/admin/reports/deck";

const text = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

function back(program: string, extra: Record<string, string>, hash = ""): string {
  return `${PATH}?${new URLSearchParams({ program, ...extra }).toString()}${hash}`;
}

/** Signed-in staff with the investor role, a raise campaign they may see, and the store; a 404 otherwise. */
async function context(f: FormData) {
  const access = await requireAdmin(PATH);
  if (access.status !== "ok" || !canSeeInvestor(access.principal)) notFound();
  const program = text(f, "program");
  const campaign = /^[a-z0-9][a-z0-9-]{0,62}$/.test(program) ? await getCampaign(program) : null;
  if (!campaign || campaign.kind !== "raise" || !isVisibleTo(campaign, access.principal.roles)) notFound();
  const store = blobDeckStore();
  return { principal: access.principal, program: campaign.slug, deps: store ? ({ store } satisfies DeckDeps) : null, who: whoIs(access.principal) };
}

function failure(err: unknown): string {
  if (err instanceof DeckError) return err.message;
  console.error("[deck] action failed:", (err as Error).message);
  return "The action failed. Nothing changed for investors; try again.";
}

async function record(input: Parameters<typeof audit>[0]): Promise<string> {
  try {
    await audit(input);
    return "";
  } catch (err) {
    console.error("[deck] audit entry not written:", (err as Error).message);
    return " The audit entry could not be written; record this action by hand.";
  }
}

const CONFIRM = "Tick the confirmation box first.";

export async function saveDeckMapAction(f: FormData): Promise<void> {
  const c = await context(f);
  let target: string;
  try {
    if (!c.deps) throw new DeckError("Storage is not configured", 503);
    const raw: Record<string, string> = {};
    for (const [k, v] of f.entries()) {
      const m = /^slide-([0-9]{1,2})$/.exec(k);
      if (m && typeof v === "string") raw[m[1]] = v || KEEP;
    }
    const map = await saveExhibitMap(c.deps, c.program, raw);
    const note = await record({ who: c.who, action: "deck.map", entity: "deck-map", entityId: c.program, after: { deckVersion: map.deckVersion, ...map.map } });
    const n = Object.keys(map.map).length;
    target = back(c.program, { notice: `Slide map saved: ${n === 1 ? "one slide is" : `${n} slides are`} mapped to exhibits.${note}` }, "#map");
  } catch (err) {
    target = back(c.program, { error: failure(err) }, "#map");
  }
  revalidatePath(PATH);
  redirect(target);
}

export async function publishDeckAction(f: FormData): Promise<void> {
  const c = await context(f);
  const version = text(f, "version");
  let target: string;
  try {
    if (!c.deps) throw new DeckError("Storage is not configured", 503);
    if (text(f, "confirm") !== "yes") throw new DeckError(CONFIRM);
    const { pointer, from } = await publishDeckVersion(c.deps, c.program, version, c.principal);
    forgetSlideManifest(c.program);
    const note = await record({ who: c.who, action: "deck.publish", entity: "deck-pointer", entityId: c.program, before: { version: from }, after: { version: pointer.version } });
    target = back(c.program, { notice: `Version ${pointer.version} is now the published deck. Investors see it within a few minutes.${note}` });
  } catch (err) {
    target = back(c.program, { error: failure(err) }, `#version-${version}`);
  }
  revalidatePath(PATH);
  redirect(target);
}

export async function rollbackDeckAction(f: FormData): Promise<void> {
  const c = await context(f);
  let target: string;
  try {
    if (!c.deps) throw new DeckError("Storage is not configured", 503);
    if (text(f, "confirm") !== "yes") throw new DeckError(CONFIRM);
    const { pointer, from } = await rollbackDeck(c.deps, c.program, c.principal);
    forgetSlideManifest(c.program);
    const note = await record({ who: c.who, action: "deck.rollback", entity: "deck-pointer", entityId: c.program, before: { version: from }, after: { version: pointer.version } });
    target = back(c.program, { notice: `Rolled back: investors are served version ${pointer.version} again.${note}` });
  } catch (err) {
    target = back(c.program, { error: failure(err) });
  }
  revalidatePath(PATH);
  redirect(target);
}
