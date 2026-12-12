import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { listShared, requestedEngine } from "@/lib/scenario/store";
import { scenarioFail } from "@/lib/scenario/route-context";

export const dynamic = "force-dynamic";

/**
 * The scenarios colleagues in this engagement have shared, newest first
 * (Engagement Method FR-12). `?engine=investor`. One saved under an older
 * engine comes with `openInputs`, its inputs over today's assumptions.
 */
export async function GET(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "scn-shared", perMinute: 30, action: "read", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const engine = await requestedEngine(ctx.access.campaign, new URL(request.url).searchParams.get("engine"));
  if (!engine) return investorFail(404, "Not found");
  try {
    const list = await listShared({ programSlug: ctx.access.campaign.slug, engagementId: ctx.actor.engagement.id }, engine);
    return investorJson({ scenarios: list });
  } catch (err) {
    return scenarioFail(err, "shared list");
  }
}
