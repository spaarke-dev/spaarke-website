# Task 044: Network operating provider

**Phase:** 4B - Operating schedules
**Status:** not-started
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

- [ ] No-override output equals `network()`.
- [ ] Recognized and collected revenue differ by the collection lag.
- [ ] Override inputs are validated (finite, within the horizon).

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
