# Task 022: Engine 05.03: attrition and funnel feasibility

**Phase:** 2, Engine 05.03
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 020
**Tags:** typescript, testing

## Goal

Per-cohort exit month (default none) and a planned-versus-feasible launch check from the funnel, never changing launches.

## Context

Gaps G5, G6.

## Steps

1. Attrition via cohort `stopMonth`.
2. `launchFeasibility()` output from `acquisition()`.
3. Tests: zero attrition equals 05.02; delayed launches can cross years.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/investor-v5.ts`

## Acceptance Criteria

- [ ] Default case unchanged
- [ ] Feasibility warning on a short funnel

## Notes

See spec.md and notes/contracts.md.
