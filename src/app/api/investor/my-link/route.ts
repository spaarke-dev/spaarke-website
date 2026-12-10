import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest, siteBase } from "@/lib/market/investor-api";
import { emailMyLink } from "@/lib/market/investor-signin";

export const dynamic = "force-dynamic";

/** "Email me my link" on the investor's page (investor raise FR-29), to open it on another device. */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "my-link", perMinute: 3, action: "read", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const outcome = await emailMyLink(ctx.access, siteBase(request));
    if (outcome === "unavailable") return investorFail(503, "That did not go through. Please try again shortly.");
    return investorJson({ ok: true });
  } catch (err) {
    console.error("[investor] my-link failed:", (err as Error).message);
    return investorFail(500, "That did not go through. Please try again shortly.");
  }
}
