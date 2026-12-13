import { NextResponse } from "next/server";
import { fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { audit } from "@/lib/market/audit";
import { currentSet } from "@/lib/scenario/assumption-sets";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { DeckError } from "@/lib/reports/deck-map";
import { stageDeckFromScenario, type DeckSet } from "@/lib/reports/deck-render";
import { blobDeckStore } from "@/lib/reports/deck-versions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Update Pitch Deck (owner decision 2026-12-13). Staff only: an admin with
 * the investor role, on a raise campaign they may see; anyone else gets a 404.
 *
 *   POST /api/admin/reports/deck?campaign=<slug>
 *   { inputs, selection }   the staff lab preview's inputs and scenario-bar selections
 *
 * The inputs are checked over the campaign's investor-v5 set and recalculated
 * here; the run is stored as a snapshot, the mapped finance slides are
 * rendered from it, and a new deck version is staged. Investors keep the
 * published deck: nothing here moves `current.json`. An approver publishes
 * the staged version on /admin/reports/deck.
 */
export async function POST(request: Request) {
  const slug = new URL(request.url).searchParams.get("campaign") ?? "";
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug)) return fail(404, "No such campaign");
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const store = blobDeckStore();
  if (!store) return fail(503, "Storage is not configured");
  const set = await currentSet<InvestorV5Inputs>(ctx.campaign.slug, "investor-v5");
  if (!set) return fail(409, "No investor-v5 set is uploaded for this campaign");
  const body = (ctx.body ?? {}) as { inputs?: unknown; selection?: unknown };
  const staff = who(ctx.principal);
  try {
    const { record } = await stageDeckFromScenario(
      { store },
      {
        slug: ctx.campaign.slug,
        set: set as unknown as DeckSet,
        rawInputs: body.inputs,
        rawSelection: body.selection,
        staff,
        actor: { kind: "staff", principal: ctx.principal },
      },
    );
    let note = "";
    try {
      await audit({
        who: staff,
        action: "deck.stage",
        entity: "deck-version",
        entityId: `${ctx.campaign.slug}/${record.version}`,
        after: { baseVersion: record.baseVersion, snapshotId: record.snapshotId, slides: record.exhibits.map((e) => e.slide).join(",") },
      });
    } catch (err) {
      console.error("[deck] audit entry not written:", (err as Error).message);
      note = " The audit entry could not be written; record this staging by hand.";
    }
    return json({
      ok: true,
      version: record.version,
      baseVersion: record.baseVersion,
      snapshotId: record.snapshotId,
      scenarioLabel: record.scenarioLabel,
      slides: record.exhibits.map((e) => e.slide),
      review: `/admin/reports/deck?program=${encodeURIComponent(ctx.campaign.slug)}#version-${record.version}`,
      note,
    });
  } catch (err) {
    if (err instanceof DeckError) return fail(err.status, err.message);
    console.error("[deck] staging failed:", (err as Error).message);
    return fail(500, "The deck was not updated. Nothing was published; try again.");
  }
}
