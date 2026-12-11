# Task 075: Billing terms, contract assets and liabilities

**Phase:** 5B, Providers and kernel
**Status:** done (2026-12-11)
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

- [x] Advance billing creates a liability that unwinds as revenue is earned.
- [x] Arrears billing creates receivables collected after the lag.
- [x] Earned revenue never depends on billing terms.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Billing** (`src/lib/scenario/commercial/billing.ts`):
  - `invoices(earned, term, advanceMonths)`;
  - `billingSchedule(rows, termsFor)`: from the kernel's per-cohort detail, the billed, collected, receivables, contract assets and contract liabilities, per cohort and in total; no netting across cohorts.
  - `FeeMonth.byComponent` added so each component bills on its own term.
- **Contract:** C5 gains the billing rules, including why same month and arrears coincide monthly, and why contract assets stay zero under the current terms.
- **Tests:**
  - `billing.test.ts`: 7 tests, among them fixture B6 advance and arrears, earned revenue independent of terms, quarterly blocks, receivables and contract balances reconciling every month on a mixed-term portfolio, no cross-cohort netting, and legacy cohorts equal to v4 receipts and receivables;
  - private contract fixture 6 (billing) passes; the statements side waits for task 084.
