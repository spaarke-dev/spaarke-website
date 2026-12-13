import { NextResponse } from "next/server";
import { ownDraft } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { getWork, requestedEngine, saveWork } from "@/lib/scenario/store";
import { ownerOf, scenarioFail } from "@/lib/scenario/route-context";

export const dynamic = "force-dynamic";

/**
 * The participant's own working scenario (Engagement Method FR-12): private
 * to them, the same on every device. `GET ?engine=investor` returns it, or
 * `{ work: null }` before the first save.
 */
export async function GET(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "scn-work", perMinute: 60, action: "read", resource: (a) => ownDraft(a) });
  if (ctx instanceof NextResponse) return ctx;
  const engine = await requestedEngine(ctx.access.campaign, new URL(request.url).searchParams.get("engine"));
  if (!engine) return investorFail(404, "Not found");
  try {
    return investorJson({ work: await getWork(ownerOf(ctx), engine) });
  } catch (err) {
    return scenarioFail(err, "working copy read");
  }
}

/**
 * Save it. Body: `{ engine, inputs, etag, selection? }`, with `etag` null on
 * the first save. `selection` (investor-v5, optional) is the scenario bar's
 * firm profile, business scenario and investment case, saved with the inputs
 * (BP-03 T7). A copy changed on another device since is a 409.
 */
export async function PUT(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "scn-work", perMinute: 60, action: "write", resource: (a) => ownDraft(a) });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { engine?: unknown; inputs?: unknown; etag?: unknown; selection?: unknown };
  const engine = await requestedEngine(ctx.access.campaign, body.engine);
  if (!engine) return investorFail(404, "Not found");
  if (body.etag !== null && body.etag !== undefined && typeof body.etag !== "string") return investorFail(400, "Invalid etag");
  try {
    const saved = await saveWork(ownerOf(ctx), engine, body.inputs, typeof body.etag === "string" && body.etag ? body.etag : null, new Date(), body.selection);
    return investorJson({ ok: true, etag: saved.etag, updatedAt: saved.updatedAt });
  } catch (err) {
    return scenarioFail(err, "working copy save");
  }
}
