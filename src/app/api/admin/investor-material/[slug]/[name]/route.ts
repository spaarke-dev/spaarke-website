import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { isMaterialName, MaterialError, parseMaterialText, saveMaterial } from "@/lib/market/investor-material";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; name: string }> };

/**
 * Save one investor text (investor raise FR-22) as a draft, or with
 * `approve: true` save and approve it (Engagement Method FR-10). Body:
 * `{ text, approve? }`. Investor role only.
 */
export async function PUT(request: Request, { params }: Ctx) {
  const { slug, name } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  if (!isMaterialName(name)) return fail(404, "No such text");
  try {
    const approve = (ctx.body as { approve?: unknown } | null)?.approve === true;
    const saved = await saveMaterial(ctx.campaign.slug, name, parseMaterialText(name, ctx.body), who(ctx.principal), new Date(), { approve });
    changed();
    return json({ ok: true, updatedAt: saved.updatedAt, hasPrevious: saved.previous !== undefined, status: saved.status });
  } catch (err) {
    if (err instanceof MaterialError) return fail(err.status, err.message);
    console.error("[admin] material save failed:", (err as Error).message);
    return fail(500, "The text was not saved");
  }
}
