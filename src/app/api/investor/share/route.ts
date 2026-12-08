import { NextResponse } from "next/server";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { verifyCaptcha } from "@/lib/meet/service";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest, siteBase } from "@/lib/market/investor-api";
import { parseShare, shareWith, ShareError } from "@/lib/market/share";

export const dynamic = "force-dynamic";

/** The answer for every address, so the form never says who is already a member (FR-14). */
const DONE = "Thank you. Each person you added will receive their own invitation by email.";

/**
 * Share with a colleague (investor raise FR-14 to FR-16). Body:
 * `{ people: [{ name, email }], note?, captchaToken? }`.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "share", perMinute: 5, action: "share", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const b = (ctx.body ?? {}) as { captchaToken?: unknown };
  if (!(await verifyCaptcha(typeof b.captchaToken === "string" ? b.captchaToken.trim() : ""))) {
    return investorFail(400, "The check that you are not a robot failed. Please try again.");
  }
  try {
    const input = parseShare(ctx.body);
    const result = await shareWith(ctx.access, input, siteBase(request));
    const added = result.outcomes.filter((o) => o === "added").length;
    if (added > 0) {
      await sendInvestorAlert({
        event: "share",
        campaignSlug: ctx.access.campaign.slug,
        contactId: ctx.access.member.contactId,
        detail: `Invited ${added} ${added === 1 ? "colleague" : "colleagues"}${result.sent < added ? `; ${added - result.sent} invitation${added - result.sent === 1 ? "" : "s"} not sent` : ""}. They are on the campaign as Referred members.`,
      });
    }
    return investorJson({ ok: true, message: DONE });
  } catch (err) {
    if (err instanceof ShareError) return investorFail(err.status, err.message);
    console.error("[investor] share failed:", (err as Error).message);
    return investorFail(500, "That did not go through. Please try again.");
  }
}
