import { NextResponse } from "next/server";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { ActionError, answerFit, parseFit } from "@/lib/market/investor-actions";

export const dynamic = "force-dynamic";

const who = (a: { campaign: { slug: string }; member: { contactId: string } }) => ({ campaignSlug: a.campaign.slug, contactId: a.member.contactId });

/** Save the fit answer (investor raise FR-11). Body: `{ answer: "yes" | "possibly" | "no", note? }`. */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "fit", perMinute: 10, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const input = parseFit(ctx.body);
    const changed = await answerFit(ctx.access, input);
    if (changed && (input.answer === "yes" || input.answer === "possibly")) {
      await sendInvestorAlert({ ...who(ctx.access), event: "fit", fit: input.answer, detail: input.note || undefined });
    }
    return investorJson({ ok: true, changed, answer: input.answer });
  } catch (err) {
    if (err instanceof ActionError) return investorFail(err.status, err.message);
    console.error("[investor] fit failed:", (err as Error).message);
    return investorFail(500, "Your answer was not saved. Please try again.");
  }
}
