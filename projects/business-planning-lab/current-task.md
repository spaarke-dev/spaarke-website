# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 041 - Cohort kernel refactor |
| **Step** | built, PR 303 open |
| **Status** | awaiting Ralph's merge |
| **Next Action** | Task 043 done. Next without the kernel: 045 (workforce), 046 (WC, capex, tax), 047 (financing). 042 and 044 wait for PR 303 to merge, then merge main into this branch |

## Details
- **Task File:** tasks/041-cohort-kernel.md
- **Phase:** 4A - Foundations and reference
- **Started:** -

## Completed Steps
- Task 040 done 2026-12-10 (contracts, types, hash, fixture, `test:plan`).
- Task 041 built 2026-12-10 on feat/plan-cohort-kernel, PR 303.
- Task 043 done 2026-12-10 (store, seeding, validation, routes, 17 tests).

## Files Modified
- none for 041 yet

## Decisions Made
- From 040: plan-v1 runs on investor-v4; payroll burden is its own account; `tax.reviewed` satisfies the tax approval requirement.

## Notes
- Task 041 must copy the current `network()` into its test before refactoring, to compare old and new over at least 5,000 scenarios.
