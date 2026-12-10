# Investor raise (market access phase 3)

> **Status**: Built (2026-12-05), in UAT on the pull request's preview. Not merged. The launch gates are in [`notes/launch-gates.md`](notes/launch-gates.md); the project closes after Ralph's checks.

The seed raise runs through the site's outreach tool. Each invited investor gets a personal link to a private page with the overview, the deck, a welcome video, a chat that answers from the investor material, the round and a booking link, and a timeline of their own steps at the top. They can say whether the round fits, ask for more, say "not right now", or share the opportunity with a colleague, who gets their own invitation. Ralph sees each investor's stage, activity, fit answer and questions in `/admin`, with an email for the events that need a reply.

- **Spec**: [`spec.md`](spec.md)
- **Design notes and owner decisions**: [`design.md`](design.md)
- **Plan**: [`plan.md`](plan.md)
- **Tasks**: [`tasks/TASK-INDEX.md`](tasks/TASK-INDEX.md)
- **Session state**: [`current-task.md`](current-task.md)
- **Phases 1 and 2**: [`../market-access/README.md`](../market-access/README.md), [`../market-access-phase-2/README.md`](../market-access-phase-2/README.md)

## This repository is public

The round's terms, amounts, investor names, emails, codes, keys, the investor material, transcripts and files never go in git, logs or telemetry. They live in Table Storage and a private blob container. This folder describes the mechanism only. Eval questions under `eval/` are generic and carry no material.

## Tech stack

The same as phases 1 and 2, plus:

- Azure Blob Storage: a private container `private-investor` for the deck and the video, served through short-lived signed links.
- New tables: `MaStages`, `MaInvestorMaterial`, `MaInvestorChat`.
- Claude in Microsoft Foundry through the existing insights client, with an investor mode.
- The existing MCP server, with a personal route.
- SendGrid for the share invitation and the alerts.

## Local development

As in phases 1 and 2: run the checks against Azurite with a table suffix, never against the live tables.

```
STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=Check npm run market:check
```

## Setup Ralph runs

- The private container, the session secret and the SendGrid sender (task 002, commands in `docs/investor-raise-setup.md`).
- Deck and video uploads: `node scripts/investor-upload.mjs <campaign> deck|video <file>` (task 013).
- Deck slides for the page: `node scripts/investor-upload.mjs <campaign> slides <folder>`, the folder holding the deck session's PNGs and `slides.json` (task 055).

## Before invitations go out

- Counsel's disclaimer, in the material editor.
- Counsel's review of the page, the share flow and the invitation texts.
- The "Investor assistant" privacy section live.
- At least the overview and the raise memo written.
