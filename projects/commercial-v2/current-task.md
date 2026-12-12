# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | none; Phase 5 done, Ralph's review open |
| **Step** | not started |
| **Status** | not-started |
| **Next Action** | Release 1 is verified on PR 311; Ralph decides the open points in notes/verification.md and the merge. Then task 099 (wrap-up), which needs Ralph's gates. Investors move to v5 when Ralph approves inv-1's v5 set by uploading it under a new version (reconciled, approvedAt, illustrative cleared; versions are locked since 2026-12-11) and the v5 walkthrough text |

## Details
- **Task File:** tasks/099-phase-5-wrap-up.md
- **Phase:** 5E, Release 2
- **Branch:** feat/commercial-v2 (worktree C:\code_files\spaarke-website-wt-business-planning)

## Done
- Spec approved by Ralph 2026-12-10; BP-01 merged to main (PR 304).
- 070: contract in `notes/contracts.md`, types in `src/lib/scenario/commercial/types.ts`.
- 071: private expectations and runner (`private-fixtures.test.ts`), synthetic fixtures (`fixtures.ts`), scan extended.
- 072: fee provider, bridge, validation and terms adapter (`fees.ts`, `terms.ts`).
- 073: delivery cost provider (`costs.ts`).
- 074: provider kernel (`kernel.ts`); v4 kernel delegates to it; legacy parity over 5,000 scenarios.
- 075: billing terms and contract balances (`billing.ts`).
- 076: investor-v5 engine (`investor-v5.ts`), funding modes, sensitivities, stamp; stage B exit gate met.
- 077: investor-v5 assumption sets, presets for investors, approval and the serving gate.
- 078, 079: v5 views and results (`views-v5.ts`, `ResultsV5.tsx`), the lab's v5 edition, the staff v5 preview; axe clean at four widths.
- 080: staff v5 preview with version switch; investor routes pinned to v4 by a guard test until 081.
- 081: v4 to v5 conversion (`convert.ts`, `scripts/convert-scenarios-v5.mts`); production converted (4 scenarios) on Ralph's go-ahead.
- 082 to 085: served lab, plan schema v2 and seeding, billing and contract balances in BP-01, commercial assumptions, illustrative flags and the funding choice.
- 086: commercial tables in the reports and workbook (CommercialFees sheet); v5 aggregates on the publication allowlist, still locked.
- 087: release 1 verified (`notes/verification.md`): 102 engagement checks, axe clean on both labs, fixture 7 controls assigned.
- 090: assurance engine (`assurance.ts`); fixture 4 passes; wiring is task 092.
- 091: productivity ledger (`productivity.ts`); fixture 5 passes.
- 092: assurance and the ledger in both labs and the exports, derived from the lags (Ralph, 2026-12-11); capacity shortfall blocks approval.
- 093: quality or attorney-burden breach withholds claimed savings and blocks approval; fixtures 4, 5, 7 pass, no todo.

## Notes
- Private package and assessment: `C:\code_files\spaarke-research\2026-12-commercial-v2\`.
- No prices, costs or seed amounts in git; synthetic fixtures only.
