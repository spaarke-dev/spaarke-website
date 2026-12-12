# Task 091: Productivity ledger

**Phase:** 5E, Release 2
**Status:** completed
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

- [x] Fixture 5 passes.
- [x] Over-allocation is refused.
- [x] Avoided hiring never reduces current spend.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Ledger** (`src/lib/scenario/commercial/productivity.ts`):
  - released hours from baseline and actual hours, with rework and exceptions counted in actual;
  - allocation once, refusing any over-allocation and naming the bucket;
  - cash only from removed spend net of incremental recurring cost, one-time cost apart, each marked projected or realized;
  - avoided hiring kept as a forecast increment outside cash;
  - the human equivalent and modeled reduction kept as analysis.
- **Tests:** 4 synthetic tests in `productivity.test.ts`, and contract fixture 5 against the private package.
- **Not yet wired:** the labs and exports are task 092, and the quality gate on claimed savings is task 093.
