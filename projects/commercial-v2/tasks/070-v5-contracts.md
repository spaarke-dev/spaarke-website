# Task 070: v5 contracts

**Phase:** 5A, Contract and fixtures
**Status:** done (2026-12-10)
**Estimated:** 1 day
**Dependencies:** none
**Tags:** typescript

## Goal

The v5 schema and provider interfaces are agreed in `notes/contracts.md` and as types, before any calculation is written (FR-70 to FR-74).

## Steps

1. Map every v4 input, output and view to its v5 counterpart, or to "v4 only"; record the map in `notes/contracts.md`.
2. Define the v5 input schema: fee components, signed price adjustment, escalation and credit events, cost lines (ID, classification, driver, timing, units, floor), billing terms per fee component, funding mode, presets.
3. Define the fee provider and cost provider interfaces the kernel calls per cohort and month, and the legacy configuration that reproduces v4.
4. Define the v5 outputs: earned, billed and collected revenue; contract assets and liabilities; counts (signed, launched, activated); EBITDA, EBITA, OCF, FCF; sustainability measures.
5. Write the types in `src/lib/scenario/commercial/types.ts`; no calculation yet.
6. Update TASK-INDEX.md.

## Expected Outputs

- `projects/commercial-v2/notes/contracts.md`
- `src/lib/scenario/commercial/types.ts`

## Acceptance Criteria

- [x] Every FR-70 to FR-74 output maps to a named type.
- [x] The v4 to v5 field map covers all 53 v4 inputs.
- [x] No figure appears in the contract or the types.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-10)

- **Contract** (`notes/contracts.md`, C1 to C9):
  - versions and the result stamp;
  - twelve decisions, among them two pricing bases (relative and catalogue), dedicated capacity billed and costed once, two cost floors kept apart, billing per component and the two funding modes;
  - units and validation;
  - the v4 to v5 map;
  - providers and the legacy configuration;
  - outputs by view;
  - the BP-01 commercial section;
  - the defaults Ralph may change.
- **Map:** 46 v4 keys kept, 6 converted, 1 replaced by explicit cost (53 in all), and 31 new keys. `feeDecline` converts to no escalation: v5 has no automatic decline.
- **Types** (`src/lib/scenario/commercial/types.ts`): input key lists and classes, terms, fee components, cost lines, floors, funding, the BP-01 section, provider signatures and the outputs. No calculation, no figures.
- **Test** (`types.test.ts`, in `test:scenario`): the map covers all 53 v4 keys once, v5 keys are unique, every classified key exists. test:scenario 57 pass, 3 skip; tsc clean.
