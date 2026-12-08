import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyCaptcha } from "@/lib/meet/service";
import { trackEvent } from "@/lib/logger";
import { sameSite } from "@/lib/market/admin-api";
import { investorJson, siteBase } from "@/lib/market/investor-api";
import { emailMeALink, parseLinkRequest, SigninError } from "@/lib/market/investor-signin";

export const dynamic = "force-dynamic";

/**
 * "Email me a link" on the sign-in page (investor raise FR-28). Body
 * `{ email, captchaToken?, hp? }`. The answer is the same for every address,
 * so the page never says whether one has access; the email says it. The
 * address is never logged; telemetry counts outcomes only.
 */
export async function POST(request: Request) {
  if (!sameSite(request.headers)) return investorJson({ ok: false, error: "INVALID" }, 403);
  let body: { email?: unknown; captchaToken?: unknown; hp?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return investorJson({ ok: false, error: "INVALID" }, 400);
  }
  // Honeypot: answer as if it went through.
  if (typeof body.hp === "string" && body.hp.trim()) return investorJson({ ok: true });

  const rate = checkRateLimit(await getIpHash(), { bucket: "investor-link", max: 5 });
  if (!rate.allowed) return investorJson({ ok: false, error: "RATE_LIMITED" }, 429);
  if (!(await verifyCaptcha(typeof body.captchaToken === "string" ? body.captchaToken.trim() : ""))) {
    return investorJson({ ok: false, error: "CAPTCHA_FAILED" }, 400);
  }

  try {
    const outcome = await emailMeALink(parseLinkRequest(body), siteBase(request));
    trackEvent("investor.link_request", { outcome });
    return investorJson({ ok: true });
  } catch (err) {
    if (err instanceof SigninError) return investorJson({ ok: false, error: err.code }, err.status);
    console.error("[investor] link request failed:", (err as Error).message);
    return investorJson({ ok: false, error: "UNAVAILABLE" }, 500);
  }
}
