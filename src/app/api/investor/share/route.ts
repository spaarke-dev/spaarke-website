import { NextResponse } from "next/server";
import { verifyCaptcha } from "@/lib/meet/service";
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
  const ctx = await investorRequest(request, { body: true, bucket: "share", perMinute: 5 });
  if (ctx instanceof NextResponse) return ctx;
  const b = (ctx.body ?? {}) as { captchaToken?: unknown };
  if (!(await verifyCaptcha(typeof b.captchaToken === "string" ? b.captchaToken.trim() : ""))) {
    return investorFail(400, "The check that you are not a robot failed. Please try again.");
  }
  try {
    const input = parseShare(ctx.body);
    await shareWith(ctx.access, input, siteBase(request));
    return investorJson({ ok: true, message: DONE });
  } catch (err) {
    if (err instanceof ShareError) return investorFail(err.status, err.message);
    console.error("[investor] share failed:", (err as Error).message);
    return investorFail(500, "That did not go through. Please try again.");
  }
}
