# Investor Raise (Market Access Phase 3): AI Implementation Specification

> **Status**: Accepted by the owner (2026-12-05), with its assumptions
> **Created**: 2026-12-05
> **Source**: `design.md` (2026-12-05, owner decisions 1 to 7) and the owner's answers recorded below
> **Builds on**: `projects/market-access/spec.md` (phase 1) and `projects/market-access-phase-2/spec.md` (phase 2), the Ask the Library assistant (`projects/article-insights-assistant/`) and the `/mcp` connector. FR numbers here are new; earlier ones are written as "phase 1 FR-nn" and "phase 2 FR-nn".

## Executive Summary

Ralph is raising a seed round on a SAFE from about 100 invited angels and small funds. Each investor gets a personal link to a private page that holds the overview, the deck, a welcome video, a chat that answers from the investor material, the round and a booking link, with a timeline of their own steps at the top. They can tell Spaarke whether the round fits, ask for more, say "not right now", or share the opportunity with a colleague, who then gets their own invitation.

Ralph sees each investor's stage, activity, fit answer and chat questions in the admin area, and gets an email for the events that need a reply. This is a third phase of the outreach tool: it adds the investor page, campaign stages, the share flow and an investor mode for the chat and the connector. Nothing about the round, the investors or the material goes in git.

## Scope

### In Scope

**Access**
- A personal link per member, carrying the member's random key, that signs the browser in for 90 days, renewed on each visit.
- An email-and-code form for a new browser or a lapsed session.
- "Prepared for" on the page, with "Not you? Get your own access".

**The investor page**
- One page: progress, video, overview and deck, chat, the round with the fit question, booking, "use your own AI", share.
- Each section shows only when its content exists.
- A disclaimer at the foot of the page and of the round section.

**Stages**
- Campaign stages stored as data, with a fixed list of triggers, seeded from an investor template.
- Admin edits stage names and text, order, and on or off.
- Stage completion derived from the activity log, plus "marked by Ralph".
- The investor timeline, and "Not right now" with "Pick up again".

**Share with a colleague**
- Adds each person to the campaign in the group "Referred", gives them a code and key, and sends their invitation by SendGrid.
- Safeguards and an email opt-out.

**Investor chat**
- The Ask the Library engine with the investor material as a second content set and investor instructions.
- Transcripts saved on the investor's contact, in their own table, with their own privacy section and retention.

**Use your own AI**
- Ask Claude / ChatGPT / Gemini links pointed at the member's brief.
- A personal MCP connector address with one extra tool for the investor material.

**Investor material**
- An admin page for five texts: overview, bio, raise memo, deck text, prepared Q&A.
- The deck PDF and the video uploaded to private storage by a local script; admin shows whether each is present.

**What Ralph sees**
- A stage pipeline on the campaign page, new timeline entries on the contact, immediate alerts and a morning report section.

### Out of Scope
- Investor eligibility. Ralph and counsel review it outside the tool.
- The deal room: documents, data room, signing. Stages 7 to 9 are marked by hand.
- NDA gates and watermarking. Nothing confidential is shared at this stage.
- Sending the first invitations from the site. They go from Ralph's Outlook with the links export (owner decision 2).
- Uploading the deck or the video through the admin area.
- Journeys for campaigns other than the raise. They keep the current member statuses.
- Writing the content itself (overview, deck, bio, memo, Q&A, video, email text, disclaimer). The build does not wait for it.

### Affected Areas
- `src/lib/market/`:
  - new `stages.ts` (stage rows, the template, triggers and completion), `investor-access.ts` (keys, sessions, the email-and-code check), `share.ts`, `investor-material.ts`, `investor-chat-log.ts`, `alerts.ts` and `opt-out.ts`;
  - changes to `types.ts` (activity types, contact opt-out, member "not right now" and "referred by"), `campaigns.ts`, `writers.ts`, `steps.ts` (skip members marked "not right now"), `results.ts` and `campaign-admin.ts`.
- `src/lib/insights/`: an investor mode in `prompt.ts`, `agent.ts` and `guard.ts`; capture for investor turns goes to the new table, never `capture.ts`.
- `src/lib/mcp/`: a personal route and the `read_investor_material` tool in `tools.ts` and `server.ts`; per-key limits in `limits.ts`.
- `src/lib/private-brief.ts`: the brief for a raise member serves the investor material.
- `src/lib/reports/daily.ts`: an investor section.
- `src/app/`:
  - new `i/[key]/route.ts` (sign in and redirect), `investor/` (the page), `api/investor/*` (events, fit, more info, not right now, share, chat, video and deck links, email-and-code), `mcp/i/[key]/route.ts`, `email/opt-out/` (the opt-out link);
  - `admin/campaigns/[slug]/` (pipeline, stages), `admin/investor-material/`, `privacy/page.tsx` (new section).
- `src/components/investor/`: timeline, sections, share form, fit question, chat panel.
- `src/components/admin/`: stage editor, pipeline, material editor, "mark stage" control.
- `scripts/`: `investor-upload.mjs` (deck, video and slides to private storage).
- `.github/workflows/`: the retention purge joins an existing daily job.

## Requirements

### Functional Requirements

**Access**

1. **FR-01 Personal link.** Each raise member's link is `spaarke.com/i/<key>`, where `<key>` is the member's existing random brief key (owner clarification, link token).
   - Opening it checks the key against an active member of an open campaign, sets the session cookie, logs the visit and redirects to `/investor`, so the key does not stay in the address bar.
   - A key that is unknown, switched off, or belongs to a closed campaign shows the email-and-code form with a plain message and logs nothing against anyone.
   - The links export (phase 2 FR-05) gains this link as its first column for raise campaigns.
   - Acceptance: an exported link opens the page with no form; the address bar shows `/investor`; the visit is on the member's timeline.
2. **FR-02 Session.** An HttpOnly, Secure, SameSite=Lax cookie, signed with a server secret, naming the campaign and the member.
   - It lasts 90 days and renews on each visit (owner decision 7).
   - It stops working when the member is removed, the key is switched off or the campaign closes.
   - Acceptance: a return visit within 90 days needs nothing; after the member is removed the next visit shows the form.
3. **FR-03 Email and code.** On `/investor` without a session: a form for email and code.
   - Both must match one member of an open campaign, case-insensitive, after the phase 1 email normalization.
   - It uses the site rate limiter and reCAPTCHA. A failed attempt says only that the pair did not match.
   - Success sets the FR-02 session.
   - Acceptance: a correct pair signs in; a wrong pair, or a right code with another email, does not and does not say which part was wrong.
4. **FR-04 Prepared for.** The page header says "Prepared for <first name>" with "Not you? Get your own access", which opens the share form (FR-14) addressed to the visitor themselves.
   - Acceptance: a forwarded link shows the original person's name, and the link opens the share form.
5. **FR-05 Not indexed.** `/i/*`, `/investor`, `/api/investor/*` and `/mcp/i/*`:
   - send `noindex, nofollow` and `Referrer-Policy: no-referrer`;
   - are left out of the sitemap, `robots.txt` listings, `llms.txt` and every site link;
   - carry no Clarity or other session recording.
   - Acceptance: the sitemap and `llms*.txt` do not contain them; the response headers are set; no Clarity request fires on `/investor`.

**The investor page**

6. **FR-06 Page layout.** `/investor`, for a signed-in member, in this order (revised at UAT, 2026-12-05):
   1. the welcome, a tagline (admin text; the home page's line when empty) and a one-line progress strip (FR-10);
   2. section tags that stay in view, in the order of the sections: Raise, Founder, Brief, Fit, Meet, Share, all one width;
   3. At a glance (Raise): a short admin text on Spaarke and the round's key terms, with the raise memo under "Read the full terms";
   4. Founder: the welcome video (FR-07) and the bio;
   5. Brief: the overview, readable on the page, with the deck to view or download (FR-08);
   6. Fit: the fit question (FR-11) and the request for more information;
   7. Meet: book an intro call (FR-09);
   8. use your own AI (FR-20, FR-21), when the page's chat fills the AI pane;
   9. share with a colleague (FR-14).
   - Ask about Spaarke (FR-17) is a pane on the right, open from the start on a wide screen, folding to a slim tab; on a phone it opens over the page from the bottom bar. With the chat off, the pane holds the links to the visitor's own AI and the connector.
   - A section whose content is missing is left out without a gap or placeholder.
   - The disclaimer text, an admin-edited text like the material, sits at the foot of the page and of the round section.
   - Acceptance: with no material at all the page shows progress, booking and share only; adding each text makes its section appear without a deploy.
7. **FR-07 Video.** When the video blob exists, the page plays it in the browser's own player from a short-lived signed link (owner decision 6).
   - The first play in a session logs `investor.video` on the member.
   - Acceptance: the video plays on desktop and on a phone; its blob address is not public; one play shows once on the timeline.
8. **FR-08 Overview and deck.** The overview text is shown on the page, opened with "Read the overview". The deck opens or downloads from a short-lived signed link.
   - Opening the overview logs `investor.overview`; opening the deck logs `investor.deck`.
   - Acceptance: both log once per session and complete stage 2.
9. **FR-09 Booking.** The `/meet` booking flow on the page, with the member's name and email filled in. A small month calendar with arrows between months, the times beside it, and a 60-day window (`INVESTOR_MEET_WINDOW_DAYS`) where `/meet` keeps its own.
   - A booking logs `meeting.booked` on the contact through the existing path, which completes stage 3 and shows the date.
   - Acceptance: a test booking from the page appears on the contact and on the timeline with its date.

**Stages and the timeline**

10. **FR-10 Timeline.** One line under the welcome with the current phase and its button; "Your path" opens four phases about getting engaged (owner feedback at UAT, 2026-12-05): Review the briefing (first visit, content viewed), Establish fit (fit answered), Schedule a meeting (call booked), Next steps (call held). The closing stages stay Ralph's and are not shown. Each phase is done when its stages are; the stages below still drive the pipeline:
    - a check mark and the date on each completed stage;
    - the current stage highlighted, with its call to action (watch, read, book, answer, ask);
    - later stages lighter;
    - in "not right now", a thank-you, a line saying they are welcome back and a "Pick up again" button in place of the call to action.
    - The current stage is the first stage that is not complete. A later stage completed out of order shows as done; an earlier one stays open.
    - Acceptance: a member who books before watching anything sees stage 3 checked and stage 2 current.
11. **FR-11 Fit question.** In the round section: "Does an investment in this round, at this unit size, fit what you look for?" with "Yes, it fits", "Possibly, I'd like to talk it through", "Not at this level" and an optional note of up to 1,000 characters.
    - Saving logs `investor.fit` with the answer and note, and completes stage 5. The investor can change the answer; the latest counts and each change is logged.
    - "Possibly" shows the booking link straight away.
    - Acceptance: the answer shows on the contact and in the pipeline; changing it updates both.
    - Revised at UAT (2026-12-05): the fit question is step 1 of a three-step card in the Fit section. Step 2, "When would you expect to decide?" (within a month, this quarter, later than that, not sure yet), logs `investor.timing` and shows in the pipeline; no alert. Step 3 is the more-information request (FR-12). Each step saves when the investor moves on, and each can be skipped. Amount and eligibility are not asked.
12. **FR-12 More information and not right now.**
    - "Ask for more information": step 3 of the fit card, "What would help you decide?": any of a call with Ralph, financials, the data room, customer references and a product demo, with an optional note (up to 2,000 characters). One of the two is needed. It logs `investor.more_info` and completes stage 6 when Ralph marks it answered.
    - "Not right now": an optional reason (up to 1,000 characters), logs `investor.not_now` and sets the member's "not right now" flag. "Pick up again" clears it and logs `investor.resumed`. Ralph can set or clear it in the admin area.
    - Phase 2 follow-up steps skip members marked "not right now".
    - Acceptance: setting the flag changes the timeline and stops step follow-ups; clearing it restores both.
13. **FR-13 Stages as data.** Stages are rows on the campaign (owner decision 1).
    - Each stage has: a name, investor-facing text, who it is for (Spaarke or the investor), a trigger, an order and an on or off switch.
    - Triggers, a fixed list: added to campaign, code given, invitation sent, first visit, content viewed (video, overview, deck, chat question or connector use), call booked, call held, fit answered, more info answered, marked by Ralph.
    - The investor template seeds the three Spaarke stages and nine investor stages in `design.md`. It is applied when a campaign is set up as a raise campaign.
    - Admin edits names, text, order and on or off. Triggers cannot be added or changed from admin.
    - Completion is derived from the member's activity log, not stored. "Marked by Ralph" is a `stage.marked` activity, which Ralph can also undo.
    - Calendar "held" (phase 2) completes stage 4; Ralph can also mark it.
    - Acceptance: renaming a stage changes the timeline text without a deploy; turning a stage off hides it from the timeline and the pipeline; the checks prove each trigger completes its stage.

**Share with a colleague**

14. **FR-14 Share form.** A clear "Share with a colleague" button opens a form for up to 5 people, each a name and an email, and an optional note of up to 500 characters.
    - For each person the site:
      - finds or creates the contact through the phase 1 resolution, with investor visibility;
      - adds them to the same campaign, group "Referred", with "referred by" set to the sharer;
      - gives them a code and a key (phase 2 FR-03, FR-04);
      - sends their invitation (FR-15);
      - logs `investor.shared` on the sharer and `investor.invited_by` on the new member.
    - The sharer sees the same confirmation for every address, whether or not an invitation went out, so the form never reveals who is already a member.
    - Acceptance: sharing with a new address creates a coded "Referred" member and one invitation; repeating it adds nothing and sends nothing.
15. **FR-15 Share invitation.** Sent by SendGrid, from the address in the sender assumption, with Reply-To the same address.
    - It names the sharer, includes the sharer's note, the recipient's personal link and code, and a one-click "Don't email me about this" link (FR-16).
    - Its text is an admin-edited template, with a plain default in code until Ralph writes it.
    - Acceptance: the email arrives with a working personal link; the opt-out link works without signing in.
16. **FR-16 Safeguards and opt-out.**
    - No invitation to an address that is already a member of the campaign or has opted out.
    - A sharer can add at most 10 people a day; the form uses the site rate limiter and reCAPTCHA.
    - The opt-out link sets a new `emailOptOut` flag on the contact and logs it. Ralph can set or clear the flag. Opted-out contacts are skipped by every send in this phase and flagged in the links export.
    - Acceptance: an 11th person in a day is refused with a plain message; an opted-out address is never sent an invitation.

**Investor chat**

17. **FR-17 Investor mode.** The Ask the Library engine, with the investor material added to the content set and a separate instruction set:
    - it reads the published articles and the Working with Spaarke guide as today, plus the five material texts;
    - it answers on the company, the market, the product, the team and the round as the material states them, citing each claim;
    - it does not predict valuation, returns or exits, state terms not in the material, or give legal, tax or investment advice;
    - a question it cannot answer from the material gets an honest "that's one for Ralph" and the booking link.
    - The material for a campaign is the same for every member, so it sits in the cached prefix; nothing about the member goes in the prompt.
    - Acceptance: an eval set of 30 questions, drawn from the prepared Q&A and a list of out-of-bounds questions, passes the refusal and citation checks before launch.
18. **FR-18 Transcripts.** Each question and answer is saved on the investor's contact (owner decision 3):
    - in a new table, `MaInvestorChat`, never `InsightsConversations`;
    - shown on the contact's timeline as `investor.chat` entries, the question first, the answer expandable;
    - with a line above the chat input that says Ralph sees the questions so he can follow up;
    - deleted by the daily purge 12 months after the campaign closes (assumption).
    - Unanswerable questions are listed weekly in the morning report for the prepared Q&A.
    - Acceptance: a question asked on the page appears on the contact within a minute; the line is visible before the first question.
19. **FR-19 Privacy page.** A new "Investor assistant" section on `/privacy`, separate from "Article assistant": what is kept, that it is linked to the investor, who sees it, how long it is kept and how to ask for deletion. It goes live with the feature, not before.
    - Acceptance: the section is present on the release that turns on the chat; the article assistant's section is unchanged.

**Use your own AI**

20. **FR-20 Prompt links.** The existing Ask Claude / ChatGPT / Gemini links, pointed at `/brief/<key>`. For a raise member the brief serves the five material texts, framed for investors. A click logs `ask_ai.click` as today.
    - Acceptance: the Claude link opens with the brief address; the brief shows the current material.
21. **FR-21 Personal connector.** `spaarke.com/mcp/i/<key>` serves the four public tools plus `read_investor_material`, which returns the campaign's material texts and nothing else (owner decision 5).
    - Stateless, like `/mcp`. An unknown, switched-off or closed key gets the public tools only.
    - Limits from `limits.ts`, counted per key as well as per IP.
    - The first tool call each day logs `investor.connector` on the member, which counts as content viewed.
    - The page shows the address with short "add to Claude" and "add to ChatGPT" steps.
    - Acceptance: Claude, with the address added as a custom connector, reads the material; the public `/mcp` is unchanged.

**Investor material**

22. **FR-22 Material editor.** `/admin/investor-material`, for admins with the `investor` role: markdown editors for the tagline, At a glance, the overview, bio, raise memo, deck text, prepared Q&A, disclaimer, suggested questions and the share invitation template, per campaign (owner clarification, material).
    - Stored in Table Storage like private briefs, never in git. Each save keeps the previous version for undo.
    - Shows whether the deck and the video exist in storage, with their size and upload date.
    - Acceptance: an edit appears on the page and in the chat on the next request; nothing is written to the repo.
23. **FR-23 File upload script.** `scripts/investor-upload.mjs <campaign> deck|video <file>` uploads to fixed names in a private container (`private-investor/<campaign>/deck.pdf`, `video.mp4`), overwriting the previous file.
    - It checks the type (PDF, MP4) and prints the size. Links already open keep working until they expire.
    - Acceptance: after an upload the page shows the new file; the container allows no public access.

**What Ralph sees**

24. **FR-24 Pipeline.** On a raise campaign's page:
    - a count of members at each stage;
    - a list with each member's current stage, last activity, fit answer, referred by and "not right now";
    - filters by stage, group (including "Referred"), fit answer and "not right now";
    - a "Mark stage" control on each member for the "marked by Ralph" stages and stage 4.
    - Phase 1 FR-02 applies: only admins with the `investor` role see any of it.
    - Acceptance: the counts match the members' timelines in the checks and on a test campaign.
25. **FR-25 Contact timeline.** The new activity types appear on the contact with icons and plain labels: visit, video, overview, deck, chat, fit, more info, not right now, resumed, shared, invited by, connector, stage marked, opted out.
    - Visits log at most once per member per day.
    - Acceptance: one of each event in a test campaign shows on the contact.
26. **FR-26 Alerts.** An immediate email to the alert recipient for a booked call, a fit answer of "Yes" or "Possibly", a more-info request, a share and a "not right now" (owner decision 4). It names the investor and links to the contact.
    - Everything else, including first visits, plays, views, chat questions and "Not at this level", goes in a new investor section of the morning report. The report section also lists unanswerable chat questions weekly (FR-18).
    - Acceptance: each of the five events sends one email; a repeat of the same event within an hour sends none; the next morning report lists the rest.
27. **FR-27 Shared inboxes.** An invitation sent to a shared inbox (contact@firm.com) gives each person there their own access (owner clarification 2026-12-05, task 052).
    - A member is a shared inbox when Ralph marks it so on the campaign page, or, with nothing marked, when the address starts with a usual shared name (contact, info, investors, ir, deals, office, team and similar).
    - Its link, or its email and code, signs no one in. It sets a two-hour claim, and `/investor` shows only a request form: name and work email. The connector gives a shared key the public tools only.
    - Personal email services (gmail, hotmail, outlook.com, yahoo, icloud and the like) and shared addresses are refused on this form only. Invitations and "share with a colleague" still accept them.
    - An address at the shared inbox's organization (the same domain, or a subdomain) becomes a Referred member, referred by the shared inbox, and gets an email with their own link and code. A person who is already a member gets their link again.
    - Any other address, and every request after ten people have come in through one shared inbox, waits for approval: a request on the campaign page and an immediate alert. Approving sends the email; declining sends nothing, and the person is not told.
    - Five requests per shared inbox per day. Requests are deleted after 90 days. The shared inbox is left out of the pipeline counts.
    - Acceptance: in the checks, a same-organization address gets a member and a link at once; another organization's waits, is alerted once, and gets its link only on approval; a personal address is refused; the sixth request in a day is refused.
28. **FR-28 Email me a link.** The sign-in page leads with one field, the email, and sends a message to it (owner decision, UAT 2026-12-06, task 054). The page answers "check your email" for every address, so it never says whether an address or a firm is in the round.
    - A member of an open raise gets their personal link and code.
    - An address at a firm already invited (the same organization as a member, not a personal email service or a shared address) becomes a Referred member, referred by that firm's first invited member, and gets their own link; Ralph gets a "joined" alert. Past ten referred people from one firm, the request waits for approval as in FR-30.
    - Any other address gets a short note with the link to request access. Nothing is stored about it except, to limit repeats, a hash of the address, deleted after two days.
    - One link per address per ten minutes, one note per address per day; per-connection limits and reCAPTCHA as on the code form. The email-and-code form (FR-03) stays, under "Have a code from your invitation?".
    - Acceptance: in the checks, a member gets their link, a colleague at the firm joins, an unknown address gets the note and no contact, repeats inside the window send nothing, and the eleventh referred person from one firm waits for approval.
29. **FR-29 Another device.** The investor's page has "Open this page on your phone": a QR code of the personal link on a computer, and "Email me my link" everywhere (task 054).
    - Acceptance: scanning the code opens the page signed in on the phone; the button sends the link to the investor's own address, once per ten minutes.
30. **FR-30 Request access.** The sign-in page has "Don't have access yet?": name, email, firm (optional) and a note (optional), for someone forwarded the page or told about the round (task 054).
    - A member gets their link and someone at an invited firm joins, as in FR-28; anyone else waits for Ralph: a request on the campaign page with the firm and note, and an alert that names the person. Personal addresses may ask here; Ralph decides.
    - The person sees the same thanks in every case and gets an email saying the request arrived. Approving sends their link with an approval note; declining sends nothing.
    - Acceptance: in the checks, a request waits with its firm and note, Ralph is alerted once, nobody is created before approval, and approving sends the link.
31. **FR-31 The deck on the page.** The overview section shows the deck as slides: one slide at a time with arrows and thumbnails, a larger view in a window over the page, full screen, and the PDF download (owner request, 2026-12-08, task 055). Only the core slides are uploaded, never the appendix.
    - Slides are WebP images in the private container (`<campaign>/slides/<version>/`), served only through the investor's session as two-hour links. Their alt text is the slide's headline and lives only in the blob manifest, never in git. No speaker notes.
    - `scripts/investor-upload.mjs <campaign> slides <folder>` takes the deck session's export (PNGs plus `slides.json`), converts and uploads them, and switches the page to the new version last.
    - Acceptance: in the checks, the upload writes the slides and manifest, the links serve WebP and refuse unsigned access, and a campaign without slides shows the old deck card.

### Non-Functional Requirements

- **NFR-01 Privacy.** The repo stays public. No round terms, amounts, investor names, emails, codes, keys, material, transcripts or file names of investor documents go into git, logs or telemetry. Telemetry carries counts only. Keys never appear in logs, even partly.
- **NFR-02 Investor restriction.** Every raise contact has investor visibility. Phase 1 FR-02 applies to the pipeline, the material editor, the alerts' links, transcripts and exports.
- **NFR-03 Safe to repeat.** Every write uses the phase 1 idempotency keys: share, codes, stage marks, fit answers, alerts and the purge. Repeating a request adds nothing.
- **NFR-04 Easy access.** The right person reaches their page in one click from the invitation, on desktop and phone, with no form and no password. The page loads in under 2.5 seconds (LCP) on a mid-range phone on 4G, without the video.
- **NFR-05 Abuse limits.** The email-and-code form, the share form, the chat and the connector each have limits per IP and per member. The chat keeps the existing spend ceiling, and adds 40 questions per member per day.
- **NFR-06 Accessibility.** New pages and forms pass axe (WCAG 2.1 AA), work at 375 px with no sideways scroll, and the timeline is a real list with text states, not color alone.
- **NFR-07 Voice.** Page text, emails and docs follow the content voice: plain words, no em dashes, US spelling, and nothing that tells a partner or an investor their business.

## Technical Constraints

### Tech Stack
- Next.js 16 App Router (TypeScript) on Azure Static Web Apps Standard; SWA authentication with roles `admin` and `investor` for the admin area. The investor page uses its own signed cookie, not SWA authentication.
- Azure Table Storage through `@azure/data-tables`. New tables use the `Ma` prefix: `MaStages`, `MaInvestorMaterial`, `MaInvestorChat`. Brief rows stay in `PrivateBriefs`.
- Azure Blob Storage, a private container `private-investor`, with short-lived signed links from the server.
- Claude in Microsoft Foundry through the existing insights client.
- SendGrid through `@sendgrid/mail`, as the investor overview email does.
- The MCP TypeScript SDK, stateless Streamable HTTP, as `/mcp` does.
- Tailwind v4 tokens and `@fluentui/react-icons`.

### Key Decisions
- Everything goes through `recordActivity` and the phase 1 contact resolution. No second write path.
- Stage completion is derived from activity, as member status is in phase 1, so there is no stored state to drift.
- Links carry the random key, never the sequential code.
- The investor chat writes only to `MaInvestorChat`; the article assistant's capture and its privacy promise are untouched.
- Material lives only in Table Storage and the private container.
- Checks run against Azurite with `MA_TABLE_SUFFIX`; `npm run market:check` grows with each task. The chat's investor mode gets its own eval set under `projects/investor-raise/eval/`, with questions only, no material.

## Success Criteria

1. [ ] An exported link opens the right investor's page in one click, and a return visit a week later needs nothing. Verify by: a test member on desktop and phone.
2. [ ] Guessing does not work: an unknown key, a code in the link, or a wrong email-and-code pair reveals no one's page. Verify by: the checks and a manual try.
3. [ ] Each investor stage completes from the right event, out of order where it can, and the timeline shows it. Verify by: the checks for every trigger, then a test member walked through all nine stages.
4. [ ] Sharing with a colleague creates a coded "Referred" member and one invitation whose link works, and repeating it sends nothing. Verify by: a share to a test address.
5. [ ] The chat answers from the material with citations, refuses valuation, returns and advice, and saves the turn on the contact. Verify by: the eval set, then a test conversation.
6. [ ] The personal connector reads the material in Claude, and use shows on the contact. Verify by: adding the address as a custom connector.
7. [ ] The five alert events each send one email, and the morning report lists the rest. Verify by: a test member triggering each event.
8. [ ] Ralph edits a material text and sees it on the page and in the chat without a deploy. Verify by: an edit on a test campaign.
9. [ ] No investor data in the repo, logs or telemetry. Verify by: the phase 1 privacy search, rerun, plus a search of a day's telemetry for a test key.

## Dependencies

### Prerequisites
- Phases 1 and 2 live, including codes, brief keys, the links export, calendar sync and follow-up steps.
- A raise campaign created with investor visibility.
- The private container `private-investor` in the existing storage account, with no public access.
- A new session-signing secret (`INVESTOR_SESSION_SECRET`) in Key Vault and the SWA settings.
- The sender address verified in SendGrid for the share invitation and alerts.

### Before invitations go out (launch gates, not build gates)
- The disclaimer text from counsel, in the material editor.
- Counsel's review of the page, the share flow and the invitation texts, as part of the eligibility review that is out of scope here.
- The privacy page section (FR-19) live.
- At least the overview and the raise memo written. The video, deck and Q&A can follow.

### External Dependencies
- Azure Table and Blob Storage (existing account).
- Claude in Microsoft Foundry (existing deployment).
- SendGrid (existing account).
- Microsoft Graph, through the existing mail and calendar sync.

## Owner Clarifications

| Topic | Question | Answer | Impact |
|-------|----------|--------|--------|
| Access | One login per firm, or per person? | Each person has their own email and code (before 2026-12-05) | FR-01 to FR-04 per member |
| Share | How does a colleague get access? | "Share with a colleague" adds them to the campaign, gives them a code and emails their invitation (before 2026-12-05) | FR-14 to FR-16 |
| Amount | Ask how much they would invest? | No; the fit question replaces it (before 2026-12-05) | FR-11 |
| Eligibility | Check investor eligibility in the tool? | Out of scope (before 2026-12-05) | Out of scope; launch gate for counsel |
| Timeline | Show the investor their steps? | Yes, as a timeline on their page (before 2026-12-05) | FR-10 |
| Journey | Data or code? | Data, called stages, fixed triggers, light editing (2026-12-05, decision 1) | FR-13 |
| First invitations | Outlook or SendGrid? | Outlook with the export (2026-12-05, decision 2) | Out of scope; FR-01 adds the link to the export |
| Transcripts | Keep them? | Yes, on the contact, in their own table, with their own privacy section (2026-12-05, decision 3) | FR-18, FR-19 |
| Alerts | Which are immediate? | Booked call, fit Yes or Possibly, more info, share, "not right now" (2026-12-05, decision 4) | FR-26 |
| Connector | This release? | Yes (2026-12-05, decision 5) | FR-21 |
| Video | Where hosted? | Private storage, signed link (2026-12-05, decision 6) | FR-07, FR-23 |
| Session | How long? | 90 days, renewed on each visit (2026-12-05, decision 7) | FR-02 |
| Link token | Codes are sequential; what goes in the link? | The member's random key; the code only with the email (2026-12-05) | FR-01, FR-03, FR-21 |
| Material | How does it get onto the site? | Texts in admin; deck and video uploaded by a local script (2026-12-05) | FR-22, FR-23 |
| Shared inboxes | How does someone at contact@firm.com get in? | Their own work email; the same organization gets a link by email, any other needs approval; no personal email services on that form; the link shows only the request form; this release (2026-12-05) | FR-27 |
| Page layout | The progress column takes too much room; how should the page read? | Progress as one line with "All steps"; section tags; At a glance replaces the round section; the AI pane open on the right and foldable; a smaller calendar with month arrows and a 60-day window (UAT, 2026-12-05) | FR-06, FR-09, FR-10, FR-22 |
| Fit questions | Ask more qualifying questions? | Yes, a short three-step card: fit, timing, what would help; no amount or eligibility (UAT, 2026-12-05) | FR-11, FR-12 |
| Investor steps | Do the nine stages tell the investor's story? | No: show four phases about getting engaged (review the briefing, establish fit, schedule a meeting, next steps), not the whole path to investing (UAT, 2026-12-05) | FR-10 |
| Coming back | Must a returning investor enter the code again, and how do they move between computer and phone? | Make it easy: "Email me a link" on the sign-in page, a QR code and "Email me my link" on the page; anyone else can request access from the sign-in page; someone at an invited firm gets their own link; the site's Sign in menu stays as it is for now (UAT, 2026-12-06) | FR-28 to FR-30 |
| Deck on the page | How should the deck appear on the investor page? | Embedded as a presentation with a larger view, full screen and the PDF download; slides 1 to 14 only, then the deck's core whatever its length: Ralph kept all 17 when it grew, and the core is 22 since export 2026-12-08c (2026-12-08) | FR-31 |

## Assumptions

- **Transcript retention:** deleted 12 months after the campaign closes. Affects FR-18, FR-19 and the purge.
- **Sender and alert recipient:** share invitations come from Ralph's spaarke.com address, with replies to the same address; alerts go to that address too. Affects FR-15, FR-26.
- **Page address:** `/i/<key>` signs in and redirects to `/investor`, one page whose content depends on the session. Affects FR-01, FR-06.
- **Content viewed:** opening the overview, opening the deck, the first video play, the first chat question or connector use. Scrolling past a section does not count. Affects FR-13 stage 2.
- **Brief for raise members:** `/brief/<key>` serves the investor material instead of the campaign brief text, so there is one copy. Affects FR-20.
- **Campaign close:** campaigns gain an open or closed state if they do not have one; closing ends sessions, keys and connector access for that campaign. Affects FR-02, FR-18, FR-21.
- **Opt-out scope:** `emailOptOut` stops site-sent email only. Outlook invitations are Ralph's call, helped by the flag in the export. Affects FR-16.
- **Limits:** 5 people per share, 10 a day per sharer, 40 chat questions per member per day, alerts deduplicated within an hour. Affects FR-14, FR-16, FR-26, NFR-05.
- **Signed link life:** deck and video links last 2 hours. Affects FR-07, FR-08.

## Unresolved Questions

- [ ] None blocking the build. Ralph accepted the assumptions above on 2026-12-05, including transcript retention and the sender. The launch gates (disclaimer, counsel's review, privacy section, minimum content) block sending invitations, not building.

---

*AI-optimized specification. Original design: `design.md`.*
