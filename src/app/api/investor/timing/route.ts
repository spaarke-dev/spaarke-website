import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { ActionError, answerTiming, parseTiming } from "@/lib/market/investor-actions";

export const dynamic = "force-dynamic";

/**
 * Save when the investor expects to decide (investor raise FR-11, step 2 of
 * the fit card). Body: `{ timing: "month" | "quarter" | "later" | "unsure" }`.
 * No alert: it shows on the contact and in the pipeline.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "timing", perMinute: 10, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const timing = parseTiming(ctx.body);
    const changed = await answerTiming(ctx.access, timing);
    return investorJson({ ok: true, changed, timing });
  } catch (err) {
    if (err instanceof ActionError) return investorFail(err.status, err.message);
    console.error("[investor] timing failed:", (err as Error).message);
    return investorFail(500, "Your answer was not saved. Please try again.");
  }
}
