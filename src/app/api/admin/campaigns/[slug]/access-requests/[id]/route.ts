import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { decideAccessRequest } from "@/lib/market/access-requests";
import { siteBase } from "@/lib/market/investor-api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

/**
 * Approve or decline an access request from a shared inbox's link (investor
 * raise FR-27). Body: `{ approve: boolean }`. Approving emails the person
 * their own link; declining sends nothing.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, id } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const body = ctx.body as { approve?: unknown } | null;
  if (typeof body?.approve !== "boolean") return fail(400, "Send { approve: true or false }");
  try {
    const r = await decideAccessRequest(ctx.campaign.slug, id, body.approve, who(ctx.principal), siteBase(request));
    if (!r) return fail(404, "No such request");
    if (body.approve && r.outcome !== "sent") return fail(502, "The email with their link was not sent. Try again.");
    changed();
    return json({ ok: true, status: r.request.status });
  } catch (err) {
    console.error("[admin] access request decision failed:", (err as Error).message);
    return fail(500, "That was not saved");
  }
}
