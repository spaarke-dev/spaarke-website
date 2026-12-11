# Task 084: Contract assets and liabilities in the statements

**Phase:** 5D, BP-01 commercial mode
**Status:** done (2026-12-11)
**Estimated:** 1.5 days
**Dependencies:** 075, 083
**Tags:** typescript, testing

## Goal

The three statements carry contract assets and liabilities, and every check still holds (FR-78).

## Steps

1. Add contract assets and liabilities to the balance sheet; the indirect cash bridge moves them.
2. Direct cash from receipts per billing terms.
3. Checks: balance, cash roll-forward, direct versus indirect CFO, and the new roll-forwards, every month.
4. 1,000-variation test including advance and arrears terms.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/statements.ts`
- `src/lib/plan/checks.ts`
- tests

## Acceptance Criteria

- [x] All checks pass every month over 1,000 variations.
- [x] No plug account exists.
- [x] Legacy plans unchanged.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Accounts** (`types.ts`, `statements.ts`):
  - The balance sheet gains contract assets (earned, not yet billed) and contract liabilities (billed in advance).
  - The indirect cash bridge gains a line for the change in each.
  - Both open at zero, since a plan starts before its first contract.
- **Billing** (`network.ts`):
  - In commercial mode each fee component is invoiced on its own term (same month, advance in blocks of `advanceMonths`, or arrears) through the shared `billingSchedule` (task 075).
  - Receipts follow invoices by each cohort's collection lag, and receivables are billed less collected.
  - Contract balances are kept per cohort and never netted across cohorts.
  - Earned revenue never depends on billing.
  - The task 083 warning `network.billing-pending` is gone.
- **Checks** (`checks.ts`):
  - New `contract-balances` check, every month: earned less billed to date equals contract assets less contract liabilities.
  - The receivables roll-forward now uses billed amounts.
  - Balance, cash roll-forward and direct versus indirect CFO are unchanged and cover the new accounts.
  - No plug account: both balances come from the billing schedule.
- **Legacy plans:**
  - Billed equals earned, so the new accounts are zero every month and the figures are unchanged.
  - The statements view, compare view and exports leave the contract rows out of legacy plans (`accountsFor`).
  - Result hashes are unchanged, so stored results stay valid.
- **Tests:**
  - Parity with the investor-v5 network now covers billed amounts, receivables and both contract balances, including quarterly and annual advance and arrears billing.
  - All checks pass every month over 1,000 commercial-mode variations of billing terms, lags, ramps, cohort stops and pricing.
  - Plans seeded from the private v5 sets (every preset) pass every check and match the lab (runs only with `COMMERCIAL_V2_PACKAGE`).
  - test:plan 137 pass; check-engagement 101 pass.
