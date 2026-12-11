# Task 048: Three statements and integrity checks

**Phase:** 4C - Statements and funding
**Status:** done (2026-12-10)
**Estimated:** 2 to 3 days
**Dependencies:** 044, 045, 046, 047
**Tags:** typescript, testing

## Goal

One monthly engine produces the P&L, balance sheet and cash flow from the schedules and explicit opening balances (FR-56).

## Steps

1. Assemble the P&L, with management planning EBITDA reconciling to the legacy operating contribution.
2. Balance sheet from opening balances and each schedule's closing balances; retained earnings from net income.
3. Cash flow both direct and indirect.
4. Checks every month, within $0.01: assets equal liabilities plus equity; opening cash plus CFO, CFI and CFF equals closing cash; direct CFO equals indirect CFO. Checks are results, never plugs.
5. Roll-ups: quarters and years sum flows and take closing balances; ratios recomputed from aggregates.
6. Disclose gross versus net revenue as an open policy.
7. Property tests over many fixture variations: all checks pass.
8. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/statements.ts`
- `src/lib/plan/checks.ts`
- `src/lib/plan/rollup.ts`
- tests beside them

## Acceptance Criteria

- [x] All three checks pass every month for the fixture and 1,000 variations.
- [x] EBITDA reconciles to operating contribution.
- [x] No account exists only to make a check pass.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Engine** (`src/lib/plan/statements.ts`):
  - `runSchedules` runs the provider and the six schedules in `SCHEDULE_ORDER`.
  - `buildStatements` assembles every account by month in the design's sign convention: P&L costs positive and subtracted; cash outflows negative; accumulated depreciation negative.
  - The engine computes only the subtotals, cash and retained earnings. Retained earnings are opening plus net income less distributions.
  - The indirect bridge runs from net income: D&A; the changes in receivables, other working capital, payables, and accrued tax and interest; and the fees paid in financing. The new `ScheduleLine.paidInFinancing` marks those fees.
  - `calculateStatements` adds the roll-ups, the checks and every warning.
- **Checks** (`checks.ts`), all within $0.01 and reported, never plugged:
  - balance sheet balances;
  - cash rolls forward;
  - direct CFO equals indirect;
  - EBITDA equals the legacy operating contribution, give or take the central-budget difference (skipped when launches or cohorts go beyond the legacy inputs);
  - opening balances tie (skipped without them);
  - receivables and debt roll forward;
  - no line posts to a subtotal, a bridge account, cash, retained earnings or the wrong statement.
  - A failing check also becomes a warning.
- **Roll-ups** (`rollup.ts`): 20 quarters and 5 years. Flows sum and balances take the last month. Margins are recomputed from the aggregates, and are null when revenue is zero.
- **Disclosures:**
  - negative cash is a `funding.shortfall` warning, with its months;
  - unresolved gross versus net is disclosed, and a "net" choice is flagged as not yet mapped.
- **Tests** (`statements.test.ts`, 8):
  - the fixture passes every check;
  - P&L subtotals;
  - a set-seeded plan's EBITDA and operating plus investing cash equal `network()` monthly, and its cash equals the legacy raise plus cumulative cash;
  - shortfall with no overdraft account;
  - the revenue policy disclosures;
  - roll-ups and ratios;
  - a rogue subtotal posting is ignored and reported;
  - 1,000 validated variations covering lags, budget modes, monthly launches with stop months, working-capital release, tax, capex, debt, equity under both policies, distributions, balanced openings and scenario patches. Every check passes, and each feature is reached in at least 50 variations.
- A probe showed that tampering with a balance, or with a cash line, makes the checks fail.
