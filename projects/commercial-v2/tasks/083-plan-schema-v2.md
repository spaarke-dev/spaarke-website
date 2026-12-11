# Task 083: Plan record schema v2 and seeding from v5 sets

**Phase:** 5D, BP-01 commercial mode
**Status:** not-started
**Estimated:** 1.5 days
**Dependencies:** 076
**Tags:** typescript, storage

## Goal

BP-01 plans gain a commercial section as a versioned record schema; legacy plans and the reference are unchanged (FR-78).

## Steps

1. Add a commercial plan section (fees, cost lines, billing terms, funding mode) to the plan record as schema v2.
2. Seed v5 plans from an approved v5 set; legacy plans keep their engine; compare and sensitivities refuse mixed engines.
3. The plan engine runs the v5 kernel for v5 plans.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/types.ts`
- `src/lib/plan/seeding.ts`
- `src/lib/plan/engine.ts`

## Acceptance Criteria

- [ ] Legacy plans load and calculate unchanged.
- [ ] A v5 plan seeds from a v5 set.
- [ ] Mixed-engine comparisons are refused.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
