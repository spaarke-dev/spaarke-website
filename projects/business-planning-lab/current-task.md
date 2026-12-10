# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 041 - Cohort kernel refactor |
| **Step** | built, PR 303 open |
| **Status** | awaiting Ralph's merge |
| **Next Action** | Once PR 303 merges, merge main into feat/business-planning-lab, then begin task 043 (042 and 044 need the kernel on this branch) |

## Details
- **Task File:** tasks/041-cohort-kernel.md
- **Phase:** 4A - Foundations and reference
- **Started:** -

## Completed Steps
- Task 040 done 2026-12-10 (contracts, types, hash, fixture, `test:plan`).
- Task 041 built 2026-12-10 on feat/plan-cohort-kernel, PR 303.

## Files Modified
- none for 041 yet

## Decisions Made
- From 040: plan-v1 runs on investor-v4; payroll burden is its own account; `tax.reviewed` satisfies the tax approval requirement.

## Notes
- Task 041 must copy the current `network()` into its test before refactoring, to compare old and new over at least 5,000 scenarios.
