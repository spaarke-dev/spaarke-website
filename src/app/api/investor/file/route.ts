import { NextResponse } from "next/server";
import { introductory } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { signedFileUrl } from "@/lib/market/investor-files";

export const dynamic = "force-dynamic";

/**
 * A short-lived read link to the campaign's video or deck (investor raise
 * FR-07, FR-08, owner decision 6). `?f=video|deck`, and `&download=1` for the
 * deck as a download. 404 when the file is not uploaded.
 */
export async function GET(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "file", perMinute: 30, action: "read", resource: (a) => introductory(a.access) });
  if (ctx instanceof NextResponse) return ctx;
  const params = new URL(request.url).searchParams;
  const f = params.get("f");
  if (f !== "video" && f !== "deck") return investorFail(400, "Unknown file");
  const download = f === "deck" && params.get("download") === "1" ? "Spaarke investor deck.pdf" : undefined;
  const url = await signedFileUrl(ctx.access.campaign.slug, f, { download });
  if (!url) return investorFail(404, "Not available yet");
  return investorJson({ ok: true, url });
}
