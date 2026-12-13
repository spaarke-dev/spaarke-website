# Task 030: Report definitions R0 to R5 and model mapping

**Phase:** 3, Investor reports
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 015
**Tags:** typescript, testing

## Goal

Reports R0 to R5 registered with their exhibits and evidence models; every `?view=` id maps to one report.

## Context

notes/assessment.md mapping; decision T1.

## Steps

1. Register the six reports.
2. Map the eleven model ids as evidence.
3. Test every model maps once; links from assistant, deck and insights resolve.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/reports/reports.ts`
- tests

## Acceptance Criteria

- [ ] `views-v5.test.ts` still passes
- [ ] Mapping test passes

## Notes

See spec.md and notes/contracts.md.
