# Task 054: Funding view (U5)

**Phase:** 4D - Planning experience
**Status:** not-started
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

- [ ] The reserve is never drawn as spend.
- [ ] Trough and gap match the engine's measures.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
