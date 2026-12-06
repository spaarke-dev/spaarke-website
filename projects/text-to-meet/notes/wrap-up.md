# Wrap-up checks (task 090)

Run on 2026-12-06 against production (spaarke.com), three days after go-live.
The code checks ran locally on main; Lighthouse and the page checks ran
against the live site.

## Code checks (success criterion 8)

On a fresh install of main (`5036fa4`):

| Check | Result |
|---|---|
| `npm run sms:check` | 193 passed, 0 failed |
| `npm run meet:check` | 30 passed |
| ESLint on the SMS and /meet code (`src/lib/sms`, `src/app/api/sms`, `src/app/sms`, `src/app/api/meet`, `src/lib/meet`, `scripts/check-sms.mts`) | No problems |
| `npm run typecheck` | Clean. A first run on a fresh install fails in `src/lib/corpus.ts` until the generated article index is built (`npm run dev` and the build do that); that is not a fault on main |
| `npm run lint` (whole repo) | 12 errors and 25 warnings, none in this project's files |
| `npm run voice:lint` on this project's changed files | Clean |

The repo-wide lint errors belong to other work on main and are worth a
look on their own.

## Lighthouse

PageSpeed Insights (Lighthouse), one run each. The keyless API had hit its
daily quota, so the runs went through the pagespeed.web.dev page.

| Page | Device | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|---|
| /meet | Mobile | 88 | 96 | 100 | 100 |
| /meet | Desktop | 97 | 97 | 100 | 100 |
| /sms | Mobile | 100 | 92 | 100 | 100 |
| /sms | Desktop | 100 | 96 | 100 | 100 |

What held the scores back:

| Finding | Page | Whose it is |
|---|---|---|
| Link color contrast: the `text-cta-blue` links on the dark section (terms, privacy, the `sms:` link, the opt-in image, /meet, the email address) | /sms | This project. Fixed 2026-12-06: the links use `text-cta-blue-light` (#82A5EB), 8.0:1 on the page background |
| Touch target size: the dismiss button and link in the site-wide announcement bar | Both | The announcement bar, not this project |
| Layout shift 0.231 on mobile (good is under 0.1) | /meet | Most likely the booking calendar filling in after the page renders; the source was not traced |

## Pages on a phone and a desktop

Checked at 375 by 812 (phone) and 1024 wide (desktop) in the built-in
browser:

| Page | Result |
|---|---|
| /meet | Calendar and times render; the "Prefer to text?" line shows with the number and the terms link; no sideways scroll |
| /meet?c=(invalid) | The normal page; `c` is removed from the address bar; no welcome line |
| /sms | Heading, consent statement, and opt-in image render; no broken images; no sideways scroll |
| /privacy | The "Text messages" section is present; no sideways scroll |

No console errors on any of them. A valid link (`/meet?c=` with a real
token) was not opened again: that would add an open to a real conversation.
The owner opened one live on 2026-12-03, with the welcome line (see
[go-live.md](go-live.md)).
