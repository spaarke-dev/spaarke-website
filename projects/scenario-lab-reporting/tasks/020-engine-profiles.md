# Task 020: Engine 05.03: firm profiles per cohort

**Phase:** 2, Engine 05.03
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 004
**Tags:** typescript, testing

## Goal

investor-v5 runs each cohort with the selected profile's fee and cost providers; one profile per scenario (M4).

## Context

Kernel already accepts per-cohort providers. Shared with BP-01: run plan parity in the same PR.

## Steps

1. Add profile-owned keys to the 05.03 schema and `migrate` from 05.02.
2. Pass profile providers to cohorts in `network()`.
3. Raise `ENGINE_RELEASES` to 05.03.
4. Tests: Medium reproduces 05.02 exactly; legacy and parity unchanged.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/investor-v5.ts`
- `src/lib/scenario/commercial/*`
- `src/lib/scenario/versions.ts`

## Acceptance Criteria

- [ ] Medium = 05.02 outputs
- [ ] `test:scenario`, `test:plan` pass with private packages

## Notes

See spec.md and notes/contracts.md.
