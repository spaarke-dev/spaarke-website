# Task 054: Sign-in links and access requests

**Phase:** 5 - What Ralph sees
**Status:** done (Ralph to try on the preview)
**Estimated:** 4 hours
**Dependencies:** 030, 052
**Tags:** nextjs, api, forms, storage, email

## Goal

A returning investor never needs the code, moving between computer and phone is one scan or one email, and someone who was forwarded the page can ask for access (spec FR-28 to FR-30).

## Context

UAT feedback, 2026-12-06: "If the user wants to come back to the site with the link or bookmark do they have to reenter their code? How do we make this easy? Also going between computer and phone." And: "If a colleague forwards the investor url to a colleague, there should be a way to request access from the login page." Ralph approved the recommendation; the site's Sign in menu stays as it is for now.

## Steps

1. `src/lib/market/investor-signin.ts`: `emailMeALink` (member, invited firm, anyone else), `requestAccessOpen`, `emailMyLink`, the three message texts, the repeat guard on `MaInvestorAlerts` keyed by the address's hash, and `purgeSigninGuards` (two days, run by the daily investor report).
2. `access-requests.ts`: requests carry `via`, `firm` and `note`, and may have no referrer; `grantAccess` takes how the person came (`shared`, `approved`, `joined`) for the email's opening.
3. `alerts.ts`: a `joined` event, and an alert may name a `person` who is not a contact yet, linking to the campaign's requests.
4. Routes: `/api/investor/link`, `/api/investor/request` (no session; same-site, rate limit, reCAPTCHA, honeypot), `/api/investor/my-link` (session).
5. Sign-in page: "Email me a link" first, the code form under "Have a code from your invitation?", then "Don't have access yet?" (`#request`).
6. Investor page: "Open this page on your phone" in the Share section, with a server-drawn QR code (`qrcode` package) and "Email me my link".
7. Campaign page: sign-in requests show the firm, note and "From the sign-in page".
8. Checks in `scripts/check-investor.mts`; spec FR-28 to FR-30 and the owner clarification row.

## Acceptance Criteria

- [x] The page answers the same for every address; the inbox learns the rest.
- [x] A member gets their link and code; repeats inside ten minutes send nothing.
- [x] A colleague at an invited firm joins and Ralph is alerted; past ten, they wait.
- [x] An unknown address gets the request note once a day; only a hash of it is kept, for two days.
- [x] A request waits with its firm and note; approving sends the link with an approval note.
- [x] The QR code and "Email me my link" are on the page.
- [ ] Ralph tries each path on the preview (UAT).

## Notes

The privacy section in PR 260 now mentions requests from the sign-in page (name, email, firm and note kept with the request for 90 days).
