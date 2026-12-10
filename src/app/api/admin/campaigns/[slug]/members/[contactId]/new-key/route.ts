import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { siteBase } from "@/lib/market/investor-api";
import { resetMemberKey } from "@/lib/engagement/sharing";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; contactId: string }> };

/**
 * Give a raise member a new personal key (Engagement Method FR-08). The old
 * link, its sessions, transfer codes and connector address stop; the new
 * link goes to the member by email. The key is never returned or logged.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, contactId } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const r = await resetMemberKey(ctx.campaign, contactId, who(ctx.principal), siteBase(request));
    if (!r.ok) {
      if (r.reason === "no-member") return fail(404, "No such member");
      if (r.reason === "no-link") return fail(409, "This member has no personal link yet");
      return fail(503, "Storage is not available");
    }
    changed();
    return json({ ok: true, emailed: r.emailed });
  } catch (err) {
    console.error("[admin] key reset failed:", (err as Error).message);
    return fail(500, "The new key was not made");
  }
}
