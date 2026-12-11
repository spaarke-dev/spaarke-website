# Task 059: Review, approval and audit (U6)

**Phase:** 4E - Reports and governance
**Status:** completed
**Estimated:** 2 days
**Dependencies:** 043, 048
**Tags:** api, react

## Goal

Submit, review and approve with an integrity checklist; only Ralph approves (FR-59, U6).

## Steps

1. Review & reports view: checklist (reference regression, opening balances, tax and accounting policy, launch expense classification, liquidity, approval status) and report exports.
2. Submit for review by any admin; approve and reject by Ralph's principal only, checked on the server.
3. Approval blocked while checks fail or required inputs are missing, or while a funding shortfall has no documented corrective plan.
4. Audit events for save, submit, approve, reject and export: who, when, version, hash; no values.
5. Approving supersedes the previous approved version.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/review/**`
- approval routes
- `src/lib/plan/approval.ts`

## Acceptance Criteria

- [x] Another admin's approve call gets 403.
- [x] Approval is refused with failing checks, with the reasons listed.
- [x] Audit text holds no figures.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- `src/lib/plan/approval.ts` (pure): the integrity checklist (reconciliation checks, reference regression, opening balances and fiscal start, tax and accounting policy, launch expense classification, liquidity, approval status), what blocks approval, `canApprove`, note cleaning and the audit fields. Tests: `approval.test.ts`.
- `src/lib/plan/review.ts` (server): the latest version's review state, recalculating the saved inputs and the locked reference on the current engine, so the checklist shown is the one approval enforces.
- `reviewPlan` in `store.ts`: submit, approve and return, only on the latest version, guarded by the head ETag, in one table transaction. Approving supersedes the previously approved version. Saving over a version under review withdraws it to draft. Tests: `store.test.ts` on Azurite.
- Route `/api/admin/plan/[planId]/review`: GET the review state; POST `{ action, version, note? }` with If-Match. Another admin's approve or return is 403; approval with blockers is 409 with the reasons; a stale ETag is 409.
- **Who approves:** the `PLAN_APPROVERS` setting, `provider:userId` entries as Static Web Apps reports the principal. Unset, no one approves (fails closed). Production needs Ralph's own entry, `aad:<his userId>` from `/.auth/me` on the live site, added as an app setting.
- **Corrective plan:** a funding shortfall (cash below zero or below the reserve) blocks approval until the submission carries a written corrective plan. It is stored on the version, never in the audit log.
- **Audit:** submit, approve, return and supersede record the version, status, input hash and whether a note was given; never the note, never a figure.
- **UI:** the Review & reports tab (`src/components/plan/review/ReviewView.tsx`) shows the checklist, submit, approve and return with a reason, and the exports. The header button opens it.
- Fixed in passing: `savePlan` returned an empty head ETag (update responses in a transaction carry no row key), so a second action without a reload was refused as stale. The ETag is now taken by the action's position.
- Verified on the dev server: refusals over HTTP, then a synthetic plan submitted and approved in the Lab.
