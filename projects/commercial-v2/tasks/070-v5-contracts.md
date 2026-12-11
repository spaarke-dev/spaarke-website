# Task 070: v5 contracts

**Phase:** 5A, Contract and fixtures
**Status:** not-started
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

- [ ] Every FR-70 to FR-74 output maps to a named type.
- [ ] The v4 to v5 field map covers all 53 v4 inputs.
- [ ] No figure appears in the contract or the types.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
