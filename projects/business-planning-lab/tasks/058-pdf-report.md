# Task 058: PDF report

**Phase:** 4E - Reports and governance
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 056
**Tags:** nextjs, typescript

## Goal

A printable executive and financial report (FR-58).

## Steps

1. Build a print-ready report page, `/admin/plan/[id]/report`, with a print stylesheet; staff save it as PDF from the browser. The `accelerator:pdf` script drives a local Chrome, which the hosted site does not have, so no new PDF library and no server-side rendering.
2. Executive overview, statements with annual summaries, separate monthly sections, assumptions, checks and approval status; tables never cut across pages.
3. Inspect every page of a rendered report.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/app/admin/plan/[id]/report/page.tsx`
- a print stylesheet

## Acceptance Criteria

- [ ] Every page inspected; no cut tables.
- [ ] Figures equal the result object.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
