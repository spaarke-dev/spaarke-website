# Task 041: Go live

**Phase:** 4 (Ship and go live)
**Status:** completed
**Estimated:** 2 hours (with the owner's phone)
**Dependencies:** 040, 002, 003, 004
**Tags:** deploy, azure, swa, testing

## Goal

A MEET text from a real phone gets one reply whose link opens `/meet` with
the welcome line, and success criteria 3 to 7 in the spec are ticked.

## Context

The only task that waits on outside approvals: the number must be Verified
(task 002) and counsel must have approved the Compliance section (task 004).
Test texts and bookings are production data, so the owner sends them.

## Steps

1. Confirm in the Twilio Console that the number is Verified and the
   account is paid; confirm counsel's checklist is ticked in spec.md.
2. Put the secrets in Key Vault and every app setting except `SMS_MODE` on
   `swa-spaarke-website`, as in `docs/text-to-meet.md`. In Twilio, set the
   Messaging Service's incoming webhook to exactly the `SMS_WEBHOOK_URL`
   value, HTTP POST. The route still answers 404, so nothing replies yet.
3. Set `SMS_MODE=twilio`; wait about 3 minutes for the site to pick it up.
   The "Prefer to text?" line appears on /meet at the same time.
4. Owner texts MEET from their phone. Expect one reply worded as in FR-07.
   Check App Insights for `sms.received` and `sms.replied`, and no
   `sms.bad_signature`. If the signature fails, compare the URL Twilio shows
   in its request log with `SMS_WEBHOOK_URL`.
5. Owner opens the link: the welcome line shows, `c` leaves the address bar,
   the conversation shows `opened`.
6. Owner books a test meeting through the link with an address other than
   the host's: the booking row has `smsConversationId`, the conversation
   shows `booked`, the team email has the "Came from a text" line. Cancel
   the test meeting.
7. Owner texts HELP (one reply, the FR-11 text), STOP (only Twilio's reply),
   MEET (no reply), START, MEET (a reply again).
8. Search the tables, App Insights, and the team email for the test
   number's digits: none found.
9. Tick success criteria 3 to 7 in spec.md; record the results in
   `notes/go-live.md`.
10. Update TASK-INDEX.md, current-task.md, and the `text-to-meet-sms` memory.

## Expected Outputs

- SWA setting `SMS_MODE=twilio`; Twilio webhook set
- `projects/text-to-meet/notes/go-live.md`
- `projects/text-to-meet/spec.md`: criteria ticked

## Acceptance Criteria

- [x] One reply per MEET; none after STOP; HELP answered once
- [x] Booking through the link is linked in both tables
- [x] No readable number anywhere

## Notes

Rollback: unset `SMS_MODE` (route returns 404) and clear the Twilio webhook.
Twilio still answers STOP and HELP itself, as the terms promise.

### Progress (2026-12-03)

Live: `SMS_MODE=twilio` set at 21:31 UTC; the /meet line showed at 21:36.
The owner's MEET, link, booking, cancel, STOP, START, and MEET all behaved
as specified, and the booking is linked in both tables. Details in
[notes/go-live.md](../notes/go-live.md).

### Done (2026-12-04)

HELP reached the site as `handled_by_twilio` and Twilio sent the custom
text. The team email has the "Came from a text" line and no phone digits.
MEET while opted out was not sent live; `sms:check` covers it. Spec criteria
5 and 7 ticked.
