# Task 002: Twilio account and Messaging Service

**Phase:** 0 (Decisions and setup)
**Status:** completed
**Estimated:** 1 hour (owner; Claude can drive the Console in the owner's Chrome)
**Dependencies:** none
**Tags:** config, deploy

## Goal

The Twilio account is paid, the toll-free number sits in a Messaging Service
named "Spaarke meeting links" with Advanced Opt-Out and the FR-11 HELP text,
and messaging is limited to the US and Canada (spec FR-01).

## Context

The account is still a trial. A trial account cannot complete Toll-Free
Verification or text unverified phones, so the upgrade comes first. The
plan set the webhook URL in task 041; it was set here instead (see
Progress), which is safe because the route answers 404 until `SMS_MODE` is
set.

## Steps

1. Owner upgrades the account to paid in the Twilio Console (billing is the
   owner's step; Claude does not enter payment details).
2. Messaging > Services > Create: "Spaarke meeting links", use case
   "Customer care" or the closest match. Add the toll-free number to its
   sender pool.
3. In the service: Opt-Out Management > Advanced Opt-Out on. Set the HELP
   reply to `HELP_REPLY` in `src/lib/sms/messages.ts`, character for
   character. Leave STOP and START on Twilio's defaults (toll-free STOP
   replies cannot be changed). Advanced Opt-Out can only be switched off by
   Twilio support: the owner turns it on knowingly.
4. In the service's Integration, leave incoming messages on "Defer to
   sender's webhook" for now, and confirm the number's own webhook is empty.
5. Messaging > Settings > Geo permissions: US and Canada only.
6. Check the Toll-Free Verification status and record it in
   current-task.md.
7. Update TASK-INDEX.md: mark this task complete.

## Expected Outputs

- Twilio configuration (no files; nothing is committed)
- `projects/text-to-meet/current-task.md`: verification status

## Acceptance Criteria

- [x] Account is paid
- [x] Messaging Service exists with the number, Advanced Opt-Out on, HELP
      text identical to `HELP_REPLY`
- [x] Geo permissions allow only the US and Canada
- [x] No webhook URL set yet (set early on purpose; see Progress)

## Notes

The owner signs in to Twilio in their own Chrome; sign-in fails in the
built-in browser pane. Never write the SIDs or the number into the repo.

### Progress (2026-11-29)

Done in the owner's Chrome, with the owner's go-ahead:

- Toll-Free Verification: the number's Regulatory Information tab shows
  "Approved on 2026-11-27" (step 6).
- Messaging Service "Spaarke meeting links" created. The Console has no
  "Customer care" use case; "Engage in a discussion" is the closest. The
  toll-free number is its only sender. 10DLC registration skipped: it is for
  local numbers.
- Step 4 changed on purpose: incoming messages are set to "Send a webhook",
  POST, `https://www.spaarke.com/api/sms/inbound`, now rather than in task
  041. The number had been forwarding texts to Twilio's demo reply URL; the
  site answers 404 while `SMS_MODE` is unset, so no one gets a reply until
  go-live. The URL matches `SMS_WEBHOOK_URL` exactly (checked by the
  website-MEET-SMS session too).
- Advanced Opt-Out turned on (one-way; owner approved). The HELP and INFO
  reply is `HELP_REPLY`, compared character for character before saving
  (162 characters). STOP and START keep Twilio's standard replies.
- Geo permissions: 2 of 237 countries on, the US and Canada. No change.
- Left: step 1, the upgrade to a paid account (the owner's billing step).
  The Console still shows the trial balance.

### Done (2026-12-03)

The owner upgraded the account to paid; the Console no longer shows the
trial balance.
