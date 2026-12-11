# Current Task

## Quick Recovery
| Field | Value |
|-------|-------|
| **Task** | 082, AI, MCP, walkthrough and headline bindings |
| **Step** | not started |
| **Status** | not-started |
| **Next Action** | Production conversion run (`npm run scenarios:convert-v5 -- --write`) on Ralph's go-ahead; then task 082 and the investor switch to servedInvestorSet |

## Details
- **Task File:** tasks/082-downstream-bindings.md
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
- 077: investor-v5 assumption sets, presets for investors, approval and the serving gate.
- 078, 079: v5 views and results (`views-v5.ts`, `ResultsV5.tsx`), the lab's v5 edition, the staff v5 preview; axe clean at four widths.
- 080: staff v5 preview with version switch; investor routes pinned to v4 by a guard test until 081.
- 081: v4 to v5 conversion (`convert.ts`, `scripts/convert-scenarios-v5.mts`); production dry run counted 4 scenarios; write run pending Ralph.

## Notes
- Private package and assessment: `C:\code_files\spaarke-research\2026-12-commercial-v2\`.
- No prices, costs or seed amounts in git; synthetic fixtures only.
