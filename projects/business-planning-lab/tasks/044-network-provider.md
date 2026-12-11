# Task 044: Network operating provider

**Phase:** 4B - Operating schedules
**Status:** done (2026-12-10)
**Estimated:** 2 days
**Dependencies:** 041, 043
**Tags:** typescript

## Goal

The plan's revenue and delivery come from the cohort provider, month by month, with launched, active, full-scope, recognized and collected kept apart (FR-52).

## Steps

1. Build `src/lib/plan/network.ts` on the cohort provider from 041: annual launch counts on the legacy schedule, or a monthly override list.
2. Cohort overrides for fee, margin, declines, ramp and payment lag; delivery cost with floor; delivery split into personnel, technology and other.
3. Counts: launched, active and full scope separately. Signed value only from an explicit input, never called ARR.
4. Optional reviewed stop month per cohort; with none set, a disclosure that churn is not modeled.
5. Diagnostic views (workflow, portfolio, acquisition, capacity) stay outside the plan unless a recorded override binds them.
6. Tests: with no overrides, plan revenue and delivery equal the investor engine's; moving a launch moves revenue and collections by the right months.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/network.ts`
- `src/lib/plan/network.test.ts`

## Acceptance Criteria

- [x] No-override output equals `network()`.
- [x] Recognized and collected revenue differ by the collection lag.
- [x] Override inputs are validated (finite, within the horizon).

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Provider** (`src/lib/plan/network.ts`): `aggregateProvider` on `cohortMonths`, registered in `OPERATING_PROVIDERS`. A scenario's drivers patch the plan's.
  - Monthly launch lists and cohort overrides pass to the kernel.
  - Delivery is split by the plan's shares; launch expense by its categories.
  - Counts: launched, active and full scope, with contracted and activated fees.
  - Signed value appears only when the plan gives a schedule.
- **Ownership:** the operating schedule owns revenue, the three delivery lines, the three launch lines, client receipts and receivables. Paying costs and other working capital are task 046's.
- **Warnings:** churn not modeled (when no cohort has a stop month); launches or stop months after month 60.
- **Validation:** a save now refuses overrides that name a missing cohort, or that stop a cohort before its launch.
- **Tests** (`network.test.ts`, 8):
  - with no overrides, every figure and the AR balance equal `network()`;
  - collected revenue trails recognized revenue by the lag;
  - a launch moved six months moves its revenue and collections by six;
  - an override and a stop month affect their cohort only;
  - full-scope counts; signed value; a scenario patch; refusals.
- **Not used:** workflow, portfolio, acquisition and capacity are not read.
