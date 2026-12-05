# Task 031: Share invitation and opt-out

**Phase:** 3 (Share with a colleague)
**Status:** done
**Estimated:** 3 hours
**Dependencies:** 002, 030
**Tags:** api, email, forms

## Goal

Each person added through share gets their invitation by SendGrid, with a working one-click opt-out.

## Context

FR-15 and FR-16. The only email this phase sends to investors.

## Steps

1. The invitation from the sender in the spec's assumption, Reply-To the same: names the sharer, includes the note, the personal link and the code, and "Don't email me about this".
2. Text from the share invitation template in the material editor, with a plain default in code. Voice rules apply.
3. `/email/opt-out?t=<signed token>`: one click, no sign-in, sets `emailOptOut` and logs `email.opted_out`. A short confirmation page, `noindex`.
4. Every site send in this phase checks `emailOptOut`; the links export flags opted-out members.
5. Checks and a real send to a test address: the link works, the opt-out works, a second share to the same address sends nothing.
6. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/opt-out.ts`
- `src/app/email/opt-out/page.tsx`
- Invitation sender in `src/lib/market/share.ts`
- Change to `links-csv.ts`

## Acceptance criteria

- [ ] The invitation arrives with a working personal link. (UAT: a real send to Ralph's address on the preview.)
- [x] The opt-out link works without signing in and stops later sends.
- [x] No address or key in logs.

## Notes

Spec references: FR-15, FR-16, NFR-01, NFR-07. Reuse the SendGrid setup in `src/lib/investor-overview.ts`.

## As built

- The invitation (`sendInvitation` in `share.ts`) goes from `INVESTOR_FROM_EMAIL` with Reply-To the same. When SendGrid refuses that sender (400 or 403), it goes from `SENDGRID_FROM_EMAIL` with Reply-To `INVESTOR_FROM_EMAIL`, and the `email.sent` entry on the recipient says "Sent from the fallback sender" for the morning report. Without SendGrid settings nothing is sent and the member is still added.
- The text is the "Share invitation" material when Ralph writes one, with `{recipient}`, `{sharer}`, `{note}`, `{link}`, `{code}` and `{site}` filled in; otherwise a plain default in code. Plain text plus an HTML part with the links clickable. Links use the host the request came to when it is the site, an SWA preview or local dev, so a preview sends preview links; any other Host falls back to the configured site.
- `src/lib/market/opt-out.ts`: the token is the contact ID plus an HMAC under `INVESTOR_SESSION_SECRET`; it does not expire. `/email/opt-out?t=` shows a button, so a link scanner opening the page changes nothing; `POST /api/email/opt-out` does the opt-out, logs `email.opted_out` once and audits it. The email carries `List-Unsubscribe` and `List-Unsubscribe-Post`, so a mail client's one-click unsubscribe works too. Both paths are `noindex`, `no-referrer`, and out of Clarity and the site assistant.
- The links export gains a "No email" column on raise campaigns (or whenever someone opted out), marked "yes" for opted-out members.
- No address or key is logged by these routes. Known gap, recorded for task 090: Application Insights request collection, when it runs, records request URLs, which include the key in `/i/<key>` and `/brief/<key>` (the latter since phase 2). Application Insights 3.x has no telemetry processor to redact them; the fix is a span processor in the OpenTelemetry setup.
- Checks: share and opt-out run end to end on the emulator with a fake sender (2 more, 36 in all). The opt-out page and button were exercised in the browser.
