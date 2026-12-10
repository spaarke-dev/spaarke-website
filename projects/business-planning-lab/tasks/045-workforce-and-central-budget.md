# Task 045: Workforce and central budget

**Phase:** 4B - Operating schedules
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 043
**Tags:** typescript

## Goal

A monthly workforce and nonpayroll schedule, with base salary and payroll burden as separate assumptions (FR-53).

## Steps

1. Roles: function, start and end month, FTE, base salary, annual increase month and rate. Headcount and FTE reported separately.
2. Payroll burden: a plan-level percentage of base salary with an optional per-role override. Never applied to marketing or nonpayroll lines, and never counted again in overhead (Ralph, 2026-12-10).
3. Nonpayroll expense lines by function, with start, end and monthly or annual amounts.
4. Years 3 to 5: an unallocated growth line at the set's growth rate until real roles cover it.
5. The Y1 legacy rounding difference as an explicit adjustment line.
6. Budget modes: legacy aggregate, detailed schedule or stepped capacity, exactly one active; switching mode is explicit.
7. Tests with the synthetic fixture: burden changes move payroll cost and nothing else; the legacy aggregate mode reproduces `central()`.
8. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/workforce.ts`
- `src/lib/plan/expenses.ts`
- tests beside them

## Acceptance Criteria

- [ ] Base salary and burden adjust independently.
- [ ] Legacy aggregate mode equals `central()` by year.
- [ ] Only one budget mode is active at a time.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
