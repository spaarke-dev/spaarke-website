import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { libraryDestination, siteUrl } from "@/lib/ask-ai";
import { articleBySlug } from "@/lib/corpus";
import { trackEvent } from "@/lib/logger";
import { recordAskClick } from "@/lib/market/writers";

/**
 * Count the click, then open the Spaarke library with the question being
 * answered. The on-site twin of /ask/<provider>; see libraryLink in
 * src/lib/ask-ai.ts. Nothing personal is recorded: the place the link was
 * clicked from (`src`) and whether it carried a question. The question itself
 * travels in the redirect, not into the log.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const src = (params.get("src") ?? "direct").slice(0, 32).replace(/[^\w-]/g, "");
  const question = params.get("q");
  const a = params.get("a");
  const slug = a && articleBySlug(a) ? a : null;
  trackEvent("ask_ai.click", {
    provider: "library",
    src: src || "direct",
    question: question ? "yes" : "no",
    article: slug ?? "none",
  });
  await recordAskClick("library", src, undefined);
  // siteUrl(), not request.url: behind Static Web Apps that is localhost:8080.
  return NextResponse.redirect(new URL(libraryDestination(question, slug), siteUrl()), {
    status: 302,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
