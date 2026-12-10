# Task 047: Financing and book equity

**Phase:** 4B - Operating schedules
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 043
**Tags:** typescript

## Goal

Funding events, debt and equity with no automatic plug (FR-55).

## Steps

1. Funding events: month, equity or debt, proceeds, issuance costs, status (proposed, committed, received), included or not.
2. Debt: draw, rate, repayments, interest lag; principal repaid never exceeds the balance.
3. Equity: issuance costs reduce paid-in capital by default; distributions zero by default.
4. Negative cash reported as a funding shortfall, never an overdraft line.
5. Seed one proposed M1 equity event at the raise decided on 2026-12-09 (from the private set, not git), labeled proposed, not committed.
6. Tests: excluded events change nothing; repayment caps; issuance cost treatment.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/financing.ts`
- `src/lib/plan/financing.test.ts`

## Acceptance Criteria

- [ ] Only included events enter cash.
- [ ] No invented overdraft or plug account exists.
- [ ] The dilution calculator is unchanged.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
