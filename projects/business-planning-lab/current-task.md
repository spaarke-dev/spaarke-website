# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 049 - Funding, liquidity and sensitivities |
| **Step** | not started |
| **Status** | not-started |
| **Next Action** | Begin task 049: FundingSummary and PlanResult on calculateStatements (pre-financing cash, reserve, trough, breach, restore amounts, 24/60-month requirements, sustained positive CFO, legacyEstimate), then sensitivities |

## Details
- **Task File:** tasks/049-funding-liquidity-sensitivities.md
- **Phase:** 4C - Statements and funding
- **Branch:** feat/business-planning-lab (worktree C:\code_files\spaarke-website-wt-business-planning)

## Done on 2026-12-10
- 040 contracts; 041 cohort kernel (PR 303, merged to main e3d59d3, main merged here); 043 plans and storage.
- 044 network provider; 045 workforce and central budget; 046 working capital, capex and tax; 047 financing; 042 locked reference; 048 three statements and checks.

## Conventions the schedules follow (for 048)
- Line values are positive in the account's direction; negative reverses.
- Each opening balance belongs to the schedule that moves it: AR, other WC, other assets and liabilities, AP (working capital); fixed assets (capex); tax payable (tax); debt, accrued interest, paid-in (financing). Cash and retained earnings are the statement engine's.
- Debt and equity issuance fees expensed in the P&L are paid in financing: the indirect bridge adds them back (`cf.ind.debtFees`).
- Distributions are posted as cash only; the statement engine takes them out of retained earnings.

## Open items
- Production upload of the reference (`npm run plan:reference-upload`) waits for Ralph's go-ahead.
- Ralph to confirm the plan routes need the investor role as well as admin.
- Private package for parity: `PLAN_REFERENCE_PACKAGE=C:/code_files/spaarke-research/2026-12-business-planning-lab/reference`.
