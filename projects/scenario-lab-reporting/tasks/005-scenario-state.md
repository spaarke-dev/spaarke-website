# Task 005: Scenario state: axis selections plus overrides

**Phase:** 0, Library foundations
**Status:** completed
**Estimated:** 3 hours
**Dependencies:** 004
**Tags:** typescript, react, testing

## Goal

A pure scenario-state module resolves `{profile, scenario, investment, overrides}` over a set into engine inputs, and diffs overrides before an axis change.

## Context

Decision T7; spec FR-14.

## Steps

1. Write `resolveInputs(set, state)` and `axisChangeDiff(state, axis, next)`.
2. Store state in work copies, named and shared scenarios (additive fields).
3. Tests: every axis combination validates; a scenario change leaves profile fields untouched.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/state.ts`
- `src/lib/scenario/state.test.ts`

## Acceptance Criteria

- [ ] Resolution is deterministic
- [ ] Override diff lists exactly the fields to be replaced
- [ ] Saved scenarios keep their state after a set revision

## Notes

Done 2026-12-13: pure state module and tests. Persisting state in work copies, named and shared scenarios lands with the lab shell (task 034), which is the first writer of it.

See spec.md and notes/contracts.md.
