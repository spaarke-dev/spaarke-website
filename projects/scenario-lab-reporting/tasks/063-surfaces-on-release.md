# Task 063: Investor surfaces read the release pointer

**Phase:** 6, Publication
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 062
**Tags:** nextjs, testing

## Goal

Lab default, Our Pitch and plan publication read the investor release instead of the approved set directly.

## Context

Until now `servedInvestorSet` publishes on approval.

## Steps

1. Switch behind a test that both paths agree.
2. Update import-graph rules.
3. Verify the acceptance criteria.
4. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/served.ts`
- pitch

## Acceptance Criteria

- [ ] Both paths equal on current data
- [ ] A new release changes all investor consumers together

## Notes

See spec.md and notes/contracts.md.
