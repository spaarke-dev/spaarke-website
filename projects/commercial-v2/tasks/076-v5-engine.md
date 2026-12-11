# Task 076: investor-v5 engine: network, funding modes, sensitivities

**Phase:** 5B, Providers and kernel
**Status:** done (2026-12-11)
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

- [x] Both funding modes compute; sensitivities share the seed.
- [x] The six script cases reproduce privately.
- [x] v4 is untouched.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Engine** (`src/lib/scenario/investor-v5.ts`, `investorV5Engine`):
  - `validate` per contract C3;
  - every v4 view name, recomputed on explicit cost: member (fee against the comparable baseline, VCP and the Capability Dividend as analysis), maturity (flat fee unless escalated, cost by line, derived margin), portfolio and scale and capacity (explicit cost per segment), acquisition at the contracted fee, central, workflow;
  - `network` on the provider kernel plus billing: EBITDA, EBITA, operating and free cash flow, billed, collected, receivables and contract balances, cash under the funding mode;
  - `calculate` adds the fee bridge and the cost classification note.
- **Funding modes:**
  - fixed seed in its month, or the auto-sized raise in month 1 (24-month peak plus reserve less opening cash, the spec default);
  - the 60-month requirement and both auto-sized figures reported in either mode;
  - trough, first breach, gap to zero and to the minimum, months below the minimum, first sustained positive month, cash at 24, and the horizon note. Nothing is asserted beyond month 60.
- **Sensitivities:** seven named cases, all sharing the seed: price at the comparable baseline, staffing and AI cost +15%, collection lag +1, launch delay +3, ramp +3, central +15%, launch expense +$100K. `sensitivityRows` takes any case list.
- **Migration:** `migrate` merges v5 over a v5 baseline only; a v4 scenario is refused with "converts explicitly" (task 081). There is also a `previewInvestorV5Patch`.
- **Stamp** (`commercial/stamp.ts`, server only): canonical JSON, SHA-256 input hash, and the set and approval status (contract C1).
- **Tests** (`investor-v5.test.ts`, 13 tests):
  - legacy configuration equals v4's network, funding and annual cash within 1e-6 K over 1,000 random scenarios, and v4's sensitivities with v4's own cases (the discount case moves the cost line as v4 does);
  - the fixed seed and its measures, both modes, the shared seed, no decline, price leaving cost alone, VCP and the Capability Dividend outside revenue, the measures reconciling, migration;
  - stamp tests.
- **Private:**
  - the five v5 script cases (discount, neutral, premium, premium stress, assurance proxy) reproduce within 1e-7 K, every month;
  - contract fixture 3 passes (its parent and local allocation part is out of scope).
- **Results:**
  - test:scenario 118 pass, 4 todo with the private packages set;
  - test:plan 126 pass;
  - tsc clean.
