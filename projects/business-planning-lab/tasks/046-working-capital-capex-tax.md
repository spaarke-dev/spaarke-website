# Task 046: Working capital, capex and tax

**Phase:** 4B - Operating schedules
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 043
**Tags:** typescript

## Goal

AR, AP, capex with depreciation and a simple group tax schedule (FR-54).

## Steps

1. AR from collection lag on billed revenue (billed equals earned in this phase); AP from payment lags on nonpayroll and delivery costs; payroll paid in month; other working capital as an input.
2. Capex events with in-service month and straight-line life; nothing capitalized without an approved policy flag.
3. Tax: rate, loss carryforward on or off, payment schedule; off by default, with the exclusions listed on the result.
4. Validation: finite, nonnegative where required; events past month 60 flagged.
5. Tests for each schedule's roll-forward.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/working-capital.ts`
- `src/lib/plan/capex.ts`
- `src/lib/plan/tax.ts`
- tests beside them

## Acceptance Criteria

- [ ] Opening plus movements equals closing for AR, AP, fixed assets and tax payable, every month.
- [ ] Tax off by default and shown as unresolved.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
