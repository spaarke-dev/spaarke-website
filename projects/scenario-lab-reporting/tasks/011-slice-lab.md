# Task 011: Slice on the lab: interactive variant in the network model

**Phase:** 1, Vertical slice
**Status:** not-started
**Estimated:** 2 hours
**Dependencies:** 006, 010
**Tags:** react

## Goal

The lab's Five-year network model shows `network.annual-revenue` through `ExhibitView` instead of its own chart code.

## Context

First interactive consumer.

## Steps

1. Replace the revenue chart in `ResultsV5.tsx` network view with `ExhibitView`.
2. Keep the view id and layout; check axe.
3. Verify the acceptance criteria.
4. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/components/scenario/investor/ResultsV5.tsx`

## Acceptance Criteria

- [ ] Same figures as before (snapshot test)
- [ ] View id unchanged

## Notes

If PR 316 is still open, branch from it.
