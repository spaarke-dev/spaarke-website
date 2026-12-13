# Task 010: Exhibit network.annual-revenue

**Phase:** 1, Vertical slice
**Status:** not-started
**Estimated:** 2 hours
**Dependencies:** 001, 002
**Tags:** typescript, testing

## Goal

The first registry exhibit, `network.annual-revenue`, selects annual earned revenue and launches from `network().annual` with a computed conclusion.

## Context

L8 step 1; decision T13.

## Steps

1. Define the exhibit: metrics, series, table, units, periods, methodology, qualifications, audiences.
2. Conclusion function reads growth and states declines plainly.
3. Tests: pure, outputs exist, conclusion changes with a falling fixture.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/reports/exhibits/network-annual-revenue.ts`
- test

## Acceptance Criteria

- [ ] No arithmetic beyond selection and formatting
- [ ] Conclusion covers rise and fall

## Notes

See spec.md and notes/contracts.md.
