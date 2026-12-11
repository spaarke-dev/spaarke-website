# Task 047: Financing and book equity

**Phase:** 4B - Operating schedules
**Status:** done (2026-12-10)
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

- [x] Only included events enter cash.
- [x] No invented overdraft or plug account exists.
- [x] The dilution calculator is unchanged.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Financing** (`src/lib/plan/financing.ts`): only included events post. Nothing is plugged, and a negative closing cash is left for the statement engine (048) to report as a shortfall.
  - Equity: proceeds and issuance costs post in the event month. The costs reduce paid-in capital by default, or post to a new `pl.issuance` account (below EBIT) under the "expense" policy.
  - Debt:
    - draw in the event month;
    - fees expensed as debt fees when drawn;
    - interest on the prior month's closing balance, paid after its lag;
    - repayments capped at what is owed, with a warning.
  - Distributions post as cash. Task 048 takes them out of retained earnings.
  - Openings: accrued interest is paid in month 1. Paid-in capital is carried. Opening debt is carried with a "no terms" warning.
- **Balances:** paid-in capital, debt, accrued interest.
- **Warnings:** proposed, excluded, past the horizon, repayment capped, opening debt.
- **Seed:** one proposed, included equity event in month 1 at the lab's own 24-month raise estimate (`network().raise`), computed from the private set, so no figure is in git. A warning asks finance to confirm it against the decided round before approval.
- **Contract:**
  - added `pl.issuance`;
  - the bridge line `cf.ind.debtFees` is relabeled "Issuance and debt fees paid in financing";
  - `Dimensions.group` adds "financing".
- **Tests** (`financing.test.ts`, 7):
  - excluded events change nothing;
  - both issuance-cost policies;
  - debt interest, lag and repayment cap;
  - posting and balances;
  - distributions, openings and the horizon;
  - no overdraft or plug account;
  - the dilution calculator file is unchanged against main.
- The seed test is updated for the proposed event.
