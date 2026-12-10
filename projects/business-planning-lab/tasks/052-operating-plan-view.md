# Task 052: Operating plan view (U3)

**Phase:** 4D - Planning experience
**Status:** done (2026-12-10)
**Estimated:** 2 days
**Dependencies:** 050
**Tags:** react, tailwind

## Goal

Network, Workforce, Central budget and Launch & WC subviews with monthly, quarterly and annual display (FR-61, FR-52 to FR-54).

## Steps

1. Network: launches and cohorts, counts, revenue lines; monthly launch override editing.
2. Workforce: roles table with add, edit and end; base salary and burden in separate columns; headcount and FTE.
3. Central budget: nonpayroll lines, the growth line, the Y1 rounding adjustment, the budget mode switch.
4. Launch & WC: launch expense and categories, AR and AP lags, other working capital.
5. Grids: sticky header and first column, frozen totals; only tables scroll sideways.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/operating/**`

## Acceptance Criteria

- [x] Period toggles change display only.
- [x] Adding a role updates the statements after save.
- [x] Keyboard and screen reader usable.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Shell** (`OperatingView.tsx`):
  - Network, Workforce, Central budget and Launch & WC subviews;
  - a Monthly, Quarterly or Annual toggle that changes the display only;
  - the schedules run in the browser on the plan's own engine (`runSchedules`) for the chosen scenario.
- **Grid** (`PeriodGrid.tsx`, with `src/lib/plan/periods.ts`):
  - flows sum over a period, and point-in-time values (counts, annualized fees, balances) take its last month;
  - the header, the first column and the Total column stay fixed, and only the grid scrolls;
  - total rows are bold;
  - column labels are calendar months once the fiscal start is set, and M1 to M60 before that.
- **Network:**
  - launched, live and full-scope Firm-MSOs, contracted and activated fees, revenue, the delivery split, gross margin, receipts and receivables;
  - launches follow the annual counts, or monthly launch months edited cell by cell in the monthly view; switching keeps the current launches, and returning to the annual counts asks first;
  - cohort overrides and the network's warnings (such as no churn modeled) are listed.
- **Workforce:**
  - positions with function, start and end month (blank runs to month 60), FTE, base salary, annual increase and a burden override, in separate columns from the plan's burden rate;
  - add and remove a position (removal asks first);
  - the grid shows salaries by position, burden, payroll cost, headcount and FTE;
  - a note says positions only count in the detailed budget mode.
- **Central budget:**
  - the budget mode, the unallocated growth rate and the reconciliation to the reference, as Assumptions rows;
  - nonpayroll lines with Years 1 to 5, growth after, and payment lag; add and remove;
  - in the detailed mode the grid shows payroll, burden, each line, the reconciliation and the unallocated growth as their own rows; the other modes show the single aggregate line.
- **Launch & WC:**
  - the Assumptions view's launch and working-capital rows;
  - a grid of launch expense by category, other working capital, receipts and receivables, payments and payables.
- **Shared editing:**
  - every edit goes through `applyEdits` (the server's validator), and refusals show under the cell;
  - `AssumptionFields` (exported from the Assumptions view) gives the same rows in both views.
- **Verified in the browser** (local Azurite, synthetic plan):
  - switching to monthly launches kept 31 launches;
  - editing month 3 gave 33, a negative count was refused, and returning to annual (confirmed) cleared the unsaved state;
  - switching to detailed and adding a position at 0.5 FTE added half its salary, and an FTE of 2 was refused;
  - the Overview's 24-month central budget moved in the preview, then appeared in the saved result after Save (version 3) and a reload;
  - the first and Total columns stay fixed while scrolling;
  - no page overflow at 390 px.
- **Tests:** `periods.test.ts` (3).
