# Task 013: Slice on the Business Plan: detailed variant

**Phase:** 1, Vertical slice
**Status:** in-progress (plan source and parity done; detailed-variant rendering waits for 006)
**Estimated:** 3 hours
**Dependencies:** 006, 010
**Tags:** typescript, testing

## Goal

The plan's annual revenue table is the detailed variant of `network.annual-revenue`; CSV, workbook and print keep working.

## Context

BP-01 contracts amendment 2026-12-13; spec FR-20.

## Steps

1. Map the plan revenue table id in `plan/reports.ts` to the exhibit.
2. Plan result as a snapshot (approved versions as operating plan lifecycle).
3. Reconciliation test in `test:plan`: plan seeded from a set equals the lab exhibit.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/plan/reports.ts`
- `src/lib/plan/*.test.ts`

## Acceptance Criteria

- [ ] Table ids unchanged
- [ ] Reconciliation test passes on synthetic and private sets

## Notes

See spec.md and notes/contracts.md.
