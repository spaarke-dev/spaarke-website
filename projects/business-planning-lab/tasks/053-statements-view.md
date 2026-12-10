# Task 053: Financial statements view (U4)

**Phase:** 4D - Planning experience
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 050
**Tags:** react, tailwind

## Goal

P&L, balance sheet and cash flow in monthly, quarterly and annual views with drill-down to schedules (FR-61, FR-56).

## Steps

1. Three tabs over the result object's statements; same period and unit controls.
2. Row drill-down to the schedule behind each line.
3. Unconfirmed inputs (D&A, interest, tax) marked, with the note that the figures are not approved net income until resolved.
4. Check status shown; a failing check is visible, never hidden.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/statements/**`

## Acceptance Criteria

- [ ] No manually entered totals or plugs anywhere.
- [ ] Drill-down reaches the right schedule for every line.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
