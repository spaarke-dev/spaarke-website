import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { requestedEngine, shareScenario } from "@/lib/scenario/store";
import { ownerOf, scenarioFail } from "@/lib/scenario/route-context";

export const dynamic = "force-dynamic";

/**
 * Share a scenario with colleagues in the engagement (Engagement Method
 * FR-12). Body: `{ engine, inputs, name? }`, the name when it is shared from a named scenario (FR-41). The outputs are calculated on the
 * server; a shared scenario never changes afterwards.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "scn-share", perMinute: 10, action: "share", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { engine?: unknown; inputs?: unknown; name?: unknown };
  const engine = await requestedEngine(ctx.access.campaign, body.engine);
  if (!engine) return investorFail(404, "Not found");
  try {
    const s = await shareScenario(ownerOf(ctx), engine, body.inputs, new Date(), body.name);
    return investorJson({ ok: true, scenario: { id: s.id, engineVersion: s.engineVersion, createdAt: s.createdAt, author: s.author } });
  } catch (err) {
    return scenarioFail(err, "share");
  }
}
