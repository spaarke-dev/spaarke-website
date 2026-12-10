# Investor raise (market access phase 3): implementation plan

> **Status**: Built 2026-12-05. Milestones M0 to M5 pass locally; the parts that need the live settings or Ralph are listed in [`notes/verification.md`](notes/verification.md) and checked at UAT.
> **Spec**: [`spec.md`](spec.md) · **Design**: [`design.md`](design.md) · **Tasks**: [`tasks/TASK-INDEX.md`](tasks/TASK-INDEX.md)
> **Builds on**: [`../market-access/plan.md`](../market-access/plan.md) and [`../market-access-phase-2/plan.md`](../market-access-phase-2/plan.md), the Ask the Library assistant ([`../article-insights-assistant/`](../article-insights-assistant/)) and `/mcp`.

## Approach

Build in the order the first investor needs it, and keep every PR shippable on its own:

1. Settle the open technical questions in a spike, and give Ralph the Azure setup early (a private container, a session secret, the SendGrid sender).
2. Lay the foundations: a raise campaign with an open or closed state, the new activity types, stages, personal access and the investor material.
3. Build the page: timeline, sections, video, overview, deck, booking, the fit question, more information and "not right now".
4. Add "Share with a colleague", its invitation and the email opt-out.
5. Add the chat in investor mode, its transcripts and privacy section, and the personal connector.
6. Give Ralph the pipeline, the alerts and the morning report section, then wrap up.

Every PR merges dark for visitors: `/i/*` and `/investor` answer only for members of an open raise campaign, and no raise campaign exists until Ralph creates one. New admin features sit behind the `admin` role and, for anything investor, the `investor` role. New writes go through `recordActivity` and the phase 1 contact resolution, and every task adds to `npm run market:check` against Azurite.

## Phases

### Phase 0: Spike and setup (tasks 001 to 002)

| Task | Deliverable |
|---|---|
| 001 Spike | `notes/spike.md`, answering against the live code and a test campaign in the Check tables: the key-to-member lookup through `PrivateBriefs`; whether a dynamic `/mcp/i/[key]` route works on SWA next to `/mcp`; whether a signed blob link plays and seeks an MP4 on iOS Safari and Android Chrome; the cost and cache behavior of a second content set in the insights prompt; how a `/meet` booking finds the contact today, and what prefill `LetsMeetPanel` and `MeetBookingFlow` need. |
| 002 Azure setup | The `private-investor` container (no public access), `INVESTOR_SESSION_SECRET` in Key Vault and the SWA settings, and the SendGrid sender check, as commands in `docs/investor-raise-setup.md`. Ralph runs them, or gives the go-ahead at this task. |

**Milestone M0:** the spike's questions are answered, and the container, secret and sender exist.

### Phase 1: Foundations (tasks 010 to 013)

| Task | Deliverable |
|---|---|
| 010 Raise campaign and new fields | A `raise` campaign kind; an open or closed state on campaigns; member `notNow` and `referredBy`; contact `emailOptOut`; the new activity types with timeline icons and labels (FR-25). |
| 011 Stages | `MaStages` and `src/lib/market/stages.ts`: the fixed triggers, the investor template applied to a raise campaign, completion derived from the log, `stage.marked` and its undo; the stage editor on the campaign page (FR-13). |
| 012 Investor access | `/i/[key]`, the signed session cookie, the email-and-code form, "Prepared for", the headers and exclusions of FR-05, and the personal link as the first column of the links export (FR-01 to FR-05). |
| 013 Investor material | `MaInvestorMaterial`, the admin editor with the previous version kept, blob presence, `scripts/investor-upload.mjs`, and `/brief/<key>` serving the material for a raise member (FR-20 brief part, FR-22, FR-23). |

**Milestone M1:** in the Check tables, a raise campaign with a coded member, its stages and its material exists; the member's link signs in and redirects to an empty `/investor`; the email-and-code form works and a guessed key does not.

### Phase 2: The investor page (tasks 020 to 022)

| Task | Deliverable |
|---|---|
| 020 Page and timeline | `/investor`: sections in order, each shown only when its content exists, the timeline, "Prepared for", the disclaimer, and the Ask Claude / ChatGPT / Gemini links (FR-04, FR-06, FR-10, FR-20). |
| 021 Video, overview and deck | Short-lived signed links, the browser's own player, "Read the overview", and the `investor.video`, `investor.overview` and `investor.deck` events, once per session (FR-07, FR-08). |
| 022 Booking and investor actions | Booking with the member's details filled in; the fit question; "Ask for more information"; "Not right now" and "Pick up again"; phase 2 steps skipping members marked "not right now" (FR-09, FR-11, FR-12). |

**Milestone M2:** a test member walks through stages 1 to 6 on desktop and phone, out of order once, and the timeline is right at each point. Covers success criteria 1 to 3.

### Phase 3: Share with a colleague (tasks 030 to 031)

| Task | Deliverable |
|---|---|
| 030 Share flow | The share form, contact and member creation in group "Referred", codes and keys, the two log entries, the neutral confirmation, the limits (FR-14, FR-16). |
| 031 Share invitation and opt-out | The SendGrid invitation with its admin-edited template and default, the one-click opt-out link and `/email/opt-out`, and opt-out honored by every site send (FR-15, FR-16). |

**Milestone M3:** a share to a test address creates a coded "Referred" member and one invitation whose link works; repeating it sends nothing; the opt-out link stops the next one. Covers success criterion 4.

### Phase 4: Chat and connector (tasks 040 to 043)

| Task | Deliverable |
|---|---|
| 040 Investor mode | The investor instructions, the material as a second content set in the cached prefix, the guard rules, and an eval set of 30 questions under `eval/` with its runner (FR-17). |
| 041 Chat on the page and transcripts | The chat panel with suggested questions and the line above the input; `MaInvestorChat`; `investor.chat` on the contact; 40 questions per member per day; the purge in the daily job; the weekly list of unanswered questions (FR-18). |
| 042 Privacy section | The "Investor assistant" section on `/privacy`, held unmerged until the chat goes live, as PR 90 was for the article assistant (FR-19). |
| 043 Personal connector | `/mcp/i/[key]`, `read_investor_material`, per-key limits, `investor.connector` once a day, and the connector steps on the page (FR-21). |

**Milestone M4:** the eval set passes; a question on the page shows on the contact within a minute; Claude reads the material through the personal connector. Covers success criteria 5 and 6.

### Phase 5: What Ralph sees (tasks 050 to 051, then 090)

| Task | Deliverable |
|---|---|
| 050 Pipeline | Counts by stage, the member list with stage, last activity, fit answer, referred by and "not right now", its filters, and "Mark stage" (FR-24). |
| 051 Alerts and morning report | The five immediate alerts with the one-hour repeat guard, and the investor section of the morning report (FR-26). |
| 052 Shared inboxes | A shared inbox's link asks for the person's work email; same organization gets their own link, others wait for approval (FR-27). Added at UAT, 2026-12-05. |
| 053 Page layout | One-line progress, section tags, At a glance in place of the round section, the AI pane on the right, a smaller calendar with month arrows and 60 days (FR-06, FR-09, FR-10). Added at UAT, 2026-12-05. |
| 090 Wrap-up | Every success criterion verified, the privacy search rerun with a test key, Lighthouse and axe, the launch gates listed for Ralph, lessons in `notes/`. The README is marked complete only after Ralph's checks. |

**Milestone M5:** success criteria 7 to 9, and the launch gates are in Ralph's hands.

## Dependencies between tasks

```
001 ─▶ 012, 021, 040, 043 (the spike settles their open questions)
002 ─▶ 012 (session secret), 013 (container), 031 (sender)
010 ─▶ 011 ─▶ 020
010 ─▶ 012 ─▶ 020 ─▶ 021, 022
013 ─▶ 020, 040
012, 020 ─▶ 030 ─▶ 031
040 ─▶ 041 ─▶ 042
012, 013 ─▶ 043
011 ─▶ 050
022, 030 ─▶ 051
030, 051 ─▶ 052
020, 040 ─▶ 053
everything ─▶ 090
```

Phases 3 and 4 do not depend on each other, so share and chat can be built in either order once the page exists.

## Design decisions the plan adds

These fill gaps the spec leaves to implementation. Each can be reversed.

- **Key to member.** The member's key is already the RowKey of their `PrivateBriefs` row, which carries the campaign slug and the label `<slug>:<code>`. `/i/<key>` reads that row, then the member through the phase 1 label index: two point reads, no new index. The member row keeps only `briefKeyHash`, as in phase 2.
- **Raise campaigns.** A new campaign kind, `raise`, turns on stages, the investor page and the material editor for that campaign. It forces investor visibility.
- **Open or closed.** A `closedAt` on the campaign. Closing ends sessions, keys and connector access for that campaign, and starts the transcript retention clock.
- **Session cookie.** `inv_s`, a payload of campaign slug, contact ID and expiry, signed with HMAC-SHA256 under `INVESTOR_SESSION_SECRET`, in the same style as the download links. Each request checks the member still exists and the campaign is open.
- **Stage completion.** Computed when the page or the pipeline is read, from the member's activity in the campaign window plus `stage.marked` entries. Nothing is stored, so changing a stage's trigger or turning it off never leaves stale state.
- **Visits.** `investor.visit` at most once per member per day, so the log and the morning report stay readable.
- **Material store.** `MaInvestorMaterial`, partition the campaign slug, one row per text, with the previous text kept on the same row for undo. Investor role only.
- **Chat cache.** The campaign's material goes after the article index in the cached prefix, so it is cached per campaign. The member's identity never enters the prompt; the transcript row carries it.
- **Alerts.** Sent with the morning report's SendGrid sender to the morning report's recipient, keyed by member, event and hour, so a double click sends one email.

## Open items and when they are raised

| # | Item | Raised at | Recommendation |
|---|---|---|---|
| 1 | Ralph runs or approves the Azure setup commands. | Task 002 | Early, so access work is not blocked. |
| 2 | Spec assumptions (transcript retention of 12 months after close; sender and alerts on Ralph's spaarke.com address). | Plan approval | **Accepted 2026-12-05.** |
| 3 | The investor material, written in the editor. | After task 013 | The page shows sections as texts arrive; the build does not wait. |
| 4 | Counsel's disclaimer and review of the page, share flow and invitation texts. | Task 090 | A launch gate for sending invitations, not for building. |
| 5 | When the privacy section (task 042) merges. | Task 041 | With the release that turns the chat on. |

## Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| A key leaks through a referrer, a log or the address bar. | Medium | Redirect off `/i/<key>`, `Referrer-Policy: no-referrer`, keys never logged, the privacy search in task 090. |
| The chat states a term or number that is not in the material. | Medium | Instructions, the guard, citations on every claim, and the eval set as a gate before launch. |
| The share form is used to send unwanted email. | Low | 5 per share, 10 a day per sharer, reCAPTCHA, the rate limiter, opt-out honored, a neutral confirmation. |
| The video stutters on slow phones. | Medium | A modest bitrate when Ralph exports it (the setup note says how), and the page works without the video. |
| Personal connector use is too rare to justify its upkeep. | High | It reuses the public server; one tool and one route. Review use at wrap-up. |
| The page is mistaken for a public offering page. | Low | No index, no links, no sitemap entry, counsel's disclaimer and review before invitations go out. |

## Out of scope

As in the spec: investor eligibility, the deal room, NDA gates and watermarking, sending the first invitations from the site, uploading files through admin, journeys for other campaigns, and writing the content itself.
