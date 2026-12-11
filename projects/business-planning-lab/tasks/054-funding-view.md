# Task 054: Funding view (U5)

**Phase:** 4D - Planning experience
**Status:** done (2026-12-10)
**Estimated:** 1 to 2 days
**Dependencies:** 049, 050
**Tags:** react, tailwind

## Goal

Capital schedule, Liquidity and Sensitivities, showing the gap rather than plugging it (FR-61, FR-57).

## Steps

1. Capital schedule: funding events with status and inclusion; edit and add.
2. Liquidity: planned proceeds, requirement with reserve, residual gap and its month; cash curve with trough and first breach, with its table.
3. Sensitivities: selected levers, deltas from the plan.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/funding/**`

## Acceptance Criteria

- [x] The reserve is never drawn as spend.
- [x] Trough and gap match the engine's measures.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Capital schedule** (`CapitalSchedule.tsx`):
  - funding events with name, instrument, month, proceeds, issuance costs, status and "In cash";
  - debt adds rate, interest lag and repayments (entered as "month: amount");
  - add equity or debt, and remove (removal asks first); a new event starts proposed and outside cash, because including it is a decision;
  - switching between equity and debt rebuilds the event, so no debt-only field is left on equity;
  - distributions (add, edit, remove) and the reserve policy (the Assumptions rows);
  - every edit runs the plan's validator.
- **Liquidity** (`Liquidity.tsx`):
  - planned funding in cash (labeled when it includes proposed events);
  - the 24- and 60-month requirements with reserve;
  - the reserve target;
  - the lowest cash and its month;
  - what is still to fund to keep the reserve;
  - the peak deficit;
  - the first month of sustained positive operating cash;
  - a gap alert with the first breach month and the restore-to-zero and restore-to-reserve amounts, which shows the gap without filling it;
  - the historical estimate, as a comparison only;
  - a monthly cash chart (closing cash, cumulative cash before funding, reserve target) and a period grid of the same measures;
  - every figure is `result.funding` as the engine computed it.
- **Sensitivities** (`Sensitivities.tsx`):
  - the Scenario Lab's seven one-lever cases, each a full recalculation of this plan and scenario (`planSensitivities`);
  - shown as changes from the plan's 24- and 60-month requirements, lowest cash and reserve gap;
  - `planSensitivities` now takes a result without schedules (`SensitivityBase`).
- **Tests:** `liquidity.test.ts` (2):
  - raising the reserve changes the requirement and the target but never cash or net income;
  - sensitivities run from a result without schedules, as deltas from it.
- **Verified in the browser** (unfunded synthetic plan):
  - the gap alert matches the Overview's amounts, and the sensitivities calculate;
  - a new equity event started outside cash;
  - issuance costs above the proceeds and repayments above the amount drawn were refused;
  - including $600K of debt removed the gap, and interest then showed as Unconfirmed on the statements, since the debt is proposed.
- **Note:** the chart has no trough marker, because the shared chart draws lines only. The trough month and amount are given in the metric and the table.
