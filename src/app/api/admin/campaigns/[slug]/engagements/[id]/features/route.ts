import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { parseFeaturePatch } from "@/lib/engagement/features";
import { EngagementError, setEngagementFeatures } from "@/lib/engagement/records";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

/**
 * Show or hide workspace features for one engagement (Ralph, 2026-12-15):
 * `{ lab?, builder?, fit? }`, each "show", "hide" or null to follow the
 * campaign. Audited.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, id } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const parsed = parseFeaturePatch(ctx.body, true);
  if (!parsed.ok) return fail(400, parsed.error);
  try {
    const e = await setEngagementFeatures(ctx.campaign.slug, id, parsed.patch, who(ctx.principal));
    changed();
    return json({ ok: true, features: e.features ?? null });
  } catch (err) {
    if (err instanceof EngagementError) return fail(err.status, err.message);
    console.error("[admin] engagement features change failed:", (err as Error).message);
    return fail(500, "The setting was not saved");
  }
}
