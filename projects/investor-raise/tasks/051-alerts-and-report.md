# Task 051: Alerts and morning report

**Phase:** 5 (What Ralph sees)
**Status:** not-started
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

- [ ] Each of the five events sends one email.
- [ ] A repeat within the hour sends none.
- [ ] The next morning report lists the rest.

## Notes

Spec references: FR-18, FR-26, NFR-01.
