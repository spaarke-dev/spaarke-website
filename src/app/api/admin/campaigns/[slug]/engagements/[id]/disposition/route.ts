import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { EngagementError, parseDisposition, recordDisposition } from "@/lib/engagement/records";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

/**
 * Record Ralph's disposition for one engagement (Engagement Method FR-26):
 * `{ state, rationale, nextAction? }`. Deferred and not aligned switch the
 * workspace to its informational view; access stays. Audited and logged on
 * every participant's timeline.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, id } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const e = await recordDisposition(ctx.campaign.slug, id, parseDisposition(ctx.body), who(ctx.principal));
    changed();
    return json({ ok: true, disposition: e.disposition });
  } catch (err) {
    if (err instanceof EngagementError) return fail(err.status, err.message);
    console.error("[admin] disposition failed:", (err as Error).message);
    return fail(500, "The disposition was not recorded");
  }
}
