---
name: investor-follow-up
description: Review where every investor in the open raise batches stands and prepare the next steps. Covers who replied, who answered the fit questions, who asked for more information, who is due a nudge, which calls to log, and drafts of the replies in Ralph's mailbox. Use for "/investor-follow-up", "who do I follow up with", "investor pipeline review", "draft follow-ups", "what happened with batch N".
---

# /investor-follow-up

From the pipeline to a short action list and draft replies. Nothing is sent.

## Ground rules

- **Drafts only.** Claude may create drafts in Ralph's mailbox (Microsoft 365 connector), but never sends. Ralph reviews and sends each one.
- Marking a stage or changing a status writes to production. Ask Ralph first.
- Investor names and activity stay in this conversation and in Ralph's mailbox. Never put them in git or in a public artifact.
- Voice: short sentences, no em dashes, US spelling. Never "partners" for network firms, never "offer". Do not tell law-firm partners their business. Do not invent figures; quote the deck's Plan Case only.

## 1. Gather

For each open batch (`npx tsx scripts/raise-admin.mts status` lists them):

```
npx tsx scripts/raise-admin.mts pipeline <slug>
```

This prints, per member: name, email, organization, code, current stage, status (replied, engaged, meeting and so on), fit answer, timing, open more-information request, not right now, referred by, and last activity. It is read-only.

Add context where it helps:

- the admin **Engagements** page for each firm (diligence open, disposition);
- Ralph's mailbox (Microsoft 365 connector: `outlook_email_search` by the investor's address) for the latest thread;
- his calendar (`outlook_calendar_search`) for booked or held calls.

## 2. Sort into actions

| Group | Signal | Action |
|---|---|---|
| Reply now | Status replied, or an open more-information request | A draft reply to their thread. A Go deeper request is answered, then Ralph marks it answered. |
| Fit answered | Fit yes or possibly | A draft asking for a call, with Ralph's booking link `https://www.spaarke.com/meet` |
| Call held | A calendar event happened | Ralph marks "Intro call" done if the calendar did not, and gets a draft thank-you with next steps |
| Engaged, no reply | Visited or read, no reply after 5 or more days | A short nudge draft |
| Invited, no visit | Invited, no first visit after 7 or more days | A resend or a new key (New key on the member row, with Ralph's OK) |
| Not right now | Not now set | Leave them alone, unless their timing has come due |
| Referred | Has a referrer | Confirm the referrer was thanked |

## 3. Draft and report

1. Show Ralph the action list as a table: name, firm, batch, signal, suggested action. Lead with the "Reply now" group.
2. Once Ralph agrees, create the drafts with `outlook_create_reply_draft` (replying to the latest thread) or `outlook_create_draft`. Each is two to five short sentences in Ralph's voice, with one clear next step.
3. List the drafts made. List any stage marks or status changes Ralph should make, or make them with his OK.

Run `/campaign-health-check` first if anything looks off: an investor who saw blank or stale pages needs a different note.
