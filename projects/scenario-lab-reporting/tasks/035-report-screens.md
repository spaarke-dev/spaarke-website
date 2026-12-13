# Task 035: Report screens R0 to R5

**Phase:** 3, Investor reports
**Status:** completed
**Estimated:** 4 hours
**Dependencies:** 033, 034
**Tags:** react, tailwind, accessibility

## Goal

Each report renders its anatomy (question, conclusion, metrics, charts with tables, editable assumptions in place, methodology, evidence).

## Context

Milestone M3.

## Steps

1. Report layout component over `ExhibitView` interactive variant.
2. Assumption families open in place from the catalog.
3. Evidence expanders reuse the current model views.
4. UAT script section updated.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/components/reports/ReportView.tsx`
- `projects/engagement-method/notes/uat-script.md`

## Acceptance Criteria

- [x] All reports update after any input change (report-view.test.tsx)
- [x] axe clean (static render of R0 to R5 at 375 and 1440, collapsed and expanded: 0 violations)

## Notes

See spec.md and notes/contracts.md.
