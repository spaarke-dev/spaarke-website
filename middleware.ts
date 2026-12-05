import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { detectAiBot } from "@/lib/ai-bots";
import { trackAiCrawler } from "@/lib/logger";

/**
 * The private pages (investor raise FR-05): never indexed, never cached, and
 * no referrer leaves them. Their API routes, /i/[key] and /mcp/i set the same
 * headers themselves. On Azure Static Web Apps these do not reach Next pages
 * (nor do the staticwebapp.config.json route headers), so the pages' metadata
 * carries the robots and referrer rules too; next.config headers() broke the
 * SWA deploy.
 */
const PRIVATE_HEADERS: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
};

function isPrivatePage(pathname: string): boolean {
  return pathname === "/investor" || pathname.startsWith("/investor/") || pathname === "/email/opt-out";
}

export function middleware(request: NextRequest) {
  const ua = request.headers.get("user-agent");
  const bot = detectAiBot(ua);
  if (bot) {
    // Fire-and-forget — don't block response on telemetry.
    trackAiCrawler({
      bot,
      path: request.nextUrl.pathname,
    });
  }
  const response = NextResponse.next();
  if (isPrivatePage(request.nextUrl.pathname)) {
    for (const [k, v] of Object.entries(PRIVATE_HEADERS)) response.headers.set(k, v);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon|api).*)"],
  runtime: "nodejs",
};
