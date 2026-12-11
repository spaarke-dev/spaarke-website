# Task 072: Fee provider

**Phase:** 5B, Providers and kernel
**Status:** done (2026-12-11)
**Estimated:** 2 days
**Dependencies:** 070, 071
**Tags:** typescript

## Goal

Fees come from components with a signed price adjustment, explicit escalation and credits, and no automatic decline (FR-71).

## Steps

1. Build `src/lib/scenario/commercial/fees.ts`: MOC base, optional capabilities, overage above included monthly capacity, dedicated capacity at loaded cost times one plus markup, gross reimbursables, less credits.
2. Price adjustment: signed against the normalized comparable baseline; VCP computed as analysis, undefined at a zero baseline.
3. Escalation and credit events at explicit months only; no anniversary decline in v5.
4. Legacy configuration: transferable less discount, anniversary decline, for parity.
5. Validation: finite values, units, no duplicate component IDs, dedicated capacity not also in base.
6. Tests: fixture 2 (bridge total, overage, retries not billed, no overage at or under capacity), fixture 3 (VCP never revenue), zero-baseline handling.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/fees.ts`
- `src/lib/scenario/commercial/fees.test.ts`

## Acceptance Criteria

- [x] Changing price alone never changes cost.
- [x] Fees change only at explicit events in v5.
- [x] Legacy configuration equals `annualFee` and the v4 decline.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Fee provider** (`src/lib/scenario/commercial/fees.ts`):
  - `feeProvider(terms)`: per cohort and month, components earned over activation; explicit escalation on committed fees only; no decline;
  - `feeBridge(terms)`: year one at full scope, with VCP and a null percentage at a zero baseline;
  - `validateFeeTerms`: IDs unique, kinds, billing terms, advance months, offsets, one base, a single component in the relative basis, overage billed in arrears;
  - `legacyFeeProvider`: v4's fee and decline, bit for bit.
- **Terms adapter** (`terms.ts`): `toTermsFromInvestor`, `fundingFromInvestor`, and the code helpers for basis, billing and funding mode. Cost lines take the v4 cost decline as a negative annual change; dedicated capacity becomes its own cost line only when not already in personnel. `CostLine` gained an optional `dedicated` flag.
- **Contract:** C5 now states the overage, escalation and contracted-fee rules and the relative-basis rule.
- **Tests:**
  - `fees.test.ts`: 12 tests, among them the B2 bridge, price cases with unchanged cost lines, overage, no decline over 60 months, anniversary escalation, credits, offsets and validation;
  - legacy revenue and contracted fees equal the v4 kernel exactly (`assert.equal`), over two scenarios;
  - private contract fixture 2 (fee side) passes; the gross-profit side waits for task 073.
