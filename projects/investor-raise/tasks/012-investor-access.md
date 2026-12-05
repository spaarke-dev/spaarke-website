# Task 012: Investor access

**Phase:** 1 (Foundations)
**Status:** done
**Estimated:** 4 hours
**Dependencies:** 001, 002, 010
**Tags:** nextjs, api, security, forms

## Goal

A member's personal link signs them in on that browser, the email-and-code form works, and nothing about the pages is public.

## Context

FR-01 to FR-05, owner decision 7, and the link-token clarification: links carry the random key, never the sequential code.

## Steps

1. `src/lib/market/investor-access.ts`: key to member through `PrivateBriefs` and the label index (spike finding); the open-campaign check; sign and verify the `inv_s` cookie (HMAC-SHA256, `INVESTOR_SESSION_SECRET`, 90 days, renewed on each visit, HttpOnly, Secure, SameSite=Lax).
2. `src/app/i/[key]/route.ts`: check the key, set the cookie, log `investor.visit` (once a day), and redirect to `/investor`. An unknown, switched-off or closed key redirects to `/investor` with no session and logs nothing.
3. `POST /api/investor/access`: email and code, normalized; must match one member of an open raise campaign; rate limiter and reCAPTCHA; one neutral failure message.
4. A placeholder `/investor` that shows the form without a session and "Prepared for <first name>" with a session.
5. FR-05: `noindex, nofollow` and `Referrer-Policy: no-referrer` on `/i/*`, `/investor`, `/api/investor/*`, `/mcp/i/*`; excluded from the sitemap, `robots.txt` listings and `llms*.txt`; Clarity not loaded on these paths.
6. Links export (phase 2 FR-05): for a raise campaign, the personal link as the first column.
7. Checks: sign and verify, expiry and renewal, removed member, closed campaign, wrong pair, right code with wrong email, the redirect, the headers.
8. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/investor-access.ts`
- `src/app/i/[key]/route.ts`
- `src/app/investor/page.tsx` (placeholder)
- `src/app/api/investor/access/route.ts`
- Changes to `src/app/sitemap.ts`, the Clarity loader, `links-csv.ts`
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [x] An exported link opens `/investor` signed in, with the key gone from the address bar.
- [x] A guessed key or a code in the link signs no one in.
- [x] The headers are set and the paths are absent from the sitemap and `llms*.txt`.
- [x] No key appears in any log line.

## Notes

Use `siteUrl()` for absolute redirects (PR 153). Spec references: FR-01 to FR-05, NFR-01, NFR-05.

## As built

- `src/lib/market/investor-access.ts`: `accessForKey` (brief row via `briefRowForKey`, the label index, an open raise campaign, a live member whose stored key hash matches, a live contact), `accessForSession`, `accessForCode`, `logVisit` (sourceId per member per UTC day), `firstName`.
- The `inv_s` cookie is sealed with AES-256-GCM under a key derived from `INVESTOR_SESSION_SECRET`, instead of a plain HMAC: GCM authenticates the same way and also hides the campaign, the member and the key, which the cookie has to carry so every use can check that the key is still on. HttpOnly, Secure, SameSite=Lax, path /, 90 days.
- Renewal: `/investor` mounts `SessionRenew`, which posts to `/api/investor/session`; that reseals the cookie and logs the day's visit. A server component cannot set cookies, so the page cannot renew it itself. `DELETE` on the same route signs out on that browser.
- `/i/[key]` answers 303 with a relative `Location`, so the redirect stays on the host that served the link (a preview environment during UAT), rather than `siteUrl()`, which would send a preview visitor to production without their cookie.
- Codes are matched as typed, upper case and lower case; a mixed-case prefix must be typed in its own case.
- A raise campaign's coded members get brief rows (keys) as soon as they are coded, with empty text: `fill` in `campaign-brief.ts` no longer waits for brief text on a raise campaign.
- FR-05: headers in `next.config.ts` and `staticwebapp.config.json`; `metadata.robots` on the page; `ClarityScript` is now a client component that skips `/investor` and `/i/`. Sitemap, robots and `llms.txt` already left these paths out; the checks hold that.
- The placeholder page shows the form, or "Prepared for <first name>". Task 020 builds the page.
- No key, email or code is logged: telemetry gets only `investor.access_ok` and `investor.access_failed`.
- 8 more checks, 22 in all.
