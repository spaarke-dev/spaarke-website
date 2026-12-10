import { NextResponse } from "next/server";
import { hashIp } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { sameSite } from "@/lib/market/admin-api";
import { accessForSession, SESSION_COOKIE, type InvestorAccess } from "@/lib/market/investor-access";
import { siteUrl } from "@/lib/ask-ai";
import { actorFor, authorizeAudited, type Action, type ParticipantActor, type Resource } from "@/lib/engagement/authorize";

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

export type InvestorRequest = { access: InvestorAccess; actor: ParticipantActor; body: unknown };

/**
 * `action` and `resource` are required: every route says what it reads or
 * writes, and `authorize` decides before the handler runs (Engagement Method
 * FR-04). A refusal is a 404, the same as for something that does not exist.
 */
export type InvestorRequestOptions = {
  body: boolean;
  bucket: string;
  perMinute: number;
  action: Action;
  resource: (actor: ParticipantActor) => Resource;
};

/** The session cookie's value from the request's Cookie header. */
export function sessionToken(request: Request): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const p = part.trim();
    if (p.startsWith(`${SESSION_COOKIE}=`)) {
      try {
        return decodeURIComponent(p.slice(SESSION_COOKIE.length + 1));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export async function investorRequest(request: Request, opts: InvestorRequestOptions): Promise<InvestorRequest | NextResponse> {
  if (request.method !== "GET" && !sameSite(request.headers)) return investorFail(403, "Cross-site request refused");
  // Read from the request itself (the same headers Next gives cookies() and
  // headers()), so the engagement checks can call a route directly (task 009).
  const ipHash = hashIp(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
  const byIp = checkRateLimit(ipHash, { bucket: `inv-${opts.bucket}`, max: opts.perMinute });
  if (!byIp.allowed) return investorFail(429, "Too many requests. Please wait a minute and try again.");

  let access: InvestorAccess | null = null;
  try {
    access = await accessForSession(sessionToken(request));
  } catch (err) {
    console.error("[investor] session check failed:", (err as Error).message);
    return investorFail(503, "This is not available right now");
  }
  if (!access) return investorFail(401, "Your session has ended. Open your personal link again.");
  const byMember = checkRateLimit(access.member.contactId, { bucket: `inv-${opts.bucket}-m`, max: opts.perMinute });
  if (!byMember.allowed) return investorFail(429, "Too many requests. Please wait a minute and try again.");

  let actor: ParticipantActor | null = null;
  try {
    actor = await actorFor(access);
  } catch (err) {
    console.error("[investor] engagement check failed:", (err as Error).message);
  }
  if (!actor) return investorFail(503, "This is not available right now");
  if (!(await authorizeAudited(actor, opts.action, opts.resource(actor)))) return investorFail(404, "NOT_FOUND");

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
  return { access: actor.access, actor, body };
}

/**
 * The site address for links in an email sent from this request: the host
 * the request came to, when it is this site, a preview of it or a local dev
 * server; otherwise the configured site. A forged Host header cannot point a
 * link somewhere else.
 */
export function siteBase(request: Request): string {
  const configured = siteUrl();
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  if (!host) return configured;
  if (process.env.NODE_ENV === "development" && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  const ok = host === new URL(configured).host || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.azurestaticapps\.net$/.test(host);
  return ok ? `https://${host}` : configured;
}
