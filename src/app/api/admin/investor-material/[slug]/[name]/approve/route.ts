import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { approveMaterial, isMaterialName, MaterialError } from "@/lib/market/investor-material";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; name: string }> };

/** Approve the saved draft of one investor text (Engagement Method FR-10). Investor role only. */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, name } = await params;
  const ctx = await raiseRequest(request, slug, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  if (!isMaterialName(name)) return fail(404, "No such text");
  try {
    const approved = await approveMaterial(ctx.campaign.slug, name, who(ctx.principal));
    changed();
    return json({ ok: true, status: approved.status, approvedAt: approved.approvedAt });
  } catch (err) {
    if (err instanceof MaterialError) return fail(err.status, err.message);
    console.error("[admin] material approve failed:", (err as Error).message);
    return fail(500, "The text was not approved");
  }
}
