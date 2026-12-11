import { NextResponse } from "next/server";
import { fail, json } from "@/lib/market/admin-api";
import { planError, planRequest } from "@/lib/plan/api";
import { calculatePlan } from "@/lib/plan/engine";
import { buildPublication, LOCKED_REASON, PUBLICATION_LOCKED, PublicationError } from "@/lib/plan/publication";
import { getPlan } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ planId: string }> };

/**
 * A preview of what the approved version would publish (FR-60, task 060),
 * for staff only: the allowlisted metrics, assumptions and disclosures, and
 * whether publishing is locked. Nothing is published from here.
 */
export async function GET(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  try {
    const head = await getPlan(planId);
    if (!head.approvedVersion) return json({ locked: PUBLICATION_LOCKED, reason: LOCKED_REASON, publication: null });
    const approved = head.approvedVersion === head.record.version ? head : await getPlan(planId, head.approvedVersion);
    const result = calculatePlan(approved.inputs, undefined, approved.record.inputHash);
    return json({ locked: PUBLICATION_LOCKED, reason: LOCKED_REASON, publication: buildPublication(approved.record, approved.inputs, result) });
  } catch (err) {
    if (err instanceof PublicationError) return fail(409, err.message);
    return planError(err, "publication");
  }
}

/** Publishing is locked in this phase: always 423, nothing written. */
export async function POST(request: Request) {
  const ctx = await planRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  return json({ error: LOCKED_REASON, code: "LOCKED" }, 423);
}
