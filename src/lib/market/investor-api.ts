import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { sameSite } from "@/lib/market/admin-api";
import { accessForSession, SESSION_COOKIE, type InvestorAccess } from "@/lib/market/investor-access";

/**
 * Shared steps for the /api/investor/* routes (investor raise NFR-05): a
 * session, a same-site check for anything that changes data, limits per
 * connection and per member, and a JSON body when one is expected.
 */

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

export function investorJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: HEADERS });
}

export function investorFail(status: number, error: string): NextResponse {
  return investorJson({ ok: false, error }, status);
}

export type InvestorRequest = { access: InvestorAccess; body: unknown };

export async function investorRequest(
  request: Request,
  opts: { body: boolean; bucket: string; perMinute: number },
): Promise<InvestorRequest | NextResponse> {
  if (request.method !== "GET" && !sameSite(request.headers)) return investorFail(403, "Cross-site request refused");
  const ipHash = await getIpHash();
  const byIp = checkRateLimit(ipHash, { bucket: `inv-${opts.bucket}`, max: opts.perMinute });
  if (!byIp.allowed) return investorFail(429, "Too many requests. Please wait a minute and try again.");

  let access: InvestorAccess | null = null;
  try {
    access = await accessForSession((await cookies()).get(SESSION_COOKIE)?.value);
  } catch (err) {
    console.error("[investor] session check failed:", (err as Error).message);
    return investorFail(503, "This is not available right now");
  }
  if (!access) return investorFail(401, "Your session has ended. Open your personal link again.");
  const byMember = checkRateLimit(access.member.contactId, { bucket: `inv-${opts.bucket}-m`, max: opts.perMinute });
  if (!byMember.allowed) return investorFail(429, "Too many requests. Please wait a minute and try again.");

  let body: unknown = undefined;
  if (opts.body) {
    if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
      return investorFail(415, "Send JSON");
    }
    try {
      body = await request.json();
    } catch {
      return investorFail(400, "The request was not valid");
    }
  }
  return { access, body };
}
