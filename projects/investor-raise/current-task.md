# Current task

> Context recovery for investor raise sessions. Update it when a task starts, pauses or finishes.

## Quick recovery

| Field | Value |
|-------|-------|
| **Task** | 090, wrap-up and UAT |
| **Step** | All tasks built and checked; the UAT pull request is open |
| **Status** | in UAT (not merged; privacy section held as draft PR 260) |
| **Next action** | Ralph: UAT on the preview, then the launch gates in `notes/launch-gates.md` |

## Where the work is

- Branch `feat/investor-raise`, checked out in the worktree `C:\code_files\spaarke-website-wt-investor-raise`.

## Open items

| # | Item | Status |
|---|---|---|
| 1 | Spec assumptions: transcript retention (12 months after close) and the sender address | Accepted 2026-12-05 |
| 2 | Azure setup: container, session secret, SendGrid sender | Task 002 |
| 3 | Investor material and counsel's disclaimer | Content work, outside the build |
| 4 | Page layout | Decided 2026-12-05: layout B, the progress rail beside the content (A was chosen first, then changed). Prototype (private): https://claude.ai/artifact/RqoukeSbyyU8JAzbacKymd |

## Decisions made

- 2026-12-05: owner decisions 1 to 7 recorded in `design.md`. Links carry the member's random key, not the code. Texts are edited in admin; the deck and the video are uploaded by a script.
- 2026-12-05: page layout B chosen from the prototype: a progress rail (steps, next step, "Not right now", share button) that stays on screen beside the content on wide screens, sections in the spec's order in the content column, share as a dark block at the end. On a phone the rail stacks on top with the steps folded to "Step N of 9", and a bottom bar holds Ask and Book. The chat pane carries the Fluent sparkle icon and an "AI assistant" label at its top left.

## Log

- 2026-12-05: running autonomously through the tasks at Ralph's request; adjustments come at UAT on the pull request's preview. Not merged to main.
- 2026-12-05: tasks 010 to 031 built, checked and pushed (36 investor checks). The investor chat is behind `INVESTOR_CHAT_ENABLED`, so it goes live with its privacy section.
- 2026-12-05: tasks 040 to 051 built (45 investor checks): investor chat and eval, personal connector, pipeline, alerts and the investor report. Privacy section as draft PR 260, held. Task 090: verification, lessons, launch gates, telemetry key redaction; UAT pull request opened, not merged.

- 2026-12-05: design written in a cloud session (`f197d65`); decisions recorded; `spec.md`, `plan.md`, tasks written.
- 2026-12-05: page prototype built as a private Design canvas: layouts A and B, phone, sign-in; sample data only.
- 2026-12-05: Ralph accepted the spec's assumptions; spec marked accepted.
