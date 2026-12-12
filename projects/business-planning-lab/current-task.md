# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | none; Phase 4 live in production |
| **Step** | - |
| **Status** | waiting on Ralph's approval of the first plan |
| **Next Action** | Ralph: in /admin/plan, set the opening balances and confirm the seed financing event of "Spaarke business plan, v5 baseline", then approve it (the exit gate). Lighthouse on /admin/plan is still to run. |

## Details
- **Task File:** tasks/069-phase-4-wrap-up.md (done)
- **Phase:** 4E, Reports and governance
- **Branch:** feat/business-planning-lab (worktree C:\code_files\spaarke-website-wt-business-planning)

## Done on 2026-12-10
- 040 contracts; 041 cohort kernel (PR 303, merged to main e3d59d3, main merged here); 043 plans and storage.
- 044 network provider; 045 workforce and central budget; 046 working capital, capex and tax; 047 financing; 042 locked reference; 048 three statements and checks; 049 funding and sensitivities (engine entry point `calculatePlan` in engine.ts); 050 lab shell and Overview at /admin/plan; 051 Assumptions view (edits validated by `applyEdits`); 052 Operating plan view (`PeriodGrid`, `periods.ts`); 053 Statements view with drill-down (`drill.ts`); 054 Funding view (capital schedule, liquidity, sensitivities); 055 Compare (`compare.ts`, variance bridge); 056 result set, report catalogue and CSV (`results.ts`, `reports.ts`, `csv.ts`, export routes); 057 values-only workbook (`xlsx.ts`, exceljs; this worktree now has its own node_modules); 058 printable report at /admin/plan/[planId]/report (`print.ts`, print stylesheet); 059 review and approval (`approval.ts`, `review.ts`, `reviewPlan`, review route, Review & reports tab); 060 locked investor publication adapter (`publication.ts`, preview route, Locked card); 061 plan section of `engagement:check` (route isolation, storage refusals, private-value scan) and `lib/scenario/pack.ts`; 069 wrap-up (stale-save compare or clone, axe-clean at four widths, notes/verification.md and notes/lessons.md).

## Conventions the schedules follow (for 048)
- Line values are positive in the account's direction; negative reverses.
- Each opening balance belongs to the schedule that moves it: AR, other WC, other assets and liabilities, AP (working capital); fixed assets (capex); tax payable (tax); debt, accrued interest, paid-in (financing). Cash and retained earnings are the statement engine's.
- Debt and equity issuance fees expensed in the P&L are paid in financing: the indirect bridge adds them back (`cf.ind.debtFees`).
- Distributions are posted as cash only; the statement engine takes them out of retained earnings.

## Open items
- Done 2026-12-12: the reference is uploaded, `PLAN_APPROVERS` is set to Ralph in production, PR 314 added a per-contact Business Plan access grant (staff open the Lab with it; investors read the latest approved plan at /investor/plan), and the working plan is seeded from the approved inv-1 v5 set with Ralph's access granted.
- The seeding left two warnings for Ralph: opening balances are zeros until finance supplies them, and the seed is a proposed event at the set's fixed seed, to confirm against the decided round.
- Local dev: start the dev server with `PLAN_APPROVERS=dev:dev` to approve as the dev principal.
- Private package for parity: `PLAN_REFERENCE_PACKAGE=C:/code_files/spaarke-research/2026-12-business-planning-lab/reference`.

## Local UI checks
- Run `next dev --webpack -p 3125` with `MA_DEV_PRINCIPAL=admin,investor`, `STORAGE_ACCOUNT_CONNECTION=UseDevelopmentStorage=true`, `MA_TABLE_SUFFIX=Lab` (Turbopack dev refuses the junctioned node_modules). Azurite table suffix `Lab` holds two synthetic plans and the reference.
