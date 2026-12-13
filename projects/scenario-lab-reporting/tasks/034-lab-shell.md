# Task 034: Lab shell: report selector, scenario bar, links and assistant context

**Phase:** 3, Investor reports
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 030, 005
**Tags:** react, nextjs, accessibility

## Goal

The lab shows the scenario bar and report selector above reports, supports `?report=` and `?exhibit=`, and passes report and exhibit to the assistant view context.

## Context

PR 316 layout; Engagement Method C5 amendment.

## Steps

1. Scenario bar with profile and scenario selects and the override diff dialog.
2. Report selector; summary default.
3. `?view=` opens owning report with the model expanded.
4. `ViewContext` gains report and exhibit.
5. axe at four widths.
6. Verify the acceptance criteria.
7. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/components/scenario/investor/InvestorLab.tsx`
- `src/components/engagement/InvestorLabWorkspace.tsx`
- `src/lib/engagement/view-context.ts`

## Acceptance Criteria

- [ ] All existing links resolve
- [ ] Axis change asks before replacing overrides

## Notes

Requires PR 316 merged.
