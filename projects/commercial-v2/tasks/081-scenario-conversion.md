# Task 081: Saved scenario conversion

**Phase:** 5C, Investor lab
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 080
**Tags:** typescript, storage

## Goal

Saved v4 scenarios (work, shared, named) convert to v5 through an explicit mapping; originals stay readable (FR-77).

## Steps

1. Write the v4 to v5 input mapping from the task 070 field map; document each mapped and dropped field.
2. A conversion script over work copies, shared snapshots and named scenarios; reports counts only; repeatable with no further change.
3. Keep the v4 rows; write v5 rows beside them.
4. Run on Azurite with synthetic rows; production run on Ralph's go-ahead.
5. Update TASK-INDEX.md.

## Expected Outputs

- `scripts/convert-scenarios-v5.mts`
- `src/lib/scenario/commercial/convert.ts`
- `src/lib/scenario/commercial/convert.test.ts`

## Acceptance Criteria

- [ ] A converted scenario opens on v5.
- [ ] Rerunning changes nothing.
- [ ] v4 originals still open.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
