import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { ActionError, parseNotNow, pickUpAgain, sayNotNow } from "@/lib/market/investor-actions";

export const dynamic = "force-dynamic";

/** "Not right now", with an optional reason (investor raise FR-12). Body: `{ reason? }`. */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "notnow", perMinute: 10, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const reason = parseNotNow(ctx.body);
    const changed = await sayNotNow(ctx.access, reason);
    if (changed) {
      await sendInvestorAlert({
        event: "not_now",
        campaignSlug: ctx.access.campaign.slug,
        contactId: ctx.access.member.contactId,
        detail: reason ? `Reason: ${reason}` : "No reason given.",
      });
    }
    return investorJson({ ok: true, changed });
  } catch (err) {
    if (err instanceof ActionError) return investorFail(err.status, err.message);
    console.error("[investor] not now failed:", (err as Error).message);
    return investorFail(500, "That was not saved. Please try again.");
  }
}

/** "Pick up again": clears "Not right now". */
export async function DELETE(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "notnow", perMinute: 10, action: "read", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const changed = await pickUpAgain(ctx.access);
    return investorJson({ ok: true, changed });
  } catch (err) {
    console.error("[investor] pick up failed:", (err as Error).message);
    return investorFail(500, "That was not saved. Please try again.");
  }
}
