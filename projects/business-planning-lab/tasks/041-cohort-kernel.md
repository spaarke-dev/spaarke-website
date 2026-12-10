# Task 041: Cohort kernel refactor

**Phase:** 4A - Foundations and reference
**Status:** built; PR 303 awaiting Ralph's merge (2026-12-10)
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

- [x] Before-and-after test passes over at least 5,000 scenarios.
- [x] Private parity tests pass with the package present.
- [ ] `engagement:check` passes; the investor lab shows the same figures on the PR preview.
- [x] No new fields leak into investor outputs.

## Notes

The one Phase 4 change to a shared file. Keep the diff small; no renames of exported names.

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- Branch `feat/plan-cohort-kernel` from main (worktree `spaarke-website-wt-cohort-kernel`), [PR 303](https://github.com/spaarke-dev/spaarke-website/pull/303). It holds this change only, apart from the Phase 4 branch.
- `src/lib/scenario/investor.ts`: `cohorts(a, schedules?)`, `cohortMonths(a, schedules?)`, and the types `CohortTerms`, `CohortSchedules`, `Cohort` and `CohortMonth`.
  - Schedules: explicit launch months (replacing the annual counts and delay), and per-cohort overrides of fee, initial margin, fee and cost declines, ramp, collection lag and an inclusive stop month.
  - New counts: `fullScope`, and `collected` (each cohort after its own lag).
  - `network()` runs on the kernel and keeps its own legacy receipts formula.
- `src/lib/scenario/cohort.test.ts`:
  - a verbatim copy of the pre-refactor `network()` agrees exactly (`deepStrictEqual`) over 6,000 seeded synthetic scenarios and six edge cases;
  - the kernel tests cover counts, collections, launch months, overrides, the stop month, per-cohort lag and refusals.
- Checks:
  - `test:scenario` with the v07 package: 56 of 56 pass;
  - `engagement:check`: 94 checks pass;
  - eslint is clean; no new tsc errors.
- Still open: the investor lab on the PR preview, and Ralph's merge. After the merge, both branches merge main.
- Local note: the shared node_modules lacks `sharp`, which `engagement:check` needs. The kernel worktree has an untracked junction `scripts/node_modules/sharp` pointing to the main checkout's copy. It is never committed.
