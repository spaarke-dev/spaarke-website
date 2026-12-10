# Task 055: Compare

**Phase:** 4D - Planning experience
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 049, 050
**Tags:** react

## Goal

Compare the selected plan with its parent, the reference or a scenario on headline figures, statements and funding (FR-57, FR-61).

## Steps

1. Compare picker; side-by-side headline figures and annual statements with differences.
2. Legacy-to-plan variance bridge: timing and driver changes, labeled as not causal attribution.
3. Refuse comparisons across engine versions with a plain reason.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/compare/**`

## Acceptance Criteria

- [ ] Differences match recomputed figures.
- [ ] The bridge sums to the total difference.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
