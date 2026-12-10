# Task 057: XLSX workbook

**Phase:** 4E - Reports and governance
**Status:** done (2026-12-10)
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

- [x] Every cell matches the result object.
- [x] Opens in Excel without repair prompts.
- [x] Readme states it is values only.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Dependency:** `exceljs` ^4.4.0 (MIT) in `package.json` and the lockfile.
  - It brings 88 new packages. Six existing dev packages (`es-abstract`, `call-bind`, `es-object-atoms`, `es-to-primitive`, `typed-array-byte-offset`, `which-typed-array`) moved patch versions.
  - `npm audit` adds advisories through `unzipper` (high: Zip Slip when extracting untrusted archives) and `archiver`, `zip-stream`, `archiver-utils` and `glob` (moderate). The site only writes workbooks; it never loads an uploaded one, so the extraction path is unreachable. The tests load their own output.
  - `next.config.ts` lists `exceljs` in `serverExternalPackages`, beside `applicationinsights`.
- **Worktree:** `node_modules` was a junction into the investor-raise worktree, whose lockfile differs. Only the junction link was removed, and this worktree now has its own `npm ci` install, so the other worktree is untouched.
- **`src/lib/plan/xlsx.ts`:**
  - `buildWorkbook(set)` builds 15 sheets: Readme, Inputs, Launches, Cohorts, Workforce, Opex, WC, Capex (with tax), Financing, P&L, BS, CF, Funding, Scenarios, Checks;
  - every table comes from the report catalogue (`workbookSheets`), so the CSV and the workbook cannot differ;
  - `withAnnual` adds five annual summaries to each monthly table: flows sum their months, while balances, cohort counts and annualized fee levels take the year's last month. The statements keep their annual totals from the result;
  - number format `#,##0.0` for amounts and `0` for months and versions;
  - frozen header and label columns; no formulas.
  - **Readme:**
    - states the workbook is values only and not an editable model;
    - lists the plan, version, status, scenario, the input and result hashes, both engine versions, the seed and the reference compared against;
    - gives the approval status, headline figures, open points, calculation definitions and a guide to the sheets, and points to the input snapshot on Inputs.
- **Route:** `GET /api/admin/plan/[planId]/export?format=xlsx[&version][&scenario]`.
  - It is audited as `plan.export` with format xlsx, table "workbook" and the hash.
  - Filename: `<plan>_v<version>_<hash8>_workbook[_<scenario>].xlsx`.
- **Lab:** the Export panel has a Download workbook card.
- **Tests:** `xlsx.test.ts` (3), reading the file back with exceljs:
  - all 15 sheets, no formula in any cell, and the Readme's values-only statement, engines, hashes and reference;
  - every cell of every table on every sheet equals its report table, in place;
  - the P&L sheet equals the result month by month and year by year, and the annual rules hold (a flow sums, a balance takes month 12 and month 60).
- **Verified:**
  - the dev server served a 74 KB workbook with the right type and filename;
  - hidden, read-only Excel opened it with no repair: 15 sheets, P&L A1:BO25, no formulas;
  - the downloaded copy was deleted afterwards.
