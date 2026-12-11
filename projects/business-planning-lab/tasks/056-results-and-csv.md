# Task 056: Result object, report catalogue and CSV

**Phase:** 4E - Reports and governance
**Status:** done (2026-12-10)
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

- [x] CSV totals equal the result object.
- [x] Exports for an unknown or unauthorized plan are refused.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **`src/lib/plan/results.ts`** (server only):
  - `loadResultSet(planId, {version, scenarioId})` recalculates the saved version on the server and checks that the saved inputs still match their hash and engine;
  - each plan result is stored once as a private blob, `private-plans/<planId>/results/<resultHash>.json`. The hash covers both engine versions, the inputs and the scenario's drivers. Writes use if-none-match; a stored result is used only when the engine versions and hashes match;
  - the set also carries the other scenarios, the sensitivities and the bridge from the locked reference (five-year EBITDA, 24- and 60-month requirements). It is deep-frozen;
  - a small in-memory cache keeps the tables of one export from each recalculating;
  - `composeResultSet` is the pure part, used by the tests.
- **`src/lib/plan/reports.ts`:** an eight-report catalogue (executive summary, assumptions register, schedules, statements, funding, scenario comparison, checks and warnings, approval status) built as plain tables from the set, with `buildReport`, `buildReports` and `findTable`.
  - Statements have 60 month and 5 year columns in the display sign convention.
  - Table ids are lowercase words with hyphens.
  - The bridge tables say they show timing and driver changes, not causal attribution.
- **`src/lib/plan/csv.ts`:**
  - RFC 4180 with a UTF-8 BOM;
  - numbers at full precision;
  - formula-like text is prefixed with a quote;
  - filenames are `<plan>_v<version>_<hash8>_<table>[_<scenario>].csv`.
- **Routes:**
  - `GET /api/admin/plan/[planId]/reports` returns the catalogue with ids, titles and sizes only;
  - `GET /api/admin/plan/[planId]/export?table=&format=csv[&version][&scenario]` returns one CSV;
  - both go through `planRequest` (admin plus investor);
  - each export is audited as `plan.export`, with the plan and version, table, scenario and input hash only.
- `planError` now says "The plan was not saved" only for saves.
- `CHECK_LABELS` moved to `lib/plan/overview.ts`; Overview re-exports it.
- **Lab:** the header Export button opens the catalogue with a CSV link per table. It shows the saved version and warns when there are unsaved changes.
- **Tests:** `reports.test.ts` (7):
  - the catalogue is complete and every table is rectangular, with a unique id the route accepts;
  - the statement CSVs equal the result month by month and year by year, and the years sum their months;
  - schedule totals, funding measures and cash by month equal the result;
  - each scenario is its own recalculation;
  - the reference bridge CSV adds up;
  - quoting, formula safety and filenames;
  - the set is frozen.
- **Verified on the dev server:**
  - all 36 tables download, and the P&L annual columns equal the sum of their months;
  - refusals: an unknown plan, a malformed plan id or an unknown version gives 404; an unknown table gives 404; a malformed table or an unknown scenario gives 400; a format other than CSV gives 400;
  - by role: admin only gives 404, investor only or no role gives 403, and both roles get 200, on the catalogue and on export;
  - one result blob is stored in a private container;
  - the export audit rows carry no figures.
- **Production note:** the first export creates the private container `private-plans` (additive).
- **Dev note:** the webpack dev server does not see new route folders until it restarts.
