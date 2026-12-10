# Task 042: Locked v06 reference and parity

**Phase:** 4A - Foundations and reference
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 041
**Tags:** typescript, testing

## Goal

A read-only `v06-reference / investor-v4` plan reproduces the legacy annual table, 24- and 60-month figures and the phased sensitivity (FR-50).

## Steps

1. Extract the v06 inputs and acceptance figures from the private design into a reference package in `spaarke-research/2026-12-business-planning-lab/reference/` (inputs.json, expected.json). Never into git.
2. Add `src/lib/plan/reference.ts`: loads the reference from storage or the package, marks it locked, and runs the legacy definitions (simplified cash, automatically sized raise).
3. Add `reference.test.ts`: with `PLAN_REFERENCE_PACKAGE` set, every expected figure matches within 1e-6 K; without it, the test skips and says why.
4. Add an upload path for the reference (a script like `investor-upload.mjs`, or an admin action) that stores it in private blob storage, immutable once stored.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/reference.ts`
- `src/lib/plan/reference.test.ts`
- `scripts/plan-reference-upload.mjs`

## Acceptance Criteria

- [ ] Parity within 1e-6 K with the package present; a clear skip without it.
- [ ] A second upload of the reference is refused.
- [ ] No reference value in git (grep check).

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
