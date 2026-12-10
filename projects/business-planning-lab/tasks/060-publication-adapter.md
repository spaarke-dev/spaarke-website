# Task 060: Investor publication adapter, locked

**Phase:** 4E - Reports and governance
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 059
**Tags:** typescript

## Goal

An allowlisted adapter from an approved plan to an audience-safe publication, locked in this phase (FR-60).

## Steps

1. Allowlist: aggregate metrics and assumptions with disclosures; no names, compensation, member data or internal cash breakdowns.
2. Build the adapter and its tests; the Publish action shows Locked until Ralph approves the publication contract.
3. Investor site unchanged: it keeps reading uploaded assumption sets.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/publication.ts`
- `src/lib/plan/publication.test.ts`

## Acceptance Criteria

- [ ] A test proves no non-allowlisted field passes.
- [ ] No investor route reads plans.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
