# Task 045: Workforce and central budget

**Phase:** 4B - Operating schedules
**Status:** done (2026-12-10)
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

- [x] Base salary and burden adjust independently.
- [x] Legacy aggregate mode equals `central()` by year.
- [x] Only one budget mode is active at a time.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Workforce** (`src/lib/plan/workforce.ts`):
  - A position costs annual base salary / 12 x FTE from its start to its end, raised on each anniversary of its start.
  - Each role has a salary line (`pl.central.payroll`) and a separate burden line (`pl.central.burden`), at the plan's rate or its own. Both are paid in month.
  - Headcount and FTE are reported as separate monthly metrics.
- **Expenses** (`src/lib/plan/expenses.ts`):
  - Nonpayroll lines (`pl.central.nonpayroll`) with yearly or monthly amounts, growth after the last year given, start and end, and their own payment lag.
  - The reference adjustment is its own line.
  - An unallocated growth line (`pl.central.growth`) covers Years 3 to 5: the Year 2 detailed total grown at the plan's rate, less what roles and lines cover, never below zero.
- **Budget modes** (one active):
  - legacy aggregate: exactly `network()`'s monthly central charge, its capacity switch included, as one `pl.central.aggregate` line;
  - detailed;
  - stepped capacity: legacy to month 24, then the capacity policy, labeled a sensitivity.
- **Contract additions:**
  - `pl.central.aggregate`;
  - `ScheduleLine.paymentLag` (the working-capital schedule turns every cost line into cash);
  - `ScheduleResult.metrics` (headcount, FTE);
  - `ScheduleContext.drivers` (the scenario's drivers).
- **Tests** (`budget.test.ts`, 9):
  - roles over time; headcount and FTE; expense amounts;
  - burden moves only burden lines, and never nonpayroll;
  - legacy and stepped modes equal `network()`'s central charge;
  - a plan seeded from a set reproduces `central()` in all five years;
  - the growth line shrinks as positions are added;
  - the adjustment line.
