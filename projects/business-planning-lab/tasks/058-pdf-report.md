# Task 058: PDF report

**Phase:** 4E - Reports and governance
**Status:** completed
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

- `src/app/admin/plan/[planId]/report/page.tsx` (the folder is `[planId]`, like the plan page)
- `src/app/admin/plan/[planId]/report/report.css`, the print stylesheet
- `src/app/admin/plan/[planId]/report/PrintButton.tsx`
- `src/lib/plan/print.ts` and `print.test.ts`: the report's sections, read from the report catalog

## Acceptance Criteria

- [x] Every page inspected; no cut tables.
- [x] Figures equal the result object.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- The page takes `?version=N&scenario=id`, recalculates through `loadResultSet` and renders tables from `buildReports`, so the figures are the result object's; `print.test.ts` checks the annual and monthly statement figures and the cash by month against `calculatePlan`.
- Order: executive summary, annual statements, funding, scenario comparison and bridges, assumptions register, checks and approval, then the monthly sections (each statement and cash by month, one 12-month table per year with the year's total).
- Print: letter landscape; the site header, footer, notification bar and admin navigation are hidden; each section starts a page; rows never split; tables of 30 rows or fewer stay whole, longer ones break between rows and repeat their header.
- Inspected all 31 pages of a headless Chrome print of a synthetic plan: no cut tables.
- Linked from the Export panel ("Open printable report", new tab). Non-admins get the admin refusal; admin without the investor role, an unknown plan or version, or a bad scenario get a 404.
