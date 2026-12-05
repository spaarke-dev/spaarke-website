# Task 001: Spike

**Phase:** 0 (Spike and setup)
**Status:** done
**Estimated:** 3 hours
**Dependencies:** none
**Tags:** nextjs, azure, storage, api

## Goal

`notes/spike.md` answers the open technical questions, so later tasks build on facts.

## Context

The plan leans on five things the code has not done before. Each answer changes how a later task is built (012, 021, 022, 040, 043).

## Steps

1. Key to member: in the Check tables, code a test member of a test campaign (phase 2 FR-03, FR-04), read its `PrivateBriefs` row by key, and reach the member through the label index. Record the reads and their timings.
2. Personal MCP route: add a throwaway dynamic route `src/app/mcp/i/[key]/route.ts` on a scratch branch, deploy to a preview environment, and confirm SWA routes it while `/mcp` keeps working. Record the `staticwebapp.config.json` change it needs, if any.
3. Video: upload a sample MP4 (about 50 MB, H.264, AAC) to a private test container, mint a 2-hour SAS link, and play and seek it on iOS Safari, Android Chrome and desktop. Record range-request behavior and any needed `Content-Type` or `x-ms-version` setting.
4. Chat content set: measure token size and cache behavior of a second block after the article index in the cached prefix (`src/lib/insights/prompt.ts`), with a placeholder material of about 15,000 words. Record the cost per first question and per cached question against `notes/cost-model.md` in the assistant project.
5. Booking: trace how a `/meet` booking finds or creates the contact and logs `meeting.booked`, and list what `LetsMeetPanel` and `MeetBookingFlow` need to accept a prefilled, locked name and email.
6. Write `notes/spike.md` with one section per question: the answer, the evidence, and what it changes in the plan. Update `plan.md` if anything changes.
7. Remove the throwaway route and test container.
8. Update TASK-INDEX.md.

## Expected outputs

- `projects/investor-raise/notes/spike.md`
- Changes to `plan.md` if a finding moves a task

## Acceptance criteria

- [x] Each of the five questions has an answer with evidence.
- [x] No investor data, keys or test material are committed.
- [x] Throwaway code and containers are removed.

## Notes

Spec references: FR-01, FR-07, FR-09, FR-17, FR-21. Use the Check tables and a preview environment, never live data.

## As built

- `notes/spike.md`: the five answers. No throwaway route or container was needed: the MCP route and phone playback are checked on the project's UAT preview instead, which this project's PR builds.
- Plan unchanged. Additions picked up by later tasks: `briefRowForKey` (012), SAS links in `investor-files.ts` (021), `prefill` and `lockIdentity` on the booking flow (022), Clarity skipped on investor paths and route headers in `staticwebapp.config.json` (012).
