import { NextResponse } from "next/server";
import { fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { FitRulesError, putFitRules } from "@/lib/engagement/fit-score";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/**
 * Save a raise campaign's fit score rules (Engagement Method FR-24). Investor
 * role only; the rules are checked before anything is stored, and the change
 * is audited by which parts changed. A score never changes anyone's access.
 */
export async function PUT(request: Request, { params }: Ctx) {
  const ctx = await raiseRequest(request, (await params).slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const rules = await putFitRules(ctx.campaign.slug, (ctx.body as { rules?: unknown } | undefined)?.rules, who(ctx.principal));
    return json({ ok: true, rules });
  } catch (err) {
    if (err instanceof FitRulesError) return fail(400, err.message);
    console.error("[admin] fit rules save failed:", (err as Error).message);
    return fail(500, "The rules were not saved");
  }
}
