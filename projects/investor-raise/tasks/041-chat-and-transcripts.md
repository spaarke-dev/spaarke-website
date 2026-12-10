# Task 041: Chat on the page and transcripts

**Phase:** 4 (Chat and connector)
**Status:** done
**Estimated:** 4 hours
**Dependencies:** 040
**Tags:** nextjs, react, storage, api

## Goal

Investors chat on their page, and each question and answer is saved on their contact.

## Context

FR-18 and owner decision 3. The article assistant's privacy promise stays untouched.

## Steps

1. The chat panel on the page with suggested questions from the material and the line above the input saying Ralph sees the questions.
2. `POST /api/investor/chat`: session required; investor mode; 40 questions per member per day plus the existing spend ceiling.
3. `MaInvestorChat` (partition contact ID): question, answer, citations, whether it was answerable, time. Never written to `InsightsConversations`.
4. `investor.chat` on the contact timeline: the question, with the answer expandable.
5. The purge: transcripts for campaigns closed more than 12 months ago, added to the existing daily job.
6. The weekly list of unanswerable questions, for the morning report (task 051 shows it).
7. Checks: limits, the table used, the purge with canned dates; browser: a question appears on the contact within a minute.
8. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/investor-chat-log.ts`
- `src/app/api/investor/chat/route.ts`
- `src/components/investor/ChatPanel.tsx`
- Purge added to the daily job
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [ ] A question asked on the page shows on the contact within a minute. (At UAT: the save path is checked in `investor:check`; the live run needs Foundry.)
- [x] The line about Ralph seeing questions is visible before the first question.
- [x] Nothing reaches `InsightsConversations`.

## Notes

Spec references: FR-18, NFR-01, NFR-05. Do not turn the chat on for real investors until task 042 is ready to merge.

## As built

- `ChatPanel.tsx` (Sparkle icon top left, suggested questions, the "Ralph sees your questions" line above the input, citation chips, a booking button on a handoff) in the `#ask` section.
- `POST /api/investor/chat`: off unless `INVESTOR_CHAT_ENABLED=true`; session, 1000-character question, 8 turns of history, the shared spend ceiling, 40 a day per member. JSON reply rather than a stream (the platform buffers streams). Telemetry carries no question text.
- `MaInvestorChat` (partition contact ID) via `src/lib/market/investor-chat-log.ts`; an `investor.chat` activity with the question and the answer (folds open on the contact page). Nothing is written to `InsightsConversations`.
- Purge: 12 months after a campaign closes, swept on a sample of writes and from the daily report (task 051).
- `unanswerableSince` feeds the morning report (task 051).
- Checked locally: with the flag off the page has no `#ask` section and the route answers 503. `investor:check` covers the save, the daily count, the handoff list and the purge with canned dates.
- At UAT: set `INVESTOR_CHAT_ENABLED=true` on the preview environment only, ask a question, and see it on the contact. Keep it off in production until the task 042 privacy section is ready to merge.
