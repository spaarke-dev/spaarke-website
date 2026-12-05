import { NextResponse } from "next/server";
import { campaignRequest, changed, fail, json, who } from "@/lib/market/admin-api";
import { StageError, reorderStages } from "@/lib/market/stages";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/** Put the campaign's stages in a new order. Body: `{ ids: [every stage ID, in order] }`. */
export async function POST(request: Request, { params }: Ctx) {
  const ctx = await campaignRequest(request, (await params).slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const body = ctx.body as { ids?: unknown } | null;
    const stages = await reorderStages(ctx.campaign.slug, body?.ids, who(ctx.principal));
    changed();
    return json({ ok: true, stages });
  } catch (err) {
    if (err instanceof StageError) return fail(err.status, err.message);
    console.error("[admin] stage order failed:", (err as Error).message);
    return fail(500, "The order was not saved");
  }
}
