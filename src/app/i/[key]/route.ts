import { NextResponse } from "next/server";
import { accessForKey, logVisit, sealSession, sessionCookie } from "@/lib/market/investor-access";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ key: string }> };

const PRIVATE = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" };

/**
 * A personal link (investor raise FR-01). A key of an active member of an
 * open raise campaign signs them in on this browser, logs the visit and goes
 * to /investor, so the key leaves the address bar. Any other key goes to the
 * form with a plain message and logs nothing. The key is never logged.
 *
 * The redirect is relative, so it stays on whichever host served the link
 * (production, or a preview environment during UAT).
 */
export async function GET(_request: Request, { params }: Ctx) {
  const { key } = await params;
  let access = null;
  try {
    access = await accessForKey(key);
  } catch (err) {
    console.error("[investor] link check failed:", (err as Error).message);
  }
  const token = access ? sealSession({ slug: access.campaign.slug, contactId: access.member.contactId, key: access.key }) : null;
  if (!access || !token) {
    return new NextResponse(null, { status: 303, headers: { ...PRIVATE, Location: "/investor?link=unknown" } });
  }
  await logVisit(access);
  const res = new NextResponse(null, { status: 303, headers: { ...PRIVATE, Location: "/investor" } });
  res.cookies.set(sessionCookie(token));
  return res;
}
