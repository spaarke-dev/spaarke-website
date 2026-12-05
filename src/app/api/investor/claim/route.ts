import { cookies } from "next/headers";
import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/meet/service";
import { trackEvent } from "@/lib/logger";
import { sameSite } from "@/lib/market/admin-api";
import { accessForClaim, CLAIM_COOKIE } from "@/lib/market/investor-access";
import { investorJson, siteBase } from "@/lib/market/investor-api";
import { ClaimError, parseClaim, requestAccess } from "@/lib/market/access-requests";

export const dynamic = "force-dynamic";

/**
 * A person asks for their own access from a shared inbox's link (investor
 * raise FR-27). Body `{ name, email, captchaToken?, hp? }`. Needs the claim
 * cookie the link set. The answer is "sent" or "pending", never whether the
 * person was already a member. Neither the name nor the address is logged.
 */
export async function POST(request: Request) {
  if (!sameSite(request.headers)) return investorJson({ ok: false, error: "INVALID" }, 403);
  let body: { name?: unknown; email?: unknown; captchaToken?: unknown; hp?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return investorJson({ ok: false, error: "INVALID" }, 400);
  }
  // Honeypot: answer as if it went through.
  if (typeof body.hp === "string" && body.hp.trim()) return investorJson({ ok: true, outcome: "sent" });

  const rate = checkRateLimit(await getIpHash(), { bucket: "investor-claim", max: 5 });
  if (!rate.allowed) return investorJson({ ok: false, error: "RATE_LIMITED" }, 429);
  if (!(await verifyCaptcha(typeof body.captchaToken === "string" ? body.captchaToken.trim() : ""))) {
    return investorJson({ ok: false, error: "CAPTCHA_FAILED" }, 400);
  }

  try {
    const shared = await accessForClaim((await cookies()).get(CLAIM_COOKIE)?.value);
    if (!shared) return investorJson({ ok: false, error: "EXPIRED" }, 401);
    const outcome = await requestAccess(shared, parseClaim(body), siteBase(request));
    trackEvent("investor.claim", { outcome });
    return investorJson({ ok: true, outcome });
  } catch (err) {
    if (err instanceof ClaimError) {
      trackEvent("investor.claim", { outcome: err.code });
      return investorJson({ ok: false, error: err.code }, err.status);
    }
    console.error("[investor] access request failed:", (err as Error).message);
    return investorJson({ ok: false, error: "UNAVAILABLE" }, 500);
  }
}
