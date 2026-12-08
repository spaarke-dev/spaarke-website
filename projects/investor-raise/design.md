# Investor raise: design

Design notes from 2026-12-05. Ralph wants to run the seed raise through the website's outreach tool (`projects/market-access/`, `projects/market-access-phase-2/`): build a list of prospective investors, give each one a personal way into a private investor page, and let them learn about Spaarke on their own time. The page tracks how far each investor has gone, and they can see it too. This note sets out the approach, what it reuses, the scope of the first release and the owner's decisions (2026-12-05), before `spec.md` is written.

**This repository is public.** The round's terms, amounts, investor names, codes and the investor material itself never go in git. They live in storage, the way `PrivateBriefs` and the investor overview PDF do today. This note describes the mechanism only.

## Why

Most of Ralph's time in an early raise goes on the same first conversation, repeated: what Spaarke does, who he is, why now, what is being raised and why. The aim is for investors to get that themselves, from a page, a video and a chat that can answer follow-up questions, and then choose to go further. Ralph's meetings are then with people who have already done the reading, and the tool shows him who is leaning in.

The raise is a seed round on a SAFE, aimed at angels and smaller seed funds, possibly in fixed units (for example $50,000). Spaarke has a product and no revenue yet. There is no public advertising: every investor is invited, or introduced by someone who was. The first list is about 100 people.

At this stage the material is not confidential. The point of the gate is to know who is looking, not to keep anything secret, so it should make access as easy as possible.

## What already exists

| Need | What the site has | Where |
|---|---|---|
| Contacts and investor list | Contacts, organizations, campaigns with members and group labels, CSV and LinkedIn import, "Investor role only" visibility | `src/lib/market/`, `/admin` |
| A code per person | "Give everyone a code" gives each member a `<prefix>-NNN` code, unique across campaigns | `src/lib/market/codes.ts` |
| Private material | Private brief rows in `PrivateBriefs`, an unlisted `/brief/<key>`, a gated PDF in a private blob container with signed links | `src/lib/private-brief.ts`, `src/lib/investor-overview.ts` |
| Activity tracking | One activity log fed by forms, brief reads, Ask AI clicks, synced email and calendar; member status derived from it | `src/lib/market/writers.ts`, phase 1 task 033 |
| Chat | The Ask the Library assistant: Claude in Microsoft Foundry, the article corpus in a cached prompt, a citation on every claim | `src/lib/insights/`, `projects/article-insights-assistant/` |
| Use your own AI | "Ask Claude / ChatGPT / Gemini" links that can point at a private brief; the public MCP connector at `spaarke.com/mcp` | `src/lib/ask-ai.ts`, `src/app/mcp/route.ts`, `src/lib/mcp/` |
| Booking | `/meet`, with Graph booking and the calendar sync that logs "Meeting booked" and "Meeting held" | `src/app/meet/`, `src/lib/market/calendar-sync.ts` |
| Sending email | SendGrid, already used for the investor overview email | `src/lib/investor-overview.ts` |

So this is a third phase of the outreach tool, not a new system. The new pieces are the investor page, the journey and its timeline, the share flow, and an investor mode for the chat and the connector.

## How it works for an investor

1. They get an invitation email from Ralph with a personal link.
2. The link opens their investor page directly. No form, no password.
3. The page shows where they are and what comes next, with the overview, the deck, Ralph's video, the chat and the round on the same page.
4. When they want to talk, they book an intro call from the page.
5. They can tell Spaarke whether the round fits their criteria, ask for more information, or say "not right now", all from the page.
6. They can share the opportunity with a colleague. The colleague gets their own invitation, link and code.

## Access

Every person has their own email and code, so every view counts for the right person.

- **Personal link.** The invitation link carries the code. Opening it starts a session on that browser (a signed cookie, as the download links are signed today), so later visits need nothing. The session lasts 90 days and renews on each visit (decision 7). The code itself stays valid while the campaign is open, so the invitation link keeps working.
- **Email and code.** The fallback for a new browser or device, or a session that has lapsed: a short form on the page asks for both. They must match a member of the campaign.
- **Forwarded links.** A forwarded link still opens as the original person, so the page says whose page it is ("Prepared for Jane") with a "Not you? Get your own access" link that opens the share form. That keeps forwarding from blurring the tracking without adding a step for the right person.
- **Not indexed.** The pages are `noindex`, not linked from the site, and not in the sitemap.

### Share with a colleague

A clear "Share with a colleague" button on the page. The investor enters one or more names and email addresses and an optional note. For each person the site:

- creates the contact (or finds the existing one) and adds them to the same campaign, in the group "Referred", with "referred by" set to the investor who shared;
- gives them a code;
- sends them an invitation by SendGrid that names the person who shared it, with their personal link;
- logs a "Shared with" entry on the sharer's timeline and an "Invited by" entry on the new contact's;
- emails Ralph straight away (decision 4).

Safeguards: a limit on how many people one investor can add in a day, the same rate limiter and reCAPTCHA the site's forms use, and no invitation to an address that is already a member or has opted out.

## The investor page

One page, in this order:

1. **Your progress.** The timeline (below), with the next step as a clear call to action.
2. **Welcome video.** Ralph introducing the company and himself. An MP4 in the site's private storage, played on the page through a short-lived signed link, so plays count for the investor, no third-party player sets cookies and nothing is public (decision 6). The page works without it until it is recorded.
3. **Overview.** A short, few-page overview, readable on the page, with the deck to view or download.
4. **Ask about Spaarke.** The chat, with suggested first questions.
5. **The round.** What is being raised, why, the use of funds, the SAFE and the unit size, and the "does this fit" question.
6. **Book an intro call.** The `/meet` booking, with the investor's details already filled in.
7. **Use your own AI.** The Ask Claude / ChatGPT / Gemini links and the personal connector address.
8. **Share with a colleague.**

A short disclaimer, with text from counsel, sits at the foot of the page and of the round section.

Layout (owner, 2026-12-05): a progress rail beside the content, as layout B of the private prototype. The rail holds the timeline, the next step, "Not right now" and the share button, and stays on screen on wide screens. On a phone it stacks on top with the steps folded to "Step N of 9", and a bar pinned to the bottom holds Ask and Book. The chat shows a sparkle icon so it reads as AI.

## The journey

The journey has steps for Spaarke and steps for the investor. Only the investor steps appear on the investor's page, written from their side, with check marks, dates and a short line on what comes next. Ralph sees every step in the admin area.

### Spaarke's steps (admin only)

| Step | Done when |
|---|---|
| Researched | The contact is added to the campaign |
| Ready to invite | They have a code and a link |
| Invited | The invitation is sent (sync sees the email, or the share flow sends it) |

### The investor's steps (on their page)

| # | On the page | What it says | Done when |
|---|---|---|---|
| 1 | You're invited | Welcome. This page is yours: everything about Spaarke and the round, in one place. | First visit |
| 2 | Get to know Spaarke | Watch the video, read the overview, or ask the assistant anything. | First video play, overview or deck view, or chat question |
| 3 | Meet Ralph | Book a 30-minute intro call when you're ready. | A call is booked (shows the date) |
| 4 | Intro call | Your intro call with Ralph. | The call is held (calendar sync), or Ralph marks it |
| 5 | Is this a fit? | Tell us whether the round fits what you look for. | They answer the fit question |
| 6 | Go deeper | Ask for more information or a follow-up conversation. | They ask from the page; Ralph marks it done when answered |
| 7 | Review the documents | The SAFE and supporting documents. | Ralph marks it (the deal room comes later) |
| 8 | Sign | Sign the SAFE. | Ralph marks it |
| 9 | Welcome aboard | Funds received. Thank you for backing Spaarke. | Ralph marks it |

Steps 1 to 3 and 5 complete themselves from site activity. Steps 4 and 6 complete from the calendar or by Ralph. Steps 7 to 9 are Ralph's to mark until the deal room exists. An investor can do things out of order, for example book a call before watching anything. A later step is checked when it happens, and an earlier one stays open, without blocking anything.

**Not right now.** At any point the investor can say "Not right now" on the page, with an optional reason. Their timeline then shows a short thank-you, says they are welcome back, and offers a "Pick up again" button. Ralph can set the same status from the admin area.

### The timeline

A vertical timeline (stacked on a phone):

- a check mark and date on each done step;
- the current step highlighted, with its call to action (watch, book, answer, ask);
- later steps shown lighter, so the investor sees what comes next;
- the "Not right now" state replacing the next-step call to action.

### The fit question

The investor is not asked for an amount. The question is whether the round fits their criteria:

> Does an investment in this round, at this unit size, fit what you look for?
> - Yes, it fits
> - Possibly, I'd like to talk it through
> - Not at this level
> - Optional note

The answer completes step 5, shows on the contact in the admin area, and "Possibly" offers the booking link straight away.

### Stored as data

The steps above are the investor journey. They are stored as data on the campaign, not in code (decision 1). In the data and the admin area they are called **stages**, because phase 2 already uses "steps" for its follow-up rules (`MaSteps`, `src/lib/market/steps.ts`). The investor page still shows them as "your steps".

- Each stage has a name, investor-facing text, who it is for (Spaarke or the investor) and a completion rule picked from a fixed list of triggers: first visit, content viewed, call booked, call held, fit answered, more info asked, marked by Ralph.
- The investor raise is seeded from a template with the stages above.
- In the admin area Ralph can edit a stage's name and text, reorder stages and switch them on or off. He cannot add triggers; a new trigger is a code change.
- Other campaigns keep the current statuses until they are given a journey.

## Chat in investor mode

The Ask the Library engine with a second content set and a different brief.

- **What it reads.** The published articles and the Working with Spaarke guide, as today, plus the investor material: the overview, Ralph's bio, the raise memo (why raise, how much, use of funds, the SAFE and the unit size), the deck's text and the prepared Q&A. The investor material is stored the way private briefs are, edited in the admin area, never in git.
- **What it answers.** What Spaarke does, the market and the problem, the solution's premise, the product today, the team and Ralph, and the raise: what, why and on what terms, as the material states them. It can walk through the deck conversationally. Every claim is cited to its source, as now.
- **What it does not do.** No predictions of valuation, returns or exits; no terms that are not in the material; no legal, tax or investment advice to the investor. A question it cannot answer from the material gets an honest "that's one for Ralph" and the booking link.
- **Suggested questions.** Four or five starters on the page, for example "What problem does Spaarke solve?" and "Why raise now, and what will the money do?"
- **What is kept** (decision 3). Each question and answer is saved on the investor's contact, so Ralph can see what they care about before he meets them. A line above the chat says so plainly, for example "Ralph sees your questions so he can follow up." A weekly list of questions the chat could not answer feeds the prepared Q&A.
- **Its own store and policy.** The article assistant promises that questions are never linked to a name or email and that question text is kept for 90 days (`src/lib/insights/capture.ts`, the privacy page). The investor chat breaks both on purpose, so it writes to its own table, never `InsightsConversations`, and the privacy page gets a separate "Investor assistant" section. Transcripts are kept for the life of the raise and deleted after it closes (the period is set in the spec).

## Use your own AI

- **Prompt links.** The existing Ask Claude / ChatGPT / Gemini links, pointed at the investor brief by its key, as the TLTF emails did. They work on a phone with nothing to install.
- **Personal connector.** A personal address, for example `spaarke.com/mcp/i/<code>`, that serves the four public tools plus one that reads the investor material. The code in the address identifies the investor, so connector use counts toward step 2 and shows on their contact. The public `spaarke.com/mcp` stays as it is.

Few investors will add a custom connector, but it ships in this release (decision 5): it is a route, a code lookup and one tool on the existing stateless server. The investor tool serves the same material as the chat and nothing more. An unknown or closed code gets the public tools only. Limits follow `src/lib/mcp/limits.ts`, counted per code as well as per IP.

## What Ralph sees

- **Pipeline.** On the campaign page, a count of investors at each step, and a list with each investor's current step, last activity, fit answer and who referred them. Filters by step, by group (including "Referred") and by "Not right now".
- **Contact timeline.** The existing timeline, with the new entries: page visits, video plays, overview and deck views, chat questions, fit answer, more-info requests, shares and "Not right now".
- **Alerts** (decision 4). An immediate email goes to Ralph for:
  - a booked call;
  - a fit answer of "Yes, it fits" or "Possibly";
  - a more-info request;
  - a share with a colleague;
  - a "Not right now".

  Everything else, including first visits, video plays, overview and deck views, chat questions and "Not at this level", goes in a new investor section of the morning report (`src/lib/reports/daily.ts`).

## Content to prepare

Separate from the build, and the build does not wait for it. The page shows each section only when its content exists.

- [ ] Short overview (a few pages)
- [ ] Deck, updated
- [ ] Ralph's bio
- [ ] Raise memo: why raise now, what, use of funds, SAFE and unit size
- [ ] Prepared Q&A: 30 to 50 questions an investor is likely to ask, including the hard ones
- [ ] Welcome video
- [ ] Invitation email and share email text
- [ ] Disclaimer text from counsel

## Out of scope for this release

- **Investor eligibility.** Reviewed by Ralph and counsel outside the tool.
- **The deal room.** Documents, data room access and signing come in a later release; steps 7 to 9 are marked by hand until then.
- **Confidential material.** No NDA gate or document watermarking, since nothing confidential is shared at this stage.
- **Sending the first invitations from the tool.** These go from Ralph's Outlook with the codes and links export, as phase 2 campaigns do (decision 2). Mail sync logs each one, which completes "Invited". Only the share flow sends by itself, through SendGrid.

## Decisions (owner, 2026-12-05)

| # | Question | Decision |
|---|---|---|
| 1 | Journey as data or in code | Data on the campaign, called stages, with a fixed trigger list. The investor journey is a seeded template. Admin edits text, order and on/off; no new triggers without code. |
| 2 | First invitations | From Outlook with the codes and links export, as in phase 2. Mail sync completes "Invited". Only share invitations go by SendGrid. |
| 3 | Chat transcripts | Kept: questions and answers on the investor's contact, said above the chat, in their own table, with a separate "Investor assistant" privacy section. Deleted after the raise closes. |
| 4 | Alerts | Immediate email for a booked call, fit "Yes" or "Possibly", a more-info request, a share and "Not right now". Everything else goes in the morning report. |
| 5 | Personal connector | In this release. |
| 6 | The video | Private storage, played on the page through a short-lived signed link. |
| 7 | Session length | 90 days, renewed on each visit. The code stays valid while the campaign is open. |

Owner decisions made before this note: each person has their own email and code; "Share with a colleague" adds the person to the campaign, gives them a code and emails their invitation; the fit question replaces asking for an amount; investor eligibility is out of scope; the investor sees their own steps as a timeline on their page. Next, `spec.md` turns this note into requirements, with its assumptions listed for review.
