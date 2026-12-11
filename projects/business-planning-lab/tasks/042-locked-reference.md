# Task 042: Locked v06 reference and parity

**Phase:** 4A - Foundations and reference
**Status:** done (2026-12-10); production upload pending Ralph's go-ahead
**Estimated:** 1 day
**Dependencies:** 041
**Tags:** typescript, testing

## Goal

A read-only `v06-reference / investor-v4` plan reproduces the legacy annual table, 24- and 60-month figures and the phased sensitivity (FR-50).

## Steps

1. Extract the v06 inputs and acceptance figures from the private design into a reference package in `spaarke-research/2026-12-business-planning-lab/reference/` (inputs.json, expected.json). Never into git.
2. Add `src/lib/plan/reference.ts`: loads the reference from storage or the package, marks it locked, and runs the legacy definitions (simplified cash, automatically sized raise).
3. Add `reference.test.ts`: with `PLAN_REFERENCE_PACKAGE` set, every expected figure matches within 1e-6 K; without it, the test skips and says why.
4. Add an upload path for the reference (a script like `investor-upload.mjs`, or an admin action) that stores it in private blob storage, immutable once stored.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/reference.ts`
- `src/lib/plan/reference.test.ts`
- `scripts/plan-reference-upload.mjs`

## Acceptance Criteria

- [x] Parity within 1e-6 K with the package present; a clear skip without it.
- [x] A second upload of the reference is refused.
- [x] No reference value in git (grep check).

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Private package:** `spaarke-research/2026-12-business-planning-lab/reference/`.
  - `inputs.json`: the v07 package defaults on the engine's 53 keys, the phased patch (ramp 4, floor 75) and the historical planning estimate.
  - `expected.json`: 69 figures. They are the design's annual table plus the 24- and 60-month, trough and phased figures, each with the decimals its source shows.
  - `README.md`.
- **`src/lib/plan/reference.ts`:**
  - `parseReference` checks the id, engine version, dated version, inputs, phased patch and estimate.
  - `referenceFigures` runs the legacy definitions: `network()` and its phased variant.
  - `tolerance` is 1e-6 K, or half the last digit the source shows.
  - `referencePlan` builds the clone-ready plan: legacy aggregate budget, costs paid in month, one equity event at the legacy raise, and the Reference and Phased activation scenarios.
- **`legacyEstimate`:** added to the plan inputs, for comparison only.
- **Tests** (`reference.test.ts`):
  - With `PLAN_REFERENCE_PACKAGE` set, all 69 figures match, and the reference plan's monthly revenue, central cost and raise equal `network()`.
  - Without it, those tests skip and say why.
  - The package checks and figure coverage always run on the synthetic fixture.
- **Upload:** `scripts/plan-reference-upload.mts` (`npm run plan:reference-upload -- <inputs.json> [--check]`) stores the locked plan `reference` once. On Azurite, a second upload was refused ("already uploaded and cannot be replaced"), and `store.test.ts` covers the same. It prints no figures.
- **Grep check:** no reference value appears in the staged changes.
- **Not done:** the upload to production storage. It waits for Ralph's go-ahead.
