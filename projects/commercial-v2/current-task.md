# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 075, Billing terms, contract assets and liabilities |
| **Step** | not started |
| **Status** | not-started |
| **Next Action** | Begin task 075: `billing.ts` from kernel detail; advance, same month, arrears; receivables, contract assets and liabilities; fixture B6 and private fixture 6 |

## Details
- **Task File:** tasks/075-billing-terms.md
- **Phase:** 5B, Providers and kernel
- **Branch:** feat/commercial-v2 (worktree C:\code_files\spaarke-website-wt-business-planning)

## Done
- Spec approved by Ralph 2026-12-10; BP-01 merged to main (PR 304).
- 070: contract in `notes/contracts.md`, types in `src/lib/scenario/commercial/types.ts`.
- 071: private expectations and runner (`private-fixtures.test.ts`), synthetic fixtures (`fixtures.ts`), scan extended.
- 072: fee provider, bridge, validation and terms adapter (`fees.ts`, `terms.ts`).
- 073: delivery cost provider (`costs.ts`).
- 074: provider kernel (`kernel.ts`); v4 kernel delegates to it; legacy parity over 5,000 scenarios.

## Notes
- Private package and assessment: `C:\code_files\spaarke-research\2026-12-commercial-v2\`.
- No prices, costs or seed amounts in git; synthetic fixtures only.
