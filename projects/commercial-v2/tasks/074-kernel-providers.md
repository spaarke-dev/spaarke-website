# Task 074: Kernel with providers and legacy parity

**Phase:** 5B, Providers and kernel
**Status:** done (2026-12-11)
**Estimated:** 2 days
**Dependencies:** 072, 073
**Tags:** typescript

## Goal

The cohort kernel runs on the providers; in legacy configuration it is v4 exactly (FR-70, FR-73).

## Steps

1. Extend `cohorts()` and `kernel()` so each cohort's terms carry a fee provider and a cost provider; the v4 path passes the legacy configuration.
2. Revenue earned by the service activation fraction; cost with absolute floors during the ramp.
3. Counts: signed (explicit input only), launched, activated, full scope.
4. Parity test: v5 in legacy configuration equals `network()`, `sensitivities()` and funding outputs within 1e-6 K, over the synthetic fixture and 5,000 random scenarios; private parity unchanged.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/investor.ts` (kernel)
- `src/lib/scenario/commercial/kernel.test.ts`

## Acceptance Criteria

- [x] Every v4 test and the private parity suite pass unchanged.
- [x] Legacy configuration parity holds over 5,000 scenarios.
- [x] BP-01 tests pass unchanged.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Kernel** (`src/lib/scenario/commercial/kernel.ts`): `providerKernel(list, {detail})` runs the cohorts for 60 months.
  - The schedule (launch, ramp, stop month) and collections at each cohort's lag stay in the kernel; price and cost come from the providers.
  - It returns fees and costs by component, and per-cohort detail on request for billing (task 075).
- **v4 on the shared loop:** `kernel()` in `investor.ts` now delegates to `providerKernel` with `legacyFeeProvider` and `legacyCostProvider`. It is one loop for v4, BP-01 and v5 (NFR-50).
- **Parity:**
  - unchanged: `cohort.test.ts`'s 6,000-scenario `network()` guard against the frozen pre-041 code, the private v07 package suite and random parity (`SCENARIO_PARITY_PACKAGE`), and the BP-01 suite with its private reference;
  - new: `legacyEquivalentTerms(a)` gives v5 providers that reproduce v4 revenue, delivery, collections, exit and contracted fees, and counts, within 1e-6 K over 5,000 random scenarios (`kernel.test.ts`);
  - stop months, per-cohort providers and lags, and the detail option are tested.
- **Results:**
  - test:scenario 90 pass, 6 todo with the private packages set (83 pass, 13 skip without);
  - test:plan 126 pass, 6 skip (storage);
  - tsc clean.
