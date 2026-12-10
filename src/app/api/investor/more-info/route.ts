import { NextResponse } from "next/server";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { ActionError, parseMoreInfo, requestMoreInfo } from "@/lib/market/investor-actions";

export const dynamic = "force-dynamic";

/**
 * Ask for more information (investor raise FR-12), step 3 of the fit card.
 * Body: `{ wants?: ["call" | "financials" | "data_room" | "references" | "demo"], text? }`; one of them is needed.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "more", perMinute: 5, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const { text } = parseMoreInfo(ctx.body);
    const sent = await requestMoreInfo(ctx.access, text);
    if (sent) {
      await sendInvestorAlert({ event: "more_info", campaignSlug: ctx.access.campaign.slug, contactId: ctx.access.member.contactId, detail: text });
    }
    return investorJson({ ok: true, sent });
  } catch (err) {
    if (err instanceof ActionError) return investorFail(err.status, err.message);
    console.error("[investor] more info failed:", (err as Error).message);
    return investorFail(500, "Your request was not sent. Please try again.");
  }
}
