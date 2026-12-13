# Task 001: Report, exhibit and metric registry types

**Phase:** 0, Library foundations
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** none
**Tags:** typescript, testing

## Goal

`src/lib/reports/` holds the pure registry types and lookup functions for reports, exhibits and metrics (contract L1), with tests.

## Context

Every surface reads the same definitions (spec FR-01). Reuse `FIGURES_V5` and `MEASURES` conventions rather than inventing new shapes.

## Steps

1. Read contracts.md L1 and `what-if-v5.ts` `FIGURES_V5`, `plan/overview.ts` `MEASURES`, `plan/reports.ts`.
2. Define `ReportDef`, `ExhibitDef`, `MetricDef`, `SeriesSpec`, `TableSpec`, `Variant`, `Audience` types with version fields.
3. Add `registry.ts` with `reportById`, `exhibitById(id, version?)`, `metricById`, and a duplicate-id guard.
4. Add a metric adapter that exposes the `FIGURES_V5` keys as metric definitions without changing `FIGURES_V5`.
5. Write `registry.test.ts`: unique ids, version resolution, metrics resolve.
6. Add `test:reports` to package.json and to `engagement:check`.
7. Verify the acceptance criteria.
8. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/reports/types.ts`
- `src/lib/reports/registry.ts`
- `src/lib/reports/metrics.ts`
- `src/lib/reports/registry.test.ts`

## Acceptance Criteria

- [ ] Types match L1 fields
- [ ] Old exhibit versions resolve by id and version
- [ ] No React, provider or figure imports (import-graph test)
- [ ] `npm run test:reports` passes

## Notes

Pure and figure-free; safe on the client.
