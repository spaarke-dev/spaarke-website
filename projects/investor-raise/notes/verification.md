# Verification

Evidence for the spec's success criteria (task 090), 2026-12-05. No investor data here: the local runs used made-up contacts in Azurite.

"Local" means the checks against Azurite and the dev server. "UAT" means the pull request's preview environment, which needs the real settings (SendGrid, Foundry, the investor sender) and Ralph.

| # | Criterion | Local evidence | Still to do at UAT |
|---|---|---|---|
| 1 | An exported link opens the right page in one click; a return a week later needs nothing | `investor:check`: key, session (90 days, renewed), redirect off `/i/<key>`, the links CSV. Browser: the seed member's link opens their page. | A test member on desktop and on a phone. |
| 2 | Guessing does not work | `investor:check`: unknown key, a code in the link, a wrong email-and-code pair, a closed campaign, a switched-off key. A made-up connector key gets the public tools only. | A manual try on the preview. |
| 3 | Each stage completes from its event, out of order where it can | `investor:check` covers every trigger, marks and undo, out-of-order completion, and the pipeline counts against the timelines. Browser: the rail and the pipeline agree for the seed members. | Walk a test member through all nine stages. |
| 4 | A share creates a coded Referred member and one invitation; a repeat sends nothing | `investor:check`: share outcomes, the daily cap, the opt-out link, invitation text. | A share to Ralph's own address; open the invitation link. |
| 5 | The chat answers with citations, refuses what is Ralph's, saves the turn | `investor:check`: investor-mode prompt, citations, transcripts, limits, purge. Eval set and runner written (`npm run investor:eval -- <campaign>`). The chat is off locally (no Foundry keys). | Write the material, run the eval on the preview's settings, then a test conversation with `INVESTOR_CHAT_ENABLED=true` on the preview only. |
| 6 | The personal connector reads the material in Claude; use shows on the contact | `investor:check` through the MCP client: tools for a good key, public tools for bad and closed keys, `investor.connector` once a day. Live call to the dev server: five tools for the seed key, four for a made-up one. `mcp:check` unchanged. | Add the preview's `/mcp/i/<key>` to Claude as a custom connector and ask about the round. |
| 7 | The five alert events each send one email; the morning report lists the rest | `investor:check` with a stand-in sender: five events, five emails, none on a repeat within the hour; the report digest, the shared section without names, the named investor report. | Set `INVESTOR_ALERT_TO`, trigger each event as a test member, then run the report route once. UAT 2026-12-06: the fit and more-information alerts arrived (owner confirmed); call, share and not-now still to try. |
| 8 | A material edit shows on the page and in the chat without a deploy | `investor:check`: save, history and undo; the page reads the material per request. | An edit on a test campaign, seen on the page and in a chat answer. |
| 9 | No investor data in the repo, logs or telemetry | Privacy search of every added line on the branch (129 files): no real email address, no key-shaped token, no amount or term, no seed link. The only person name is a made-up one in a check. Telemetry: custom events carry no names, questions or keys; `src/lib/telemetry-redact.ts` blanks key-shaped tokens in every span's URL and name, checked on a real SDK span (`/i/[key]`, `/mcp/i/[key]`, the table row key). | Search a day of Application Insights on the preview for a test key. |
| 10 | A shared inbox's link gives each person their own access (FR-27, task 052) | `investor:check`: the claim (two hours, never a session or connector tools), same-organization link by email, another organization waits for approval and alerts once, approve and decline, personal and shared addresses refused, five a day, pipeline counts. Preview: the `contact@demo.spaarke.com` test member's link sets only the claim and shows only the request form. | Submit the form from that link with a spaarke.com address (link by email), and from the `uat-other-firm.test` inbox's link (approval on the campaign page). |
| 11 | Sign-in links, another device and access requests (FR-28 to FR-30, task 054) | `investor:check`: member link and repeat window, invited-firm join and alert, unknown note once a day with nothing stored, request with firm and note, approval, the ten-person cap, the person-only alert. | On the preview: ask for a link as the test investor and as an unknown address; request access from another address; approve it on the campaign page; scan the QR code with a phone. |

## Page checks

- `/investor`, `/mcp/i/<key>`, `/email/opt-out`: `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (local dev server). The page also carries a robots meta tag.
- On the preview (Azure), the pages `/investor` and `/email/opt-out` answer `Cache-Control: no-store, private` but without the robots and referrer headers: Azure drops both the `staticwebapp.config.json` route headers and the middleware's for Next pages. The pages' `<meta name="robots" content="noindex, nofollow, nocache">` and `<meta name="referrer" content="no-referrer">` carry the same rules. `/i/<key>` and the investor API routes set the headers themselves and keep them.
- axe (WCAG 2.1 A and AA, best practice) on `/investor` and the raise campaign page: no findings inside `<main>` after moving the deck card off `<aside>`. Two findings remain in the site's shared header and announcement bar (the audience toggle's contrast, the announcement link outside a landmark); they are on every page and outside this project.
- 375 px: the investor page and the campaign page do not overflow; the member table scrolls in its own box.
- Lighthouse: not run locally (no Lighthouse in the project). Run it on the preview's `/investor` with a test member.

## Suites

`investor:check` 52, `market:check` 84, `meet:check` 30, `mcp:check` all, `sms:check` 193, typecheck and lint clean.
