# Task 079: Network, funding and sensitivity views

**Phase:** 5C, Investor lab
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 076
**Tags:** react, tailwind, accessibility

## Goal

The network, funding and sensitivity views run on v5, with the funding mode choice (FR-74, FR-75).

## Steps

1. Five-year network: earned, billed and collected revenue; counts kept apart.
2. Funding: a mode switch (fixed seed or auto-sized); the fixed-seed measures; the historical auto-sized raise as a labeled comparison.
3. Sensitivities: shared seed; the new cases; deltas from the selected scenario.
4. Every chart with its table; reserve never drawn as spend.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/scenario/investor/` (views and results)

## Acceptance Criteria

- [ ] Both modes display and switch without losing inputs.
- [ ] Sustainability is never asserted beyond month 60.
- [ ] Axe clean at four widths.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
