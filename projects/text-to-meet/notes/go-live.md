# Go-live (task 041)

Text MEET went live on 2026-12-03. The owner sent the test texts from their
own phone; the checks below come from App Insights and the storage tables.
No phone number, SID, or token is recorded here: the repo is public.

## Switching on

| Time (UTC) | Step |
|---|---|
| 2026-11-27 | Toll-Free Verification approved |
| 2026-11-29 | Messaging Service, webhook, Advanced Opt-Out, HELP text (task 002) |
| 2026-12-03 | Account upgraded to paid by the owner |
| 2026-12-03 | Owner put the auth token in Key Vault; copied to `TWILIO_AUTH_TOKEN` (32 hex characters, never printed) |
| 21:31 | `SMS_MODE=twilio` set; the app had 45 settings before, 46 after |
| 21:36 | The "Prefer to text?" line showed on /meet |
| 21:38 | An unsigned POST to the webhook answered 403 (`sms.bad_signature`); this was the check, not Twilio |

## Owner's test (2026-12-03, 23:56 to 00:00 UTC)

| Event | Result |
|---|---|
| MEET | `sms.received` and `sms.replied`, classification `meet`. The reply arrived with the link |
| Link opened | `sms.link_opened`, code `none`, first open; a second open logged `first: false` |
| Booking through the link | `sms.booking_linked` and `meet.booked` with `source: sms`; the confirmation email arrived |
| Cancel | `meet.cancelled`; the cancellation email arrived |
| STOP, then START | Both `handled_by_twilio`; the site sent nothing |
| MEET after START | Replied again |
| Errors | No `sms.bad_signature` from Twilio and no exceptions in the test window |

## Tables

- `SmsSenders`: 1 row, keyed by the 32-character phone hash; `optedOut`
  false after START; `meetReplyCount` 2.
- `SmsConversations`: 1 row (the second MEET within 24 hours reused the
  link), status `booked`, placement `none`, opened twice, with the booking ID.
- `MeetingBookings`: the test booking has `source: sms` and
  `smsConversationId`, status `cancelled`.
- `SmsInbound` 4 rows, `SmsCounters` 5 rows.
- No run of 10 or more digits in any SMS table.

## Final checks (2026-12-04)

| Check | Result |
|---|---|
| HELP | `sms.received`, classification `help`, `handled_by_twilio` at 04:29 UTC; the site sent nothing, and the owner got the custom HELP text from Twilio |
| Team email | The booking email reads "Came from a text (MEET, none)" and holds no phone digits; the visitor's email address is the only contact detail |
| MEET while opted out | Not sent as a separate text (the test went STOP, START, MEET). The site's skip is covered by `sms:check`, and Advanced Opt-Out blocks any reply to an opted-out number |

The owner confirmed on 2026-12-04 that MEET, HELP, STOP, and START all
behave as expected.

## Owner feedback

After the test the owner asked for a text when a meeting is booked and when
it is canceled, then dropped the idea the same day: the confirmation and
cancellation emails are enough. The program stays at one reply per text.
