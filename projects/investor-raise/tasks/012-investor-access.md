# Task 012: Investor access

**Phase:** 1 (Foundations)
**Status:** not-started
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

- [ ] An exported link opens `/investor` signed in, with the key gone from the address bar.
- [ ] A guessed key or a code in the link signs no one in.
- [ ] The headers are set and the paths are absent from the sitemap and `llms*.txt`.
- [ ] No key appears in any log line.

## Notes

Use `siteUrl()` for absolute redirects (PR 153). Spec references: FR-01 to FR-05, NFR-01, NFR-05.
