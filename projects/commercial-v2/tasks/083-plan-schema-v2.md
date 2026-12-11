# Task 083: Plan record schema v2 and seeding from v5 sets

**Phase:** 5D, BP-01 commercial mode
**Status:** done (2026-12-11)
**Estimated:** 1.5 days
**Dependencies:** 076
**Tags:** typescript, storage

## Goal

BP-01 plans gain a commercial section as a versioned record schema; legacy plans and the reference are unchanged (FR-78).

## Steps

1. Add a commercial plan section (fees, cost lines, billing terms, funding mode) to the plan record as schema v2.
2. Seed v5 plans from an approved v5 set; legacy plans keep their engine; compare and sensitivities refuse mixed engines.
3. The plan engine runs the v5 kernel for v5 plans.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/types.ts`
- `src/lib/plan/seeding.ts`
- `src/lib/plan/engine.ts`

## Acceptance Criteria

- [x] Legacy plans load and calculate unchanged.
- [x] A v5 plan seeds from a v5 set.
- [x] Mixed-engine comparisons are refused.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Schema v2** (`types.ts`): `PlanInputs` is now a union of two modes.
  - Legacy mode (schema 1): unchanged.
  - Commercial mode (schema 2, contract C7): the v5 drivers plus a `commercial` section holding pricing, fee components, cost lines, floors and the funding choice.
  - `SECTION_KEYS` lists the flat v5 keys the section holds, so each term lives in one place.
  - The later schedules read only the drivers both modes share.
- **Adapters:** `toTerms(section)` and `sectionFromInvestor(inputs)` sit in `scenario/commercial/terms.ts`, beside `toTermsFromInvestor`.
- **Section edits** (`plan/commercial.ts`):
  - Scenario patches reach the section through `patchSection`.
  - Catalog amounts are ignored in the relative basis, as the investor lab ignores them.
  - A change of pricing basis, billing terms or dedicated capacity is refused with the key named.
  - Sensitivities run the investor-v5 cases on the section.
- **Engine** (`network.ts`): `commercialProvider` runs the v5 fee and cost providers on the shared cohort kernel. `providerFor(inputs)` picks the provider from the schema.
  - With annual launches it equals the investor-v5 network month by month: revenue, delivery, collections and EBITDA.
  - A cohort may change its timing only.
  - Cash is collected on earned revenue; billing terms and contract balances come in task 084, and a warning says so meanwhile.
- **Seeding** (`seed.ts`, `seeding.ts`):
  - `seedFromV5Set` builds a commercial-mode plan.
  - `seedPlan` with `engine: "investor-v5"` accepts only an approved v5 set.
  - The funding event follows the set's funding choice (a proposed seed, or the auto-sized raise).
- **Comparisons** (`compare.ts`, `sensitivities.ts`, `results.ts`):
  - Compare, the variance bridge and sensitivities refuse mixed engines.
  - A commercial-mode plan is never bridged to the legacy reference.
  - Saved records and result hashes carry the plan's own operating engine.
- **Validation** (`validate.ts`):
  - Schema 2 is checked: the drivers, the section (duplicate IDs refused, `inFee` false, funding in range) and timing-only cohort overrides.
  - A legacy plan may not carry a section.
- **Publication** (`publication.ts`): the v4 fee and margin keys are published for legacy-mode plans only. Task 086 adds the v5 aggregates.
- **Tests:**
  - `commercial.test.ts` (9): parity with the v5 network (relative and catalog pricing), all checks over 200 variations, mixed-engine refusals, patches and validation.
  - The legacy BP-01 suite passes unchanged (126).
  - check-engagement covers seeding from an approved v5 set on Azurite: 101 pass.
- **Not yet:**
  - The new-plan form does not offer the commercial model.
  - The assumptions view does not edit the section.
  - Both are task 085. No commercial-mode plan exists until then.
