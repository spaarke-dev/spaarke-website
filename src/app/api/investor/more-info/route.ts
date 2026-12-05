import { NextResponse } from "next/server";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { ActionError, parseMoreInfo, requestMoreInfo } from "@/lib/market/investor-actions";

export const dynamic = "force-dynamic";

/** Ask for more information (investor raise FR-12). Body: `{ text }`. */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "more", perMinute: 5 });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const sent = await requestMoreInfo(ctx.access, parseMoreInfo(ctx.body));
    return investorJson({ ok: true, sent });
  } catch (err) {
    if (err instanceof ActionError) return investorFail(err.status, err.message);
    console.error("[investor] more info failed:", (err as Error).message);
    return investorFail(500, "Your request was not sent. Please try again.");
  }
}
