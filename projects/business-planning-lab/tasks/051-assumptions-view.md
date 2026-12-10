# Task 051: Assumptions view (U2)

**Phase:** 4D - Planning experience
**Status:** not-started
**Estimated:** 1 to 2 days
**Dependencies:** 050
**Tags:** react, tailwind, forms

## Goal

Inputs grouped (general and opening balances, network and fees, central budget, launch and working capital, capex and tax, financing and reserves) with source, units and change status against the parent (FR-61, FR-51).

## Steps

1. Grouped input tables with precise inline editing and validation beside the field.
2. Source column (reference, approved set, plan) and change indicator against the parent version; View changes and Reset group (confirmed).
3. Missing opening balances, fiscal start and accounting policies flagged as required for approval.
4. Link to view the locked reference read-only.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/assumptions/**`

## Acceptance Criteria

- [ ] Every input shows its source and whether it changed.
- [ ] Reset asks for confirmation.
- [ ] Invalid values are refused beside the field.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
