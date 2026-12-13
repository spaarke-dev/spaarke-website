# Task 002: Snapshot shape with lineage and lifecycle

**Phase:** 0, Library foundations
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 001
**Tags:** typescript, storage, testing

## Goal

Scenario snapshots carry the L2 fields (id, parent, lifecycle, set and model version, axes, hashes, as-of, approval, disclosures); existing rows stay readable.

## Context

Spec FR-06, FR-07. Uses `commercial/stamp.ts` and the plan's `hash.ts`. Engagement Method C4 amendment 1.

## Steps

1. Extend `Snapshot<T>` in `src/lib/scenario/types.ts` with optional L2 fields and a `lifecycle` union.
2. Add `src/lib/reports/snapshot.ts`: `makeSnapshot(result, meta)` computing input and output hashes with `stamp()`/`inputHash`.
3. Update `store.ts` `shareScenario` to write the new fields; reading old rows defaults to exploratory with no parent.
4. Add a parent guard: a fork can never write its parent's row.
5. Tests: hash stability, reproducibility, old-row read, fork guard.
6. Verify the acceptance criteria.
7. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/types.ts`
- `src/lib/reports/snapshot.ts`
- `src/lib/scenario/store.ts`
- `src/lib/reports/snapshot.test.ts`

## Acceptance Criteria

- [ ] Re-reading a snapshot reproduces its output hash
- [ ] Old `snap:` rows load unchanged
- [ ] Fork cannot mutate parent (store test)
- [ ] `engagement:check` passes

## Notes

Additive only; no table migration.
