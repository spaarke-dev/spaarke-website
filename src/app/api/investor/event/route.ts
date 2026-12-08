import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { isPageEvent, logPageEvent } from "@/lib/market/investor-actions";

export const dynamic = "force-dynamic";

/** A first view of the video, overview or deck (investor raise FR-07, FR-08). Body: `{ event }`. */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "event", perMinute: 30, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const event = (ctx.body as { event?: unknown } | null)?.event;
  if (!isPageEvent(event)) return investorFail(400, "Unknown event");
  const logged = await logPageEvent(ctx.access, event);
  return investorJson({ ok: true, logged });
}
