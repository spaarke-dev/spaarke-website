/**
 * The review state of a plan's latest version (BP-01 FR-59, U6; task 059),
 * for the Review view and the approve route. Server only: it reads the store
 * and recalculates the saved inputs and the locked reference on the current
 * engine, so the checklist a reviewer sees is the one approval enforces.
 */
import type { Principal } from "@/lib/market/principal";
import { approvalBlockers, canApprove, hasShortfall, reviewChecklist, type ChecklistItem, type ReferenceState } from "./approval";
import { assertCurrentEngine } from "./compare";
import { calculatePlan } from "./engine";
import type { PlanView } from "./overview";
import { getPlan, PlanStoreError, REFERENCE_PLAN_ID, type StoredPlan } from "./store";
import type { PlanStatus } from "./types";

export type ReviewState = {
  planId: string;
  version: number;
  latestVersion: number;
  approvedVersion: number | null;
  status: PlanStatus;
  locked: boolean;
  inputHash: string;
  headEtag: string;
  submittedBy: string | null;
  submittedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  correctivePlan: string | null;
  checklist: ChecklistItem[];
  blockers: string[];
  shortfall: boolean;
  /** Whether the signed-in principal approves plans; the server checks again on every action. */
  canApprove: boolean;
};

// The reference's own checks, by its input hash: it never changes once uploaded.
const referenceChecks = new Map<string, string[]>();

async function referenceState(planId: string): Promise<ReferenceState> {
  if (planId === REFERENCE_PLAN_ID) return { kind: "self" };
  let ref: StoredPlan;
  try {
    ref = await getPlan(REFERENCE_PLAN_ID);
  } catch (err) {
    if (err instanceof PlanStoreError && err.code === "NOT_FOUND") return { kind: "missing" };
    throw err;
  }
  if (!ref.record.locked) return { kind: "missing" };
  try {
    assertCurrentEngine(ref.record, "The reference");
  } catch {
    return { kind: "stale" };
  }
  let failing = referenceChecks.get(ref.record.inputHash);
  if (!failing) {
    try {
      failing = calculatePlan(ref.inputs, undefined, ref.record.inputHash)
        .checks.filter((c) => c.status === "fail")
        .map((c) => c.id);
    } catch {
      return { kind: "stale" };
    }
    if (referenceChecks.size > 8) referenceChecks.clear();
    referenceChecks.set(ref.record.inputHash, failing);
  }
  return { kind: "current", failingChecks: failing };
}

/** The checklist and blockers for a stored version, on its base scenario. */
export async function checklistFor(stored: StoredPlan): Promise<{ checklist: ChecklistItem[]; blockers: string[]; shortfall: boolean }> {
  let result: PlanView;
  try {
    const { schedules: _schedules, ...rest } = calculatePlan(stored.inputs, undefined, stored.record.inputHash); // eslint-disable-line @typescript-eslint/no-unused-vars
    result = rest;
  } catch {
    const reason = "The saved inputs cannot be calculated on the current engine. Save the plan again to recalculate it.";
    return { checklist: [{ id: "checks", label: "Reconciliation checks", state: "blocked", reasons: [reason], blocking: [reason] }], blockers: [reason], shortfall: false };
  }
  const checklist = reviewChecklist({ record: stored.record, inputs: stored.inputs, result, reference: await referenceState(stored.record.planId) });
  return { checklist, blockers: approvalBlockers(checklist), shortfall: hasShortfall(result) };
}

/** The latest version's review state, for this principal. */
export async function reviewState(planId: string, principal: Principal): Promise<ReviewState> {
  const stored = await getPlan(planId);
  const { record } = stored;
  const { checklist, blockers, shortfall } = await checklistFor(stored);
  return {
    planId,
    version: record.version,
    latestVersion: stored.latestVersion,
    approvedVersion: stored.approvedVersion,
    status: record.status,
    locked: record.locked,
    inputHash: record.inputHash,
    headEtag: stored.headEtag,
    submittedBy: record.submittedBy ?? null,
    submittedAt: record.submittedAt ?? null,
    approvedBy: record.approvedBy ?? null,
    approvedAt: record.approvedAt ?? null,
    rejectedBy: record.rejectedBy ?? null,
    rejectedAt: record.rejectedAt ?? null,
    rejectionReason: record.rejectionReason ?? null,
    correctivePlan: record.correctivePlan ?? null,
    checklist,
    blockers,
    shortfall,
    canApprove: canApprove(principal),
  };
}
