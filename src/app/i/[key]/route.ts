import { NextResponse } from "next/server";
import { accessForKey, claimCookie, isSharedAccess, sealClaim, sealSession, sessionCookie } from "@/lib/market/investor-access";
import { logLinkOpen } from "@/lib/market/investor-tracking";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ key: string }> };

const PRIVATE = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" };

/**
 * A personal link (investor raise FR-01). A key of an active member of an
 * open raise campaign signs them in on this browser, logs that the link was
 * opened and goes to /investor, so the key leaves the address bar. Any other key goes to the
 * form with a plain message and logs nothing. The key is never logged.
 *
 * The redirect is relative, so it stays on whichever host served the link
 * (production, or a preview environment during UAT).
 *
 * The open is not a visit: mail gateways open links before the person does.
 * The page logs the visit from the browser (investor-tracking.ts).
 *
 * A shared inbox's link (FR-27) signs no one in: it sets a two-hour claim,
 * and /investor asks for the person's own work email.
 */
export async function GET(request: Request, { params }: Ctx) {
  const { key } = await params;
  let access = null;
  try {
    access = await accessForKey(key);
  } catch (err) {
    console.error("[investor] link check failed:", (err as Error).message);
  }
  const shared = access ? isSharedAccess(access) : false;
  const ref = access ? { slug: access.campaign.slug, contactId: access.member.contactId, key: access.key } : null;
  const token = ref ? (shared ? sealClaim(ref) : sealSession(ref)) : null;
  if (!access || !token) {
    return new NextResponse(null, { status: 303, headers: { ...PRIVATE, Location: "/investor?link=unknown" } });
  }
  await logLinkOpen(access, request.headers.get("user-agent"));
  const res = new NextResponse(null, { status: 303, headers: { ...PRIVATE, Location: "/investor" } });
  res.cookies.set(shared ? claimCookie(token) : sessionCookie(token));
  return res;
}
