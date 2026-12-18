import { NextResponse } from "next/server";
import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/meet/service";
import { trackEvent } from "@/lib/logger";
import { accessForCode, claimCookie, isAccessConfigured, isSharedAccess, sealClaim, sealSession, sessionCookie } from "@/lib/market/investor-access";

export const dynamic = "force-dynamic";

/**
 * Sign in with email and code (investor raise FR-03). Both must match one
 * member of an open raise campaign. A failure says only that the pair did not
 * match. Rate limited per connection, and reCAPTCHA when it is configured.
 * Neither the email nor the code is logged. A shared inbox's email and code
 * (FR-27) set a claim instead of a session, as its link does.
 */
export async function POST(request: Request) {
  let body: { email?: unknown; code?: unknown; captchaToken?: unknown; hp?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID" }, { status: 400 });
  }
  // Honeypot: bots fill it in. Answer as a plain mismatch.
  if (typeof body.hp === "string" && body.hp.trim()) {
    return NextResponse.json({ ok: false, error: "NO_MATCH" }, { status: 401 });
  }
  if (!isAccessConfigured()) return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 503 });

  const ipHash = await getIpHash();
  const rate = checkRateLimit(ipHash, { bucket: "investor-access", max: 5 });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }
  if (!(await verifyCaptcha(typeof body.captchaToken === "string" ? body.captchaToken.trim() : ""))) {
    return NextResponse.json({ ok: false, error: "CAPTCHA_FAILED" }, { status: 400 });
  }

  try {
    const access = await accessForCode(body.email, body.code);
    const shared = access ? isSharedAccess(access) : false;
    const ref = access ? { slug: access.campaign.slug, contactId: access.member.contactId, key: access.key } : null;
    const token = ref ? (shared ? sealClaim(ref) : sealSession(ref)) : null;
    if (!access || !token) {
      trackEvent("investor.access_failed");
      return NextResponse.json({ ok: false, error: "NO_MATCH" }, { status: 401 });
    }
    // The page logs the visit from the browser (investor-tracking.ts).
    trackEvent("investor.access_ok");
    const res = NextResponse.json({ ok: true });
    res.cookies.set(shared ? claimCookie(token) : sessionCookie(token));
    return res;
  } catch (err) {
    console.error("[investor] sign-in failed:", (err as Error).message);
    return NextResponse.json({ ok: false, error: "UNAVAILABLE" }, { status: 500 });
  }
}
