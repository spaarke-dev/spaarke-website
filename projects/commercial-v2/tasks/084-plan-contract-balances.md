# Task 084: Contract assets and liabilities in the statements

**Phase:** 5D, BP-01 commercial mode
**Status:** not-started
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

- [ ] All checks pass every month over 1,000 variations.
- [ ] No plug account exists.
- [ ] Legacy plans unchanged.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
