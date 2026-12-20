import { llmsIndexText } from "@/lib/llms-full";

/**
 * The llms.txt index (llmstxt.org): what Spaarke is, its key pages and every
 * published article, generated from the corpus so a released article appears
 * without an edit. It replaces the static public/llms.txt, which had fallen
 * behind the positioning. The full text is at /llms-full.txt.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsIndexText(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
