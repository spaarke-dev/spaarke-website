# Task 024: Engine 05.03: member alternatives

**Phase:** 2, Engine 05.03
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 020
**Tags:** typescript, testing

## Goal

Internal build alternative, scale crossover and net capability benefit as outputs, inputs defaulting to not entered (M14).

## Context

Design R1 formulas; contract no-overlap rule.

## Steps

1. Add optional inputs and outputs.
2. Crossover only when meaningful and in range.
3. Tests: defaults add nothing to the Capability Dividend; overlap excluded.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/scenario/investor-v5.ts`

## Acceptance Criteria

- [ ] Defaults leave outputs as 05.02
- [ ] Crossover fixture passes

## Notes

See spec.md and notes/contracts.md.
