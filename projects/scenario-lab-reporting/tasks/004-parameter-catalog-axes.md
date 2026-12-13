# Task 004: Parameter catalog and axis lists in the set format

**Phase:** 0, Library foundations
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 001
**Tags:** typescript, testing

## Goal

`src/lib/scenario/catalog.ts` holds metadata for every input with its axis; the set format accepts `profiles`, `scenarios`, `investmentCases` validated per axis.

## Context

notes/parameter-catalog.md; decisions T5, T6. Values stay private (NFR-02).

## Steps

1. Write catalog entries (id, name, definition, type, unit, axis, reports, wizardStep, blocking) for every `INVESTOR_V5_KEYS` key.
2. Test: every key has one entry and one axis.
3. Extend `AssumptionSet` with the three axis lists; validator rejects a patch touching another axis.
4. Map the existing `presets` list to scenarios; keep `presetsFor` behavior.
5. Synthetic fixture with two profiles and three scenarios.
6. Verify the acceptance criteria.
7. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/catalog.ts`
- `src/lib/scenario/catalog.test.ts`
- `src/lib/scenario/assumption-sets.ts`

## Acceptance Criteria

- [ ] Every input has one catalog entry
- [ ] Cross-axis patch rejected
- [ ] Existing sets load unchanged
- [ ] Private-value scan clean

## Notes

New 05.03 keys are added in phase 2; this task covers existing keys.
