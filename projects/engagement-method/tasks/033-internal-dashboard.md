# Task 033: Internal dashboard

**Phase:** 3 - Intelligence
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 030
**Tags:** admin

## Goal

A staff dashboard in admin (FR-42, detailed 2026-12-09): pipeline, recent activity, to-dos, fit and interest, and a short assistant summary of what changed.

## Steps

1. Pipeline: engagements by stage and type, with counts, from the engagement records.
2. Recent activity: visits, views, lab use and Ask Spaarke topics as counts; no transcripts or figures.
3. To-dos: follow-ups due, material awaiting approval, open investor questions, upcoming meetings.
4. Fit and interest: fit scores and interest signals, sortable.
5. Summary: "what changed since you last looked", written by the assistant from these records only, shown at the top.
6. Staff-only access check and tests; works at 375 px.

## Acceptance Criteria

- [ ] Every engagement appears once, in the right stage and type.
- [ ] Activity shows counts and topics only.
- [ ] The summary uses dashboard records only and shows on the dashboard.
- [ ] Non-staff get 404; `engagement:check` passes.
