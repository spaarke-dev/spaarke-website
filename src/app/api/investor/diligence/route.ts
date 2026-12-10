import { NextResponse } from "next/server";
import { ownDiligence } from "@/lib/engagement/authorize";
import { investorFail, investorRequest } from "@/lib/market/investor-api";
import { signedDiligenceUrl } from "@/lib/market/investor-files";

export const dynamic = "force-dynamic";

/**
 * One diligence file (Engagement Method FR-25): `?f=<file name>` redirects to
 * a ten-minute read link. `investorRequest` asks `authorize` for the
 * diligence class of the participant's own engagement on every request, so
 * before Spaarke opens diligence, and after it closes, this is a 404 like a
 * file that does not exist, also for a link typed or kept from before.
 */
export async function GET(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "diligence", perMinute: 30, action: "read", resource: (a) => ownDiligence(a) });
  if (ctx instanceof NextResponse) return ctx;
  const f = new URL(request.url).searchParams.get("f");
  const url = f ? await signedDiligenceUrl(ctx.access.campaign.slug, f) : null;
  if (!url) return investorFail(404, "NOT_FOUND");
  const res = NextResponse.redirect(url, 303);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
