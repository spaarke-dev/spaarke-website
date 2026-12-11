# Task 075: Billing terms, contract assets and liabilities

**Phase:** 5B, Providers and kernel
**Status:** not-started
**Estimated:** 1.5 days
**Dependencies:** 074
**Tags:** typescript

## Goal

Invoices and receipts follow configurable billing terms, separate from earned revenue (FR-73).

## Steps

1. Billing terms per fee component: advance (with months covered), same month, arrears; invoice dates and collection lag.
2. Roll forward billed receivables, contract assets (earned, unbilled) and contract liabilities (billed, unearned) per cohort; never net unrelated contracts.
3. Expose billed, collected, contract asset and contract liability series from the kernel output.
4. Tests: the contract section 5 advance and arrears fixtures (synthetic and private); revenue unchanged by collection terms.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/billing.ts`
- `src/lib/scenario/commercial/billing.test.ts`

## Acceptance Criteria

- [ ] Advance billing creates a liability that unwinds as revenue is earned.
- [ ] Arrears billing creates receivables collected after the lag.
- [ ] Earned revenue never depends on billing terms.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
