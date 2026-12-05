import { NextResponse } from "next/server";
import { campaignRequest, changed, fail, json, who } from "@/lib/market/admin-api";
import { StageError, editStage, parseStagePatch } from "@/lib/market/stages";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

/** Edit a stage's name or text, or switch it on or off with `{ enabled }` (investor raise FR-13). */
export async function PATCH(request: Request, { params }: Ctx) {
  const { slug, id } = await params;
  const ctx = await campaignRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const stage = await editStage(ctx.campaign.slug, id, parseStagePatch(ctx.body), who(ctx.principal));
    if (!stage) return fail(404, "No such stage");
    changed();
    return json({ ok: true, stage });
  } catch (err) {
    if (err instanceof StageError) return fail(err.status, err.message);
    console.error("[admin] stage edit failed:", (err as Error).message);
    return fail(500, "The stage was not saved");
  }
}
