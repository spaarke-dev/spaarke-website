import { NextResponse } from "next/server";
import { campaignRequest, changed, fail, json, who } from "@/lib/market/admin-api";
import { getMember } from "@/lib/market/campaigns";
import { getStage, markStage, StageError } from "@/lib/market/stages";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; contactId: string }> };

/** Mark a stage done for a member, or undo a mark. Body: `{ stageId, done: boolean }` (investor raise FR-13). */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, contactId } = await params;
  const ctx = await campaignRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const body = ctx.body as { stageId?: unknown; done?: unknown } | null;
    if (typeof body?.stageId !== "string" || typeof body.done !== "boolean") {
      return fail(400, "Send { stageId, done: true or false }");
    }
    const member = await getMember(ctx.campaign.slug, contactId);
    if (!member) return fail(404, "No such member");
    const stage = await getStage(ctx.campaign.slug, body.stageId);
    if (!stage) return fail(404, "No such stage");
    const wrote = await markStage(ctx.campaign, member, stage, body.done, who(ctx.principal));
    changed();
    return json({ ok: true, changed: wrote });
  } catch (err) {
    if (err instanceof StageError) return fail(err.status, err.message);
    console.error("[admin] stage mark failed:", (err as Error).message);
    return fail(500, "The mark was not saved");
  }
}
