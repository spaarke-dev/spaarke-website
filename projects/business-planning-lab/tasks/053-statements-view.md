# Task 053: Financial statements view (U4)

**Phase:** 4D - Planning experience
**Status:** done (2026-12-10)
**Estimated:** 1 to 2 days
**Dependencies:** 050
**Tags:** react, tailwind

## Goal

P&L, balance sheet and cash flow in monthly, quarterly and annual views with drill-down to schedules (FR-61, FR-56).

## Steps

1. Three tabs over the result object's statements; same period and unit controls.
2. Row drill-down to the schedule behind each line.
3. Unconfirmed inputs (D&A, interest, tax) marked, with the note that the figures are not approved net income until resolved.
4. Check status shown; a failing check is visible, never hidden.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/statements/**`

## Acceptance Criteria

- [x] No manually entered totals or plugs anywhere.
- [x] Drill-down reaches the right schedule for every line.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **View** (`src/components/plan/statements/StatementsView.tsx`):
  - tabs for the income statement, balance sheet and cash flow, built from the result's monthly statements, with the Operating plan's Monthly, Quarterly or Annual toggle;
  - the grid is shared with the Operating plan: flows sum, and balances take the period's last month, the same rule as `rollup.ts`;
  - P&L costs show as deductions, and cash outflows as negative amounts;
  - the indirect operating-cash bridge sits under the cash flow;
  - lines with no amounts are hidden behind a "Show N lines" toggle, while totals and unconfirmed lines always show.
- **Drill-down** (`src/lib/plan/drill.ts`):
  - selecting a line opens what is behind it;
  - for a posted line, the schedule lines that post to it (schedule, label, values, which add up to the statement line);
  - for a computed line, what the engine computes it from (subtotals, cash, retained earnings, the totals and the bridge), with each part one click away;
  - nothing is entered by hand.
- **Unconfirmed lines:**
  - depreciation (no approved capitalization policy), interest (proposed debt, or opening debt without terms) and tax (not reviewed by finance) are marked Unconfirmed, and net income with them;
  - a note says the figure is not approved net income until they are resolved.
- **Checks:** any failing check is listed in an alert at the top of the view, with its first failing month.
- **Shared changes:**
  - `PeriodGrid` gained selectable rows and a row marker, and now fills its box;
  - `statements.ts` exports its section lists;
  - `Overview.tsx` exports its check labels.
- **Tests:** `drill.test.ts` (4):
  - on a fixture with capex, tax, debt, distributions, opening balances and the detailed budget, every posted line equals the sum of its drill-down lines in every month;
  - every computed line names parts that exist;
  - cash and retained earnings are never posted;
  - the unconfirmed rules hold.
- **Verified in the browser** (synthetic plan):
  - payroll drills to the positions;
  - EBITDA names its parts;
  - cash shows as calculated from net change;
  - receipts trace to the Network schedule;
  - D&A, tax and net income are marked, and tax shows its reason;
  - no page overflow at 390 px.
