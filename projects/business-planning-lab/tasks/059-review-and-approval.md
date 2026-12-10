# Task 059: Review, approval and audit (U6)

**Phase:** 4E - Reports and governance
**Status:** not-started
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

- [ ] Another admin's approve call gets 403.
- [ ] Approval is refused with failing checks, with the reasons listed.
- [ ] Audit text holds no figures.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
