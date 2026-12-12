/**
 * Who may read the business plan (Ralph, 2026-12-12).
 *
 * Staff open the Business Planning Lab when they are admins with the
 * investor role, as before, or when their own contact record has Business
 * Plan access. Microsoft sign-in verifies the address, so only that provider
 * is matched to a contact. Investors read the published plan, read-only, in
 * their workspace when their contact has Business Plan access. Approving a
 * plan still needs PLAN_APPROVERS.
 */
import { canSeeInvestor } from "@/lib/market/auth";
import { findContactByEmail, getContact } from "@/lib/market/contacts";
import type { Principal } from "@/lib/market/principal";
import { getPlan, listPlans, REFERENCE_PLAN_ID, type StoredPlan } from "./store";

/** Whether a contact has been granted Business Plan access. */
export async function contactHasPlanAccess(contactId: string): Promise<boolean> {
  const c = await getContact(contactId).catch(() => null);
  return c?.businessPlanAccess === true;
}

/** Staff: an admin principal (the caller checks the admin role first). */
export async function staffCanReadPlans(principal: Principal): Promise<boolean> {
  if (canSeeInvestor(principal)) return true;
  if (principal.identityProvider !== "aad" || !principal.userDetails.includes("@")) return false;
  const c = await findContactByEmail(principal.userDetails).catch(() => null);
  return c?.businessPlanAccess === true;
}

/** Whether any plan but the reference has an approved version: the nav's check, without loading a plan. */
export async function hasPublishedPlan(): Promise<boolean> {
  return (await listPlans()).some((p) => p.planId !== REFERENCE_PLAN_ID && p.approvedVersion);
}

/**
 * The plan investors read: the most recently approved version of any plan but
 * the locked reference, or null before one is approved. Drafts never show.
 */
export async function publishedPlan(): Promise<StoredPlan | null> {
  const approved = (await listPlans()).filter((p) => p.planId !== REFERENCE_PLAN_ID && p.approvedVersion);
  const stored = await Promise.all(approved.map((p) => getPlan(p.planId, p.approvedVersion!).catch(() => null)));
  const latest = stored
    .filter((s): s is StoredPlan => s !== null && s.record.status === "approved")
    .sort((a, b) => (b.record.approvedAt ?? "").localeCompare(a.record.approvedAt ?? ""));
  return latest[0] ?? null;
}
