# Task 052: Operating plan view (U3)

**Phase:** 4D - Planning experience
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 050
**Tags:** react, tailwind

## Goal

Network, Workforce, Central budget and Launch & WC subviews with monthly, quarterly and annual display (FR-61, FR-52 to FR-54).

## Steps

1. Network: launches and cohorts, counts, revenue lines; monthly launch override editing.
2. Workforce: roles table with add, edit and end; base salary and burden in separate columns; headcount and FTE.
3. Central budget: nonpayroll lines, the growth line, the Y1 rounding adjustment, the budget mode switch.
4. Launch & WC: launch expense and categories, AR and AP lags, other working capital.
5. Grids: sticky header and first column, frozen totals; only tables scroll sideways.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/operating/**`

## Acceptance Criteria

- [ ] Period toggles change display only.
- [ ] Adding a role updates the statements after save.
- [ ] Keyboard and screen reader usable.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
