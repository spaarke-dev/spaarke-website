# Task 021: Engine 05.03: catalog pricing with target VCP

**Phase:** 2, Engine 05.03
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 020
**Tags:** typescript, testing

## Goal

Quote components with a target VCP that initializes the base fee, or a direct quote; price never changes cost (M5).

## Context

Design pricing rule; commercial-v2 C2.2 amendment.

## Steps

1. Add the target-VCP initialization as an engine function.
2. Fixture: the design's quote sum, VCP and contribution (synthetic values).
3. Test price change leaves every cost unchanged.
4. Amend commercial-v2 C2.2 for the catalog basis.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/commercial/fees.ts`
- tests
- `projects/commercial-v2/notes/contracts.md`

## Acceptance Criteria

- [ ] Fixture passes
- [ ] Relative basis still works

## Notes

See spec.md and notes/contracts.md.
