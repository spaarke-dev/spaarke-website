# Task 090: Project wrap-up

**Phase:** 4 (Ship and go live)
**Status:** completed
**Estimated:** 2 hours
**Dependencies:** 041
**Tags:** testing, accessibility, performance

## Goal

Every success criterion in spec.md is ticked, the project record is closed,
and lessons are written down.

## Steps

1. Verify spec success criteria 1 to 8 against `notes/`.
2. Lighthouse on `/meet` and `/sms` (performance, accessibility, SEO, best
   practices); record the scores and anything below the site's usual
   results.
3. Check `/meet`, `/meet?c=<valid>`, `/sms`, and `/privacy` on a phone and a
   desktop.
4. README.md status to "Complete"; plan.md milestones complete.
5. Lessons learned in `notes/lessons-learned.md`.
6. Delete `current-task.md` or mark it closed; update the
   `text-to-meet-sms` memory.
7. Update TASK-INDEX.md: mark this task complete.

## Expected Outputs

- `projects/text-to-meet/README.md`, `plan.md`, `notes/lessons-learned.md`

## Acceptance Criteria

- [x] All eight success criteria ticked
- [x] Lighthouse results recorded
- [x] Project marked complete

### Done (2026-12-06)

All eight success criteria are ticked, with the code checks, Lighthouse
scores, and page checks in [notes/wrap-up.md](../notes/wrap-up.md) and
lessons in [notes/lessons-learned.md](../notes/lessons-learned.md). Two
findings go beyond this project's code: the /sms link color fails contrast
on the dark section (fixed 2026-12-06), and repo-wide lint fails on other files.
