# Task 033: Internal dashboard

**Phase:** 3 - Intelligence
**Status:** built and verified locally (2026-12-09)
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

- [x] Every engagement appears once, in the right stage and type.
- [x] Activity shows counts and topics only.
- [x] The summary uses dashboard records only and shows on the dashboard.
- [x] Non-staff get 404; `engagement:check` passes.

## Outcome (2026-12-09)

- Page `/admin/engagements`, in the admin nav beside Investor material: staff with the investor role only (`requireAdmin`, then `canSeeInvestor` or `notFound()`, before any read).
- Data: `src/lib/engagement/dashboard.ts`. Stages Invited, Active, Fit answered, Diligence, Meeting, the furthest any member came. Sources are the existing records only: campaign members and engagements, fit answers through `scoreFit`, contact activities, chat topics, lab counts (`scenarioUse` in the store: counts, no inputs), calendars, access requests, draft material, due follow-ups.
- Chat topics: the chat route now stores topic ids with each exchange (`what-if:<lever>`, `reading:<kind>`, `refused`, `ralph`, `material`, `general`), whitelisted by `chatTopics`. Older exchanges have none and count as General. The dashboard reads ids, never questions or answers.
- "Since you last looked": a sync row per staff user; a reload within the hour keeps the same window; first visit 7 days, never more than 30.
- Summary: `src/lib/engagement/dashboard-summary.ts`, written from `summaryFacts` (engagement names, stages, counts, topic labels; no person names or emails), cached 30 minutes by the facts, under the assistant's daily spend ceiling; the page shows a plain note if it is unavailable.
- Fit and interest table sorts by link (latest activity, fit score, visit days, questions, lab use, stage).
- Also in this change, at Ralph's request: the lab's model menu is now a styled listbox (numbered models with their descriptions, check on the current one, aligned left margin, full keyboard support) instead of the native select.
- Checks: 93 checks plus 43 scenario tests pass. Verified locally with a real summary, at 375 px and at desktop width.
