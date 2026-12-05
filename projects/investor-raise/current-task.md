# Current task

> Context recovery for investor raise sessions. Update it when a task starts, pauses or finishes.

## Quick recovery

| Field | Value |
|-------|-------|
| **Task** | none started |
| **Step** | Spec and plan drafted; waiting on the owner's approval |
| **Status** | not started |
| **Next action** | Ralph reviews the page prototype and picks layout A or B; reviews the spec's two assumptions; then task 001 |

## Where the work is

- Branch `feat/investor-raise`, checked out in the worktree `C:\code_files\spaarke-website-wt-investor-raise`.

## Open items

| # | Item | Status |
|---|---|---|
| 1 | Spec assumptions: transcript retention (12 months after close) and the sender address | Awaiting Ralph |
| 2 | Azure setup: container, session secret, SendGrid sender | Task 002 |
| 3 | Investor material and counsel's disclaimer | Content work, outside the build |
| 4 | Page layout: A (one column, timeline at top) or B (progress rail beside the content); phone with folded steps | Prototype (private): https://claude.ai/artifact/RqoukeSbyyU8JAzbacKymd. The chosen layout becomes the reference for tasks 020 to 022 |

## Decisions made

- 2026-12-05: owner decisions 1 to 7 recorded in `design.md`. Links carry the member's random key, not the code. Texts are edited in admin; the deck and the video are uploaded by a script.

## Log

- 2026-12-05: design written in a cloud session (`f197d65`); decisions recorded; `spec.md`, `plan.md`, tasks written.
- 2026-12-05: page prototype built as a private Design canvas: layouts A and B, phone, sign-in; sample data only.
