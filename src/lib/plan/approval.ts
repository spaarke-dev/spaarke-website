/**
 * Review and approval (BP-01 FR-59, U6; task 059). Pure: the integrity
 * checklist a reviewer sees, what blocks approval, who may approve, and what
 * an audit entry may carry.
 *
 * - Any admin with the investor role submits the latest draft for review.
 * - Only the principals named in PLAN_APPROVERS (Ralph, 2026-12-10) approve
 *   or return a plan. An unset list approves no one: approval fails closed.
 * - Approval is blocked while a reconciliation check fails, a required input
 *   is missing, or a funding shortfall has no documented corrective plan.
 *
 * Checklist reasons name checks, inputs and months, never amounts. Notes
 * typed by people (a corrective plan, a reason for returning a plan) live on
 * the version record and are never written to the audit log.
 */
import type { Principal } from "@/lib/market/principal";
import { assuranceBlockers, proxyService } from "@/lib/scenario/commercial/assurance";
import { claimableSavings, workflowLedger } from "@/lib/scenario/commercial/productivity";
import { unconfirmedLines } from "./drill";
import { missingForApproval } from "./edit";
import { CHECK_LABELS, type PlanView } from "./overview";
import { isCommercial, type PlanInputs, type PlanRecord, type PlanStatus } from "./types";

/** `provider:userId` entries, comma separated, as Static Web Apps reports the principal. */
export const APPROVERS_SETTING = "PLAN_APPROVERS";

export function approverIds(raw: string | undefined = process.env[APPROVERS_SETTING]): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[a-z0-9]+:[^\s:]+$/i.test(s)),
  );
}

/** Whether this principal approves plans. Checked on the server for every approve and return. */
export function canApprove(principal: Principal, raw?: string): boolean {
  if (!principal.userId || !principal.identityProvider) return false;
  return approverIds(raw).has(`${principal.identityProvider}:${principal.userId}`);
}

// ---------------------------------------------------------------------------
// The checklist
// ---------------------------------------------------------------------------

export type ChecklistId = "checks" | "reference" | "opening" | "policy" | "commercial" | "launch" | "liquidity" | "status";
export type ChecklistState = "pass" | "attention" | "blocked";
/** `reasons` is everything shown; `blocking` is the part of it that stops approval. */
export type ChecklistItem = { id: ChecklistId; label: string; state: ChecklistState; reasons: string[]; blocking: string[] };

/** The locked reference, as the server found it. */
export type ReferenceState =
  | { kind: "self" }
  | { kind: "missing" }
  | { kind: "stale" }
  | { kind: "current"; failingChecks: string[] };

export type ReviewInput = {
  record: Pick<PlanRecord, "status" | "locked" | "submittedBy" | "submittedAt" | "approvedBy" | "approvedAt" | "rejectedBy" | "rejectedAt" | "correctivePlan">;
  inputs: PlanInputs;
  /** The saved version's base result. */
  result: PlanView;
  reference: ReferenceState;
};

const day = (iso?: string) => (iso ? iso.slice(0, 10) : "");

/** Whether cash falls below zero or below the reserve over the 60 months. */
export function hasShortfall(result: PlanView): boolean {
  return result.funding.firstBreachMonth !== null || result.funding.restoreReserve > 0 || (result.funding.restoreMinimum ?? 0) > 0;
}

export function reviewChecklist({ record, inputs, result, reference }: ReviewInput): ChecklistItem[] {
  const item = (id: ChecklistId, label: string, blocked: string[], attention: string[], ok: string): ChecklistItem =>
    blocked.length
      ? { id, label, state: "blocked", reasons: [...blocked, ...attention], blocking: blocked }
      : attention.length
        ? { id, label, state: "attention", reasons: attention, blocking: [] }
        : { id, label, state: "pass", reasons: [ok], blocking: [] };
  const missing = missingForApproval(inputs);
  const missingFor = (...paths: string[]) => missing.filter((m) => paths.includes(m.path)).map((m) => m.message);

  const failing = result.checks.filter((c) => c.status === "fail");
  const skipped = result.checks.filter((c) => c.status === "skip");
  const checks = item(
    "checks",
    "Reconciliation checks",
    failing.map((c) => `${CHECK_LABELS[c.id] ?? c.id} fails${c.failingMonths.length ? ` in month ${c.failingMonths[0]}${c.failingMonths.length > 1 ? " and later" : ""}` : ""}.`),
    skipped.map((c) => `${CHECK_LABELS[c.id] ?? c.id} is skipped.`),
    "Every reconciliation check passes.",
  );

  const ref =
    reference.kind === "self"
      ? item("reference", "Reference regression", [], [], "This is the locked reference itself.")
      : reference.kind === "missing"
        ? item("reference", "Reference regression", [], ["The locked reference is not uploaded, so there is no regression baseline to compare with."], "")
        : reference.kind === "stale"
          ? item("reference", "Reference regression", [], ["The locked reference was saved on an earlier engine; upload it again on this one."], "")
          : item(
              "reference",
              "Reference regression",
              reference.failingChecks.map((id) => `The reference's own check "${CHECK_LABELS[id] ?? id}" fails on this engine.`),
              [],
              "The locked reference recalculates on this engine and its checks pass. The parity test against the source runs with the test suite.",
            );

  const openingFails = result.checks.some((c) => c.id === "opening-balance" && c.status === "fail");
  const opening = item(
    "opening",
    "Opening balances and fiscal start",
    [...missingFor("openingBalances", "fiscalStart"), ...(openingFails ? ["The opening balances do not tie."] : [])],
    [],
    "The fiscal start month is set and the opening balances are entered and tie.",
  );

  const policy = item(
    "policy",
    "Tax and accounting policy",
    missingFor("tax.reviewed", "policies.revenueBasis"),
    unconfirmedLines(inputs)
      .filter((u) => u.account === "pl.da" || u.account === "pl.interest")
      .map((u) => u.reason),
    "Finance has reviewed the tax approach and the revenue basis is decided.",
  );

  // Commercial mode: material inputs flagged illustrative block approval (BP-02 task 085).
  const commercial = isCommercial(inputs)
    ? [
        item(
          "commercial",
          "Commercial assumptions",
          // Release 2 (task 092): a capacity shortfall blocks approval; projected readiness and projected savings need attention.
          [
            ...missingFor("illustrative"),
            ...assuranceBlockers([proxyService(inputs.commercial.floors, inputs.commercial.assurance)]),
            // Task 093: a quality or attorney-burden breach withholds the savings claim, and a plan that claims them cannot be approved.
            ...(claimableSavings(workflowLedger(inputs.operating.drivers).cash, inputs.commercial.assurance?.qualityBreach === true).withheld
              ? ["A service quality or attorney-burden threshold is breached, so the projected productivity savings cannot be approved. Resolve the breach or remove the savings claim."]
              : []),
          ],
          [
            ...(inputs.commercial.assurance?.projected !== false ? ["Readiness is projected, not evidenced; results that depend on it are hypothetical."] : []),
            ...(workflowLedger(inputs.operating.drivers).cash.net > 0 ? ["Productivity savings are projected, not validated, and are not in the plan's costs."] : []),
          ],
          "No commercial input is flagged illustrative, capacity covers the contracted workload, and readiness is evidenced.",
        ),
      ]
    : [];

  const c = inputs.launchCosts.categories;
  const launch = item(
    "launch",
    "Launch expense classification",
    Math.abs(c.setup + c.transition + c.migration - 100) > 1e-9 ? ["The setup, transition and migration shares do not add up to 100%."] : [],
    [],
    "Launch costs are expensed as incurred and split across setup, transition and migration.",
  );

  const f = result.funding;
  const shortfall: string[] = [];
  if (f.firstBreachMonth !== null) shortfall.push(`Cash falls below zero in month ${f.firstBreachMonth}.`);
  else if (f.restoreReserve > 0) shortfall.push("Cash falls below the reserve.");
  if (f.firstBreachMonth === null && (f.restoreMinimum ?? 0) > 0) shortfall.push("Cash falls below the minimum cash balance.");
  const planned = Boolean(record.correctivePlan);
  const proposed = inputs.financing.events.some((e) => e.included && e.month <= 60 && e.status === "proposed");
  const liquidity = item(
    "liquidity",
    "Liquidity",
    shortfall.length && !planned ? [...shortfall, "No corrective plan is documented. Add one when you submit the plan."] : [],
    [...(shortfall.length && planned ? [...shortfall, "A corrective plan is documented with the submission."] : []), ...(proposed ? ["Included funding is proposed, not committed."] : [])],
    "Cash stays above zero and above the reserve for all 60 months.",
  );

  const status = statusItem(record);
  return [checks, ref, opening, policy, ...commercial, launch, liquidity, status];
}

function statusItem(r: ReviewInput["record"]): ChecklistItem {
  const label = "Approval status";
  if (r.locked) return { id: "status", label, state: "attention", reasons: ["The locked reference is never submitted or approved."], blocking: [] };
  const byLine: Record<PlanStatus, string> = {
    draft: r.rejectedBy ? `Returned by ${r.rejectedBy} on ${day(r.rejectedAt)}; not submitted again yet.` : "Not submitted for review yet.",
    "under-review": `Submitted by ${r.submittedBy} on ${day(r.submittedAt)}; waiting for approval.`,
    approved: `Approved by ${r.approvedBy} on ${day(r.approvedAt)}.`,
    superseded: "A later version has been approved in its place.",
  };
  return { id: "status", label, state: r.status === "approved" || r.status === "under-review" ? "pass" : "attention", reasons: [byLine[r.status]], blocking: [] };
}

/** What stops approval: the blocking reasons of every item, in checklist order. */
export function approvalBlockers(list: ChecklistItem[]): string[] {
  return list.flatMap((i) => i.blocking);
}

// ---------------------------------------------------------------------------
// Notes and audit
// ---------------------------------------------------------------------------

export const NOTE_MAX = 2000;

/** A note typed by a person: at most 2,000 characters, line breaks allowed, no other control characters. */
export function cleanNote(raw: unknown, what: string, required: boolean): string {
  if (raw === undefined || raw === null || raw === "") {
    if (required) throw new RangeError(`Write ${what}.`);
    return "";
  }
  if (typeof raw !== "string") throw new RangeError(`${what[0].toUpperCase()}${what.slice(1)} must be text.`);
  const s = raw.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (!s && required) throw new RangeError(`Write ${what}.`);
  if (s.length > NOTE_MAX) throw new RangeError(`Keep ${what} under ${NOTE_MAX.toLocaleString("en-US")} characters.`);
  if (/[\u0000-\u0008\u000b-\u001f\u007f]/.test(s)) throw new RangeError(`${what[0].toUpperCase()}${what.slice(1)} has characters that cannot be saved.`);
  return s;
}

export type ReviewAction = "submit" | "approve" | "reject";

/**
 * The audit entry's fields for a review action: the version, its status,
 * the input hash and whether a note was given. Never the note, never a figure.
 */
export function reviewAuditFields(version: number, status: PlanStatus, inputHash: string, notes: { correctivePlan?: boolean; reason?: boolean } = {}): Record<string, string | number | boolean> {
  return {
    version,
    status,
    inputHash,
    ...(notes.correctivePlan !== undefined ? { correctivePlan: notes.correctivePlan } : {}),
    ...(notes.reason !== undefined ? { reason: notes.reason } : {}),
  };
}
