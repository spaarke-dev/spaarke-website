import { NextResponse } from "next/server";
import { fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { getCampaign, isCampaignSlug } from "@/lib/market/campaigns";
import { copyInvestorSetup, SetupCopyError } from "@/lib/market/investor-setup-copy";
import { canApprove } from "@/lib/plan/approval";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ slug: string }> };

/**
 * POST /api/admin/campaigns/<slug>/investor-setup   { from: "<raise campaign slug>" }
 *
 * Copy the investor setup (assumption sets, deck, photo, slides and investor
 * texts) of another raise campaign into this one (Ralph, 2026-12-17). Staff
 * with the investor role see the action; only a plan approver may run it, as
 * for model publish. Releases, snapshots, members and scenarios never move.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  if (!canApprove(ctx.principal)) return fail(403, "Only a plan approver can copy the investor setup");

  const from = (ctx.body as { from?: unknown } | null)?.from;
  if (!isCampaignSlug(from)) return fail(400, "Choose the campaign to copy from");
  if (from === ctx.campaign.slug) return fail(400, "Choose a different campaign to copy from");
  const source = await getCampaign(from);
  if (!source || source.kind !== "raise") return fail(404, "No such raise campaign to copy from");

  try {
    const result = await copyInvestorSetup(source.slug, ctx.campaign.slug, who(ctx.principal));
    return json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof SetupCopyError) return fail(err.status, err.message);
    console.error("[setup] copy failed:", (err as Error).message);
    return fail(500, "The investor setup was not copied. Parts of it may have been copied; run it again.");
  }
}
