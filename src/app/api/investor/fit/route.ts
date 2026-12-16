import { NextResponse } from "next/server";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { scoreFit } from "@/lib/engagement/fit-score";
import { fitOutcome } from "@/lib/engagement/fit-outcome";
import { ActionError, answerFit, parseFit, parseFitSave, saveFitAnswer, stayConnected } from "@/lib/market/investor-actions";
import { participantFeatures } from "@/lib/engagement/features";

export const dynamic = "force-dynamic";

const who = (a: { campaign: { slug: string }; member: { contactId: string } }) => ({ campaignSlug: a.campaign.slug, contactId: a.member.contactId });

/**
 * Save a fit answer. The questionnaire (Engagement Method FR-23) sends one
 * answer at a time, `{ question, value }`, or `{ comments }`, and gets every
 * answer back. `{ stayConnected: true }` is the opt-in from the result.
 * The three-step card's `{ answer, note }` still works.
 * Answers are never logged here.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "fit", perMinute: 30, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  // An admin can hide Fit for the campaign or the engagement (features.ts): nothing new is saved then.
  const features = participantFeatures(ctx.actor);
  if (!features.fit) return investorFail(404, "Investment Fit is not part of this workspace.");
  try {
    const body = (ctx.body ?? {}) as Record<string, unknown>;
    if (body.stayConnected === true) {
      if (await stayConnected(ctx.access)) await sendInvestorAlert({ ...who(ctx.access), event: "stay_connected" });
      return investorJson({ ok: true, stayConnected: true });
    }
    if ("question" in body || "comments" in body) {
      const save = parseFitSave(body);
      const { answers, thesisChanged } = await saveFitAnswer(ctx.access, save);
      if (thesisChanged && (answers.thesis === "yes" || answers.thesis === "possibly")) {
        await sendInvestorAlert({ ...who(ctx.access), event: "fit", fit: answers.thesis, detail: answers.comments || undefined });
      }
      // Scored here, never in the browser; read by nothing that grants or limits access (FR-24).
      // The participant gets the outcome in words; the score stays with Spaarke (Ralph, 2026-12-09).
      const result = scoreFit(answers);
      return investorJson({ ok: true, answers, outcome: result ? fitOutcome(answers, result, features.lab) : null });
    }
    const input = parseFit(body);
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
