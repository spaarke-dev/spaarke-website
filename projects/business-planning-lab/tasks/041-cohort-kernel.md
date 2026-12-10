# Task 041: Cohort kernel refactor

**Phase:** 4A - Foundations and reference
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 040
**Tags:** typescript, testing

## Goal

`network()` in `investor.ts` becomes a thin wrapper over a pure cohort provider that accepts optional schedules, with every existing output unchanged.

## Steps

1. Read `network()`, `launchSchedule()`, `central()` and their callers (the 12 investor views, what-if levers, walkthrough, dilution).
2. Extract the per-cohort month loop into `cohortMonths(a, schedules?)` in `src/lib/scenario/investor.ts` (or a sibling module), with schedules for launch-month overrides and cohort-level fee, margin, decline, ramp and lag overrides. With no schedules it is the legacy calculation.
3. Keep `network(a)` returning exactly what it returns today.
4. Add a test that runs the old and new code over thousands of fixture variations and compares every field (copy the old function into the test before refactoring).
5. Run `npm run test:scenario` with `SCENARIO_PARITY_PACKAGE` set, and `engagement:check`.
6. Open its own PR to main (see notes/coordination.md); merge only on Ralph's say-so.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/investor.ts`
- `src/lib/scenario/cohort.test.ts`

## Acceptance Criteria

- [ ] Before-and-after test passes over at least 5,000 scenarios.
- [ ] Private parity tests pass with the package present.
- [ ] `engagement:check` passes; the investor lab shows the same figures on the PR preview.
- [ ] No new fields leak into investor outputs.

## Notes

The one Phase 4 change to a shared file. Keep the diff small; no renames of exported names.

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
