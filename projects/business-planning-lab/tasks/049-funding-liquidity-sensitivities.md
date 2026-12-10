# Task 049: Funding, liquidity and sensitivities

**Phase:** 4C - Statements and funding
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 048
**Tags:** typescript

## Goal

Funding measures and sensitivities on the full engine (FR-57).

## Steps

1. Pre-financing cumulative cash and cash after scheduled funding.
2. Reserve target as a percent of peak or a fixed amount; peak deficit, trough, first breach month; amounts to restore zero and to restore the reserve; 24- and 60-month requirements; first sustained positive operating cash flow.
3. The historical planning estimate shown beside them as a comparison, never as the raise.
4. Sensitivities: deltas from the selected plan, each a full recompute on the same engine version.
5. Tests: moving a launch or a funding event changes trough and gap as expected.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/funding.ts`
- `src/lib/plan/sensitivities.ts`
- tests beside them

## Acceptance Criteria

- [ ] Every measure has a test.
- [ ] Sensitivities refuse to compare across engine versions.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
