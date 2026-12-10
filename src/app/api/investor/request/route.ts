import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/meet/service";
import { trackEvent } from "@/lib/logger";
import { sameSite } from "@/lib/market/admin-api";
import { investorJson, siteBase } from "@/lib/market/investor-api";
import { parseOpenRequest, requestAccessOpen, SigninError } from "@/lib/market/investor-signin";

export const dynamic = "force-dynamic";

/**
 * Request access on the sign-in page (investor raise FR-30). Body
 * `{ name, email, firm?, note?, captchaToken?, hp? }`. The person sees the
 * same thanks whether they already had access, joined from an invited firm or
 * now wait for Ralph. Nothing they wrote is logged.
 */
export async function POST(request: Request) {
  if (!sameSite(request.headers)) return investorJson({ ok: false, error: "INVALID" }, 403);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return investorJson({ ok: false, error: "INVALID" }, 400);
  }
  if (typeof body.hp === "string" && body.hp.trim()) return investorJson({ ok: true });

  const rate = checkRateLimit(await getIpHash(), { bucket: "investor-request", max: 5 });
  if (!rate.allowed) return investorJson({ ok: false, error: "RATE_LIMITED" }, 429);
  if (!(await verifyCaptcha(typeof body.captchaToken === "string" ? body.captchaToken.trim() : ""))) {
    return investorJson({ ok: false, error: "CAPTCHA_FAILED" }, 400);
  }

  try {
    const outcome = await requestAccessOpen(parseOpenRequest(body), siteBase(request));
    trackEvent("investor.access_request", { outcome });
    return investorJson({ ok: true });
  } catch (err) {
    if (err instanceof SigninError) return investorJson({ ok: false, error: err.code }, err.status);
    console.error("[investor] access request failed:", (err as Error).message);
    return investorJson({ ok: false, error: "UNAVAILABLE" }, 500);
  }
}
