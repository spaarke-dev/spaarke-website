# Task 073: Delivery cost provider

**Phase:** 5B, Providers and kernel
**Status:** done (2026-12-11)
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

- [x] Cost never reads the fee in v5.
- [x] Legacy configuration equals the v4 delivery cost.
- [x] The classification disclosure is part of the output.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Cost provider** (`src/lib/scenario/commercial/costs.ts`):
  - `costProvider(terms)`: cost lines by classification, explicit annual change, the release 1 readiness proxy (`costYear`), the absolute resource floor topped up on the ramp, assurance cost once per live month, fixed and activation drivers, dedicated capacity apart. It never reads the fee.
  - `plannedAnnual`: full-scope cost by line for the maturity view.
  - `margin`: null unless revenue is positive.
  - `validateCostTerms`: unique IDs, classes, drivers, amounts, changes, offsets, floors and lags.
  - `legacyCostProvider`: v4's delivery cost, bit for bit.
  - `COST_CLASSIFICATION_NOTE`: the disclosure that legacy delivery cost is treated as external in full (Ralph, 2026-12-10).
- **Contract:** C5 gains the cost provider details.
- **Tests:**
  - `costs.test.ts`: 10 tests, among them price alone leaving cost unchanged over 60 months, gross profit moving one for one, dedicated capacity costed once, anniversary steps, the ramp, floors and assurance, the readiness proxy (delayed readiness raises cost) and validation;
  - legacy delivery equals the v4 kernel exactly over two scenarios;
  - private contract fixture 2 now passes on both sides.
