# Task 022: Booking and investor actions

**Phase:** 2 (The investor page)
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 001, 020
**Tags:** nextjs, react, forms, api

## Goal

From the page an investor can book a call with their details filled in, answer the fit question, ask for more information, and say "not right now" or pick up again.

## Context

FR-09, FR-11, FR-12 and the owner's decision that the fit question replaces asking for an amount.

## Steps

1. Booking: reuse `LetsMeetPanel` or `MeetBookingFlow` with the member's name and email filled in and locked (spike finding). The existing path logs `meeting.booked`, which completes stage 3.
2. Fit question: the three answers and an optional note (1,000 characters); `POST /api/investor/fit` logs `investor.fit`; the latest answer counts and each change is logged; "Possibly" shows the booking link at once.
3. More information: a short form (2,000 characters), `POST /api/investor/more-info`, logs `investor.more_info`. Stage 6 completes when Ralph marks it (task 050).
4. Not right now: an optional reason (1,000 characters); sets `notNow` and logs `investor.not_now`. "Pick up again" clears it and logs `investor.resumed`.
5. Phase 2 steps: `step-run.ts` skips members with `notNow`.
6. Checks: each route needs a session, limits apply, repeat requests add nothing, steps skip "not right now".
7. Update TASK-INDEX.md.

## Expected outputs

- `src/app/api/investor/fit/route.ts`, `more-info/route.ts`, `not-now/route.ts`
- Investor action components
- Changes to `src/lib/market/step-run.ts` and the booking components
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [ ] A test booking from the page shows on the contact with its date.
- [ ] The fit answer shows on the contact and can be changed.
- [ ] "Not right now" changes the timeline and stops step follow-ups; "Pick up again" restores both.

## Notes

Spec references: FR-09, FR-11, FR-12, NFR-03.
