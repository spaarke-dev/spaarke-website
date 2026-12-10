# Task 057: XLSX workbook

**Phase:** 4E - Reports and governance
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 056
**Tags:** typescript

## Goal

A values-only workbook from the result object (FR-58; exceljs per Ralph, 2026-12-10).

## Steps

1. Add `exceljs` (MIT) to `package.json` and the lockfile.
2. Sheets: Readme, Inputs, Launches, Cohorts, Workforce, Opex, WC, Capex, Financing, P&L, BS, CF, Funding, Scenarios, Checks; 60 monthly columns plus annual summaries.
3. Readme: input snapshot, engine version, source ids, calculation definitions, and the statement that it is not an editable model.
4. Number formats, frozen panes, no formulas.
5. Test: read the workbook back and compare every cell with the result object.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/xlsx.ts`
- `src/lib/plan/xlsx.test.ts`
- `package.json`, lockfile

## Acceptance Criteria

- [ ] Every cell matches the result object.
- [ ] Opens in Excel without repair prompts.
- [ ] Readme states it is values only.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
