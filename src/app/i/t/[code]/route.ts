import { NextResponse } from "next/server";
import { accessForMember, isSharedAccess, sealSession, sessionCookie } from "@/lib/market/investor-access";
import { redeemTransferCode } from "@/lib/engagement/transfer";
import { sha256 } from "@/lib/market/keys";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

const PRIVATE = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" };

/**
 * A transfer code from the "Open this page on your phone" QR code
 * (Engagement Method FR-06). A code that is valid, unused and under ten
 * minutes old signs the member in on this device, once, and goes to
 * /investor. Anything else goes to the sign-in page, as an unknown personal
 * link does. Codes are never logged.
 */
export async function GET(_request: Request, { params }: Ctx) {
  const { code } = await params;
  let token: string | null = null;
  try {
    const ref = await redeemTransferCode(code);
    const access = ref ? await accessForMember(ref.slug, ref.contactId) : null;
    // A code made under a key that has since been reset does nothing (FR-08).
    if (access && ref && sha256(access.key) === ref.keyHash && !isSharedAccess(access)) {
      // The page logs the visit from the browser (investor-tracking.ts).
      token = sealSession({ slug: access.campaign.slug, contactId: access.member.contactId, key: access.key });
    }
  } catch (err) {
    console.error("[investor] transfer check failed:", (err as Error).message);
  }
  if (!token) return new NextResponse(null, { status: 303, headers: { ...PRIVATE, Location: "/investor?link=unknown" } });
  const res = new NextResponse(null, { status: 303, headers: { ...PRIVATE, Location: "/investor" } });
  res.cookies.set(sessionCookie(token));
  return res;
}
