# Task 090: Managed Capability Assurance engine

**Phase:** 5E, Release 2
**Status:** completed
**Estimated:** 2 days
**Dependencies:** 087
**Tags:** typescript

## Goal

Cost retirement is gated by readiness and scheduled exits, with floors, overlap and fallback (FR-79).

## Steps

1. Per cohort and service: readiness state (not ready, pilot, accepted, suspended), acceptance month, required coverage, cost floor, retained incumbent cost, overlap and fallback.
2. Rules: no retirement before both acceptance and a scheduled exit; suspension restores required cost; floor as max(planned, required), incremental cost added once.
3. Insufficient capacity is an approval blocker.
4. Tests: contract fixture 4 (synthetic and private); delayed readiness raises cost against an identical earlier case.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/assurance.ts`
- tests

## Acceptance Criteria

- [x] Fixture 4 passes.
- [x] Delayed readiness raises cost.
- [x] No double-counted floor or fallback.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Engine** (`src/lib/scenario/commercial/assurance.ts`):
  - per service, a readiness state for each cohort month (not ready, pilot, accepted, suspended);
  - retirement only after both acceptance and a scheduled exit, and only with adequate capacity;
  - a suspension restores the full cost;
  - the floor as max(planned, floor);
  - fallback added once, unless the planned cost already holds it;
  - overlap from the pilot until retirement;
  - capacity shortfalls as approval blockers, named by service without figures;
  - projected readiness listed so results can say they are hypothetical.
- **Tests:**
  - `assurance.test.ts`: 8 synthetic tests, including the delayed-readiness stress (more cost in total and never less in any month).
  - Contract fixture 4 runs against the private values (`private-fixtures.test.ts`).
- **Not yet wired:** the labs, the plan and the exports still use the release 1 proxy, which is task 092. The approval blocker reaches the plan review there too.
