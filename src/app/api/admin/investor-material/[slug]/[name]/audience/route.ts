import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { isMaterialName, MATERIAL_CLASSES, MaterialError, setMaterialAudience, type MaterialClass } from "@/lib/market/investor-material";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; name: string }> };

/** Set who one investor text is for (Engagement Method FR-10). Body: `{ audience }`. Investor role only. */
export async function PUT(request: Request, { params }: Ctx) {
  const { slug, name } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  if (!isMaterialName(name)) return fail(404, "No such text");
  const audience = (ctx.body as { audience?: unknown } | null)?.audience;
  if (typeof audience !== "string" || !(MATERIAL_CLASSES as readonly string[]).includes(audience)) return fail(400, "Unknown audience");
  try {
    const saved = await setMaterialAudience(ctx.campaign.slug, name, audience as MaterialClass, who(ctx.principal));
    changed();
    return json({ ok: true, audience: saved.audience.class });
  } catch (err) {
    if (err instanceof MaterialError) return fail(err.status, err.message);
    console.error("[admin] material audience failed:", (err as Error).message);
    return fail(500, "The audience was not saved");
  }
}
