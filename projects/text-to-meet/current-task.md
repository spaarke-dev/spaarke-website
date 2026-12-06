# Current task: Text to Meet

> Context recovery. A session picking this up cold reads this file first,
> then [tasks/TASK-INDEX.md](tasks/TASK-INDEX.md).

## Quick Recovery

| Field | Value |
|-------|-------|
| **Task** | None. The project closed on 2026-12-06 (task 090) |
| **Status** | Live since 2026-12-03 (`SMS_MODE=twilio`); all eight success criteria ticked |
| **Open** | Task 042 (the next postcard's link and code) waits for a print date |
| **Rollback** | Delete the `SMS_MODE` setting; the route answers 404 |

## Last completed

2026-12-06: task 090 complete, and the project is closed. The owner signed
off the spec (task 001: no phone number for the team, no placement codes for
now). Lighthouse and page checks are in `notes/wrap-up.md`, lessons in
`notes/lessons-learned.md`.

2026-12-04: task 041 complete. HELP and the team email checked; spec
criteria 5 and 7 ticked. The owner dropped the idea of booking and
cancellation texts: the emails are enough.

2026-12-03: Text MEET is live. The owner's test (MEET, link, booking,
cancel, STOP, START, MEET) passed; results in `notes/go-live.md`.

2026-11-29: the number is Verified (approved 2026-11-27). Messaging Service
"Spaarke meeting links" set up with the number, the webhook to the site,
Advanced Opt-Out, and the HELP text; geo permissions are the US and Canada
only (task 002, all but the paid upgrade).

Task 043: the daily retention purge, run from the reminder schedule
(branch `feat/text-to-meet-retention`). 193 offline cases pass, and 11
against Azurite.

2026-11-23: counsel approved the Compliance section as drafted (task 004).
Task 003 done except the Twilio auth token: the two site secrets are in Key
Vault and six SMS settings are on the static web app, `SMS_MODE` still
unset. Task 043 (retention cleanup) added.

Task 040: PR #178 merged and deployed. On spaarke.com the inbound route
answers 404, `/meet` shows no text line, a junk `c` renders the normal page,
and `/sms` is unchanged.

Task 032: the "Prefer to text?" line on /meet (shown only with a full SMS
configuration), `docs/text-to-meet.md`, and the SMS settings in
`.env.local.example`. Phase 3 complete; 177 offline cases pass.

Task 031: a booking through a text link carries `source: sms` and
`smsConversationId`, the conversation is marked `booked`, and the team email
says "Came from a text (MEET, <code>)". A bad token never blocks a booking,
and all 176 offline cases pass.

Task 030: `/meet?c=` verifies the token, records the open, shows the
welcome line in Graph and Bookings mode, drops `c`, and sends `Meeting Link
Opened`. `MeetBookingFlow` has an `smsToken` prop, not yet sent (task 031).
159 offline cases pass.

Task 022: site-wide caps, cap alert email, in-memory guard, and
`sms:check --server` against Azurite (166 pass). Phase 2 complete.

Task 021: `POST /api/sms/inbound`, `src/lib/sms/inbound.ts`, `replies.ts`.
Per-sender limits done here; 144 offline cases pass; build passes.

Task 020: `src/lib/sms/store.ts`, checked against the dev mock (17 cases in
`npm run sms:check`, 116 in all). Real Table Storage is not yet exercised.

Task 012: `npm run sms:check`, 99 offline cases, all pass. `NUDGE_REPLY`
added to `messages.ts` early so the check covers it.

Task 011: `createSmsToken`, `verifySmsToken`, `newConversationId` in
`src/lib/meet/tokens.ts`; `normalizeE164` and `phoneHash` in
`src/lib/sms/phone-hash.ts`. Token is 42 characters; the MEET reply is 216.

Task 010: `src/lib/sms/config.ts`, `twilio-signature.ts`, `keywords.ts`.
Decision recorded in the task file: a stop word anywhere in a message wins
over MEET (FR-08), flagged for counsel.

## Outside approvals

| Item | State |
|---|---|
| Toll-Free Verification | Approved 2026-11-27 |
| Twilio account | Paid since 2026-12-03 |
| Counsel review of the Compliance section | Approved as drafted, 2026-11-23 (task 004) |

## Standing rules

- The repo is public: no phone number, SID, token, or secret in any file.
- Any change to a text in `src/lib/sms/messages.ts` must match the
  verification submission and the `/sms` page.
- No em or en dashes and US spelling in reader-facing copy; run
  `npm run voice:lint -- <file>`.
- Test texts and test bookings in production are made by the owner.
- Don't push to main, force push, or skip hooks.
