# Task 076: investor-v5 engine: network, funding modes, sensitivities

**Phase:** 5B, Providers and kernel
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 075
**Tags:** typescript

## Goal

The `investor-v5` engine module runs the network, both funding modes and the sensitivities (FR-70, FR-74).

## Steps

1. Create the v5 engine module (`ENGINE_VERSION` investor-v5) implementing `EngineModule`: validate, calculate, migrate, preview.
2. Funding mode per scenario: (a) a fixed proposed seed in month 1, common across compared cases; (b) auto-sized raise, default definition as today (24-month peak plus reserve, less opening cash) with the 60-month requirement beside it.
3. Fixed-seed measures: trough and first breach month, gap to zero and to the reserve, reserve breaches, first sustained positive monthly cash (never asserted beyond month 60).
4. EBITDA, EBITA, operating cash flow, free cash flow and monthly cash as separate measures.
5. Sensitivities share the seed; cases: premium acceptance, staffing and AI cost, collection delay, launch delay.
6. Private test: the six script cases reproduce within 1e-7 K.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/investor-v5.ts`
- `src/lib/scenario/investor-v5.test.ts`

## Acceptance Criteria

- [ ] Both funding modes compute; sensitivities share the seed.
- [ ] The six script cases reproduce privately.
- [ ] v4 is untouched.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
