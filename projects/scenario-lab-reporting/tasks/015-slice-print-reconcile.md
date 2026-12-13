# Task 015: Slice in print and cross-surface reconciliation

**Phase:** 1, Vertical slice
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 011, 012, 013, 014
**Tags:** testing

## Goal

The exhibit prints from the lab, and the L6 suite checks lab, Our Pitch, plan, print and export carry the same values.

## Context

Milestone M1.

## Steps

1. Add the exhibit variant to the lab's print pack.
2. Write `reconcile.test.ts` comparing metric ids, values, periods, units and series across surfaces.
3. Wire it into `engagement:check`.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/reports/reconcile.test.ts`

## Acceptance Criteria

- [ ] One exhibit reconciles on five surfaces
- [ ] M1 recorded in plan.md

## Notes

See spec.md and notes/contracts.md.
