# Task 023: Engine 05.03: ranked tornado and combined downside

**Phase:** 2, Engine 05.03
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 020
**Tags:** typescript, testing

## Goal

Sensitivities ranked by absolute required-capital delta, plus one combined downside, on the same funding events.

## Context

Gap G7; R5.

## Steps

1. Extend `sensitivityCases` output with ranking and a combined case.
2. Keep the existing case list (BP-01 reuses it).
3. Tests.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/investor-v5.ts`

## Acceptance Criteria

- [ ] Existing cases unchanged
- [ ] Ranking stable

## Notes

See spec.md and notes/contracts.md.
