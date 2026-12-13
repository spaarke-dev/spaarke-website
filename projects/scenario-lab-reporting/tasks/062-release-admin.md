# Task 062: Propose, stage, approve and roll back (staff UI)

**Phase:** 6, Publication
**Status:** completed
**Estimated:** 4 hours
**Dependencies:** 061
**Tags:** react, api

## Goal

Staff page to propose a release from a set, see affected exhibits and consumers, stage artifacts, approve (Ralph) and roll back.

## Context

M17.

## Steps

1. Admin route and API.
2. Cross-surface comparison before approval.
3. Audit events.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/app/admin/reports/releases/*` (page, server actions, resolver), linked from the reports preview page
- `src/lib/reports/release-admin.ts` and its tests

## Acceptance Criteria

- [x] Only Ralph approves (approvers from PLAN_APPROVERS; others see the controls turned off)
- [x] Audit entries written (release.approve, release.publish, release.rollback; ids only)

## Notes

See spec.md and notes/contracts.md.
