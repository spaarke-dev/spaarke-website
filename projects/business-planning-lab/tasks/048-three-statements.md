# Task 048: Three statements and integrity checks

**Phase:** 4C - Statements and funding
**Status:** not-started
**Estimated:** 2 to 3 days
**Dependencies:** 044, 045, 046, 047
**Tags:** typescript, testing

## Goal

One monthly engine produces the P&L, balance sheet and cash flow from the schedules and explicit opening balances (FR-56).

## Steps

1. Assemble the P&L, with management planning EBITDA reconciling to the legacy operating contribution.
2. Balance sheet from opening balances and each schedule's closing balances; retained earnings from net income.
3. Cash flow both direct and indirect.
4. Checks every month, within $0.01: assets equal liabilities plus equity; opening cash plus CFO, CFI and CFF equals closing cash; direct CFO equals indirect CFO. Checks are results, never plugs.
5. Roll-ups: quarters and years sum flows and take closing balances; ratios recomputed from aggregates.
6. Disclose gross versus net revenue as an open policy.
7. Property tests over many fixture variations: all checks pass.
8. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/statements.ts`
- `src/lib/plan/checks.ts`
- `src/lib/plan/rollup.ts`
- tests beside them

## Acceptance Criteria

- [ ] All three checks pass every month for the fixture and 1,000 variations.
- [ ] EBITDA reconciles to operating contribution.
- [ ] No account exists only to make a check pass.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
