import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { closeDiligence, EngagementError, openDiligence, parseDiligenceReason } from "@/lib/engagement/records";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

/**
 * Open or close diligence for one engagement (Engagement Method FR-25):
 * `{ action: "open", reason }` or `{ action: "close" }`. Spaarke's decision
 * only; each change is audited and logged on every participant's timeline.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, id } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as Record<string, unknown>;
  try {
    if (body.action === "open") {
      const e = await openDiligence(ctx.campaign.slug, id, parseDiligenceReason(body), who(ctx.principal));
      changed();
      return json({ ok: true, diligence: e.diligence });
    }
    if (body.action === "close") {
      const e = await closeDiligence(ctx.campaign.slug, id, who(ctx.principal));
      changed();
      return json({ ok: true, diligence: e.diligence });
    }
    return fail(400, "action must be open or close");
  } catch (err) {
    if (err instanceof EngagementError) return fail(err.status, err.message);
    console.error("[admin] diligence change failed:", (err as Error).message);
    return fail(500, "Diligence was not changed");
  }
}
