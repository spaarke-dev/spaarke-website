# Task 091: Productivity ledger

**Phase:** 5E, Release 2
**Status:** not-started
**Estimated:** 1.5 days
**Dependencies:** 087
**Tags:** typescript

## Goal

Released hours are allocated once and become cash only when spend changes (FR-80).

## Steps

1. Baseline and actual human hours; released hours.
2. Allocation once: redeployed, monetized, avoided hiring, retired, unallocated; total never above released.
3. Cash savings only from removed spend, net of incremental cost; human equivalent separate.
4. Tests: contract fixture 5 (synthetic and private).
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/productivity.ts`
- tests

## Acceptance Criteria

- [ ] Fixture 5 passes.
- [ ] Over-allocation is refused.
- [ ] Avoided hiring never reduces current spend.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
