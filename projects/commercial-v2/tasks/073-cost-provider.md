# Task 073: Delivery cost provider

**Phase:** 5B, Providers and kernel
**Status:** not-started
**Estimated:** 1.5 days
**Dependencies:** 070, 071
**Tags:** typescript

## Goal

Delivery cost comes from its own lines, independent of price, with margin derived (FR-72).

## Steps

1. Build `src/lib/scenario/commercial/costs.ts`: cost lines with ID, classification (personnel, technology, other), fixed or variable driver, timing, units and an absolute floor.
2. Total external cost is the sum of eligible lines; margin is derived from revenue and cost, undefined at zero revenue.
3. The legacy delivery cost is treated as external (Ralph, 2026-12-10); its technology and shared-services split stays a disclosed classification.
4. Legacy configuration: fee times one minus margin with the anniversary cost decline, for parity.
5. Tests: fixture 2 at fixed cost; duplicate IDs refused; floor applies as an amount.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/costs.ts`
- `src/lib/scenario/commercial/costs.test.ts`

## Acceptance Criteria

- [ ] Cost never reads the fee in v5.
- [ ] Legacy configuration equals the v4 delivery cost.
- [ ] The classification disclosure is part of the output.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
