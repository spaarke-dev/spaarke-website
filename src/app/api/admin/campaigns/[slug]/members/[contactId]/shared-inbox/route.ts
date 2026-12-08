import { NextResponse } from "next/server";
import { changed, fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { audit } from "@/lib/market/audit";
import { setSharedInbox } from "@/lib/market/campaigns";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; contactId: string }> };

/**
 * Mark a raise member as a shared inbox or not (investor raise FR-27). Body:
 * `{ shared: boolean }`. Marking one ends any session its link had opened.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { slug, contactId } = await params;
  const ctx = await raiseRequest(request, slug, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const body = ctx.body as { shared?: unknown } | null;
  if (typeof body?.shared !== "boolean") return fail(400, "Send { shared: true or false }");
  try {
    const r = await setSharedInbox(ctx.campaign.slug, contactId, body.shared ? "yes" : "no");
    if (!r) return fail(404, "No such member");
    await audit({
      who: who(ctx.principal),
      action: "member.shared_inbox",
      entity: "member",
      entityId: `${ctx.campaign.slug}/${contactId}`,
      before: { sharedInbox: r.before.sharedInbox ?? null },
      after: { sharedInbox: r.after.sharedInbox ?? null },
    });
    changed();
    return json({ ok: true });
  } catch (err) {
    console.error("[admin] shared inbox mark failed:", (err as Error).message);
    return fail(500, "That was not saved");
  }
}
