# Task 056: Result object, report catalogue and CSV

**Phase:** 4E - Reports and governance
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 048, 049
**Tags:** typescript, api

## Goal

Every report and export reads one immutable result object (FR-58).

## Steps

1. Store results by input hash with engine version and source ids; recompute on the server, never trust the browser.
2. Report catalogue: executive summary, assumptions register, schedules, statements, funding, scenario comparison, checks, approval status.
3. CSV per table from the result object; filenames carry plan, version and hash.
4. Export routes under `/api/admin/plan` with admin checks; exports audited by id only.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/reports.ts`
- `src/lib/plan/csv.ts`
- export routes

## Acceptance Criteria

- [ ] CSV totals equal the result object.
- [ ] Exports for an unknown or unauthorized plan are refused.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
