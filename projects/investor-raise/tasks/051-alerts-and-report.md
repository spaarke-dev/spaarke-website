# Task 051: Alerts and morning report

**Phase:** 5 (What Ralph sees)
**Status:** done
**Estimated:** 3 hours
**Dependencies:** 022, 030, 041
**Tags:** api, email

## Goal

Ralph gets one email for each event that needs a reply, and the morning report covers the rest.

## Context

FR-26 and owner decision 4.

## Steps

1. `src/lib/market/alerts.ts`: immediate email for a booked call, a fit answer of "Yes" or "Possibly", a more-info request, a share and "not right now". Names the investor, links to the contact. Same sender and recipient as the morning report.
2. Repeat guard keyed by member, event and hour.
3. Hook each event's write path to the alert.
4. An "Investors" section in `src/lib/reports/daily.ts`: yesterday's visits, plays, views, chat questions and "Not at this level", by investor; weekly, the unanswerable chat questions. Investor names appear only in the email, never in telemetry.
5. Checks with canned events and times; one live test of each alert to Ralph's address.
6. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/alerts.ts`
- Changes to `src/lib/reports/daily.ts` and the event routes
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [x] Each of the five events sends one email. (Checked with a stand-in sender; the live send to Ralph's address is a UAT step.)
- [x] A repeat within the hour sends none.
- [x] The next morning report lists the rest.

## Notes

Spec references: FR-18, FR-26, NFR-01.

## As built

- `src/lib/market/alerts.ts`: `sendInvestorAlert` for call_booked, fit (Yes or Possibly), more_info, share and not_now. To `INVESTOR_ALERT_TO` (falling back to `INVESTOR_FROM_EMAIL`), from `INVESTOR_FROM_EMAIL` with the site sender as fallback. Names the investor, the campaign, the detail and the contact link. Never throws. Telemetry: event and outcome only.
- Repeat guard: a row in `MaInvestorAlerts` per campaign, member, event and UTC hour; a 409 means a repeat. A guard that cannot be written sends anyway.
- Hooked in the fit, more-info, not-now and share routes (only when the action changed something), and in `/api/meet/book` after the booking is logged: the investor's session when they booked from their page, otherwise their email matched to a member of an open raise campaign.
- Decision: the task said the alerts use the morning report's recipient, but that is the shared contact inbox (`CONTACT_EMAIL_TO`), and the spec sends alerts to Ralph's own address. So the shared daily report gets an "Investors" section with counts only (it has never named an investor), and the same job mails a separate investor report, with names, to the alert address. Mondays add the week's handed-off chat questions. The job also runs the transcript purge.
- Fallback-sender sends of the share invitation show in both reports.
- Checks: `investor:check` (44): five events send five emails, repeats within the hour send none, the next hour sends, no recipient skips, a failed send reports failed, booking lookup by email; the report digest, the shared section without names, the named report and the Monday rule. `market:check`, `meet:check`, `mcp:check`, `sms:check` pass.
- At UAT: set `INVESTOR_ALERT_TO` on the preview environment, trigger each event as a test member, and confirm one email each at Ralph's address; run the report route with `dry=1`, then once for real.
