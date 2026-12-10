# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 041 - Cohort kernel refactor |
| **Step** | not started |
| **Status** | not-started |
| **Next Action** | Begin task 041. It changes `src/lib/scenario/investor.ts`, shared with feat/engagement-method: its own PR to main first (notes/coordination.md) |

## Details
- **Task File:** tasks/041-cohort-kernel.md
- **Phase:** 4A - Foundations and reference
- **Started:** -

## Completed Steps
- Task 040 done 2026-12-10 (contracts, types, hash, fixture, `test:plan`).

## Files Modified
- none for 041 yet

## Decisions Made
- From 040: plan-v1 runs on investor-v4; payroll burden is its own account; `tax.reviewed` satisfies the tax approval requirement.

## Notes
- Task 041 must copy the current `network()` into its test before refactoring, to compare old and new over at least 5,000 scenarios.
