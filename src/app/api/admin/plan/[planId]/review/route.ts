import { NextResponse } from "next/server";
import { fail, json, who } from "@/lib/market/admin-api";
import { canApprove, type ReviewAction } from "@/lib/plan/approval";
import { planError, planRequest } from "@/lib/plan/api";
import { checklistFor, reviewState } from "@/lib/plan/review";
import { getPlan, reviewPlan } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ planId: string }> };

const ACTIONS: readonly ReviewAction[] = ["submit", "approve", "reject"];

/** The latest version's review state: status, the integrity checklist, what blocks approval. */
export async function GET(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  try {
    return json(await reviewState(planId, ctx.principal));
  } catch (err) {
    return planError(err, "review");
  }
}

/**
 * { action: "submit" | "approve" | "reject", version, note? } with the head
 * ETag in If-Match. Any plan admin submits; only an approver approves or
 * returns (403 otherwise). Approval while the checklist has blockers is a
 * 409 listing them.
 */
export async function POST(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  const body = (ctx.body ?? {}) as { action?: unknown; version?: unknown; note?: unknown };
  const action = ACTIONS.find((a) => a === body.action);
  if (!action) return fail(400, "The action is submit, approve or reject");
  if (typeof body.version !== "number" || !Number.isInteger(body.version)) return fail(400, "A version is a whole number");
  if (action !== "submit" && !canApprove(ctx.principal)) return fail(403, "Only the plan approver can approve or return a plan");
  try {
    if (action === "approve") {
      const stored = await getPlan(planId, body.version);
      const { blockers } = await checklistFor(stored);
      if (blockers.length) return json({ error: "Approval is blocked until these are resolved", code: "BLOCKED", reasons: blockers }, 409);
    }
    await reviewPlan(planId, { action, version: body.version, headEtag: request.headers.get("if-match") ?? "", note: body.note }, who(ctx.principal));
    return json(await reviewState(planId, ctx.principal));
  } catch (err) {
    return planError(err, action);
  }
}
