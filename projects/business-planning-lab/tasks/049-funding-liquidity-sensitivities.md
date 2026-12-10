# Task 049: Funding, liquidity and sensitivities

**Phase:** 4C - Statements and funding
**Status:** done (2026-12-10)
**Estimated:** 1 to 2 days
**Dependencies:** 048
**Tags:** typescript

## Goal

Funding measures and sensitivities on the full engine (FR-57).

## Steps

1. Pre-financing cumulative cash and cash after scheduled funding.
2. Reserve target as a percent of peak or a fixed amount; peak deficit, trough, first breach month; amounts to restore zero and to restore the reserve; 24- and 60-month requirements; first sustained positive operating cash flow.
3. The historical planning estimate shown beside them as a comparison, never as the raise.
4. Sensitivities: deltas from the selected plan, each a full recompute on the same engine version.
5. Tests: moving a launch or a funding event changes trough and gap as expected.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/funding.ts`
- `src/lib/plan/sensitivities.ts`
- tests beside them

## Acceptance Criteria

- [x] Every measure has a test.
- [x] Sensitivities refuse to compare across engine versions.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Funding** (`src/lib/plan/funding.ts`):
  - Pre-financing cumulative cash is operating plus investing cash, with debt interest added back and opening cash excluded.
  - Cash after funding is closing cash.
  - Peak deficit is over 60 months. The reserve target is a percent of the peak, or a fixed amount.
  - Trough (cash and month); first breach (or none).
  - Restore zero and restore the reserve are max(0, target − trough). They are never added to cash.
  - The 24- and 60-month requirements are the peak within the horizon, plus the reserve, less opening cash once. On the legacy inputs they equal the legacy raise figures.
  - The first sustained positive CFO month, or none.
  - The legacy estimate is carried for comparison only.
  - Warnings cover a reserve gap, no sustained positive CFO, and the estimate being a comparison only.
- **Engine** (`engine.ts`): `calculatePlan(inputs, scenario, inputHash, provider?)` returns one deep-frozen `PlanResult` (statements, checks, funding, warnings) for every view and export. The caller supplies the hash, because `hash.ts` is server only.
- **Sensitivities** (`sensitivities.ts`):
  - They run the investor engine's own cases, from `sensitivityCases()`, now exported from `investor.ts` with behavior unchanged.
  - Each is a full `calculatePlan` recompute of the selected plan and scenario, with deltas from it. A case outside the engine's ranges gives a null result with a note.
  - In the detailed budget, the central case raises the positions' base salaries, with a note.
  - `assertComparable` and `planSensitivities` refuse results from other engine versions (`ComparabilityError`).
- **Tests** (`funding.test.ts`, 11):
  - every measure against `network()` on the legacy inputs;
  - restore amounts and breach; fixed reserve; opening cash once; interest excluded;
  - a funding event moved later breaches earlier, and launches delayed move the trough later;
  - sustained CFO; the estimate as comparison only; the immutable result;
  - the 7 legacy-mode sensitivity deltas equal the investor lab's;
  - the detailed central case; the version refusal.
  - `reference.test.ts` adds a check that the reference plan's requirements, peak and trough (base and phased) match the private package.
