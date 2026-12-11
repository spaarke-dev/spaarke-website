# Task 074: Kernel with providers and legacy parity

**Phase:** 5B, Providers and kernel
**Status:** not-started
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

- [ ] Every v4 test and the private parity suite pass unchanged.
- [ ] Legacy configuration parity holds over 5,000 scenarios.
- [ ] BP-01 tests pass unchanged.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
