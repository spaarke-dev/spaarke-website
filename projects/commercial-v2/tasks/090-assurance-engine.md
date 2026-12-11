# Task 090: Managed Capability Assurance engine

**Phase:** 5E, Release 2
**Status:** not-started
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

- [ ] Fixture 4 passes.
- [ ] Delayed readiness raises cost.
- [ ] No double-counted floor or fallback.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
