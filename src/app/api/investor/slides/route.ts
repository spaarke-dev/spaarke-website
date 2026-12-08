import { NextResponse } from "next/server";
import { introductory } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { deckSlides } from "@/lib/market/investor-files";

export const dynamic = "force-dynamic";

/**
 * Fresh read links to the deck's slides (task 055), for a page left open past
 * the links' two hours. 404 when no slides are uploaded.
 */
export async function GET(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "slides", perMinute: 20, action: "read", resource: (a) => introductory(a.access) });
  if (ctx instanceof NextResponse) return ctx;
  const deck = await deckSlides(ctx.access.campaign.slug);
  if (!deck) return investorFail(404, "Not available yet");
  return investorJson({ ok: true, ...deck });
}
