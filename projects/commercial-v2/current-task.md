# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 077, v5 assumption set: schema, upload, approval, serving gate |
| **Step** | not started |
| **Status** | not-started |
| **Next Action** | Begin task 077: extend `assumption-sets.ts` for investor-v5; presets; investors served only an approved v5 set |

## Details
- **Task File:** tasks/077-v5-assumption-set.md
- **Phase:** 5C, Investor lab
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

## Notes
- Private package and assessment: `C:\code_files\spaarke-research\2026-12-commercial-v2\`.
- No prices, costs or seed amounts in git; synthetic fixtures only.
