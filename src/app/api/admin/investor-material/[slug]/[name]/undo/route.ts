import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { isMaterialName, MaterialError, undoMaterial } from "@/lib/market/investor-material";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; name: string }> };

/** Put the previous version of one investor text back (investor raise FR-22). Investor role only. */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, name } = await params;
  const ctx = await raiseRequest(request, slug, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  if (!isMaterialName(name)) return fail(404, "No such text");
  try {
    const restored = await undoMaterial(ctx.campaign.slug, name, who(ctx.principal));
    changed();
    return json({ ok: true, text: restored.text, status: restored.status });
  } catch (err) {
    if (err instanceof MaterialError) return fail(err.status, err.message);
    console.error("[admin] material undo failed:", (err as Error).message);
    return fail(500, "The earlier version was not restored");
  }
}
