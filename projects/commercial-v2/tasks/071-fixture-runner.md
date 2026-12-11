# Task 071: Fixture runner, private and synthetic

**Phase:** 5A, Contract and fixtures
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 070
**Tags:** testing

## Goal

The acceptance fixtures run: privately against the package, and as synthetic equivalents in git (FR-82, NFR-52).

## Steps

1. Write a private fixture loader reading `COMMERCIAL_V2_PACKAGE` (the archived package folder); skip with a reason when unset.
2. Encode contract section 7 fixtures 1 to 7 as private expectations, reading values from the package, never from git.
3. Port the six sensitivity script cases to private expectations (60 months, the six numeric outputs per month) by running the script locally into a private JSON file; the repository holds the comparison code only.
4. Write synthetic equivalents (different numbers, same behaviors) in `src/lib/scenario/commercial/fixtures.ts`.
5. Extend the `engagement:check` private-value scan with `PLAN_PRIVATE_SOURCE` pointing at the new package; confirm a clean scan.
6. Add the commercial tests to `npm run test:scenario`.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/private-fixtures.test.ts`
- `src/lib/scenario/commercial/fixtures.ts`
- `scripts/check-engagement.mts`

## Acceptance Criteria

- [ ] Without the package, the private tests skip and say why.
- [ ] The private-value scan reports no package value in git.
- [ ] Synthetic fixtures cover every section 7 behavior.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
