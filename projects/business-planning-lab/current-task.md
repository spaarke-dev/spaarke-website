# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | none; Phase 4 built and verified |
| **Step** | - |
| **Status** | waiting on Ralph's gates |
| **Next Action** | Ralph's gates: open a PR to main for the preview (Lighthouse on /admin/plan), set `PLAN_APPROVERS` in production, upload the reference, approve a first plan. See notes/verification.md |

## Details
- **Task File:** tasks/069-phase-4-wrap-up.md (done)
- **Phase:** 4E - Reports and governance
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
- Production upload of the reference (`npm run plan:reference-upload`) waits for Ralph's go-ahead.
- Ralph to confirm the plan routes need the investor role as well as admin.
- Production approver: add the app setting `PLAN_APPROVERS=aad:<Ralph's userId>` (his userId from `/.auth/me` on the live site). Until then no one can approve in production. Azure change: on Ralph's go-ahead only.
- Local dev: start the dev server with `PLAN_APPROVERS=dev:dev` to approve as the dev principal.
- Private package for parity: `PLAN_REFERENCE_PACKAGE=C:/code_files/spaarke-research/2026-12-business-planning-lab/reference`.

## Local UI checks
- Run `next dev --webpack -p 3125` with `MA_DEV_PRINCIPAL=admin,investor`, `STORAGE_ACCOUNT_CONNECTION=UseDevelopmentStorage=true`, `MA_TABLE_SUFFIX=Lab` (Turbopack dev refuses the junctioned node_modules). Azurite table suffix `Lab` holds two synthetic plans and the reference.
