# Current task

> Context recovery for investor raise sessions. Update it when a task starts, pauses or finishes.

## Quick recovery

| Field | Value |
|-------|-------|
| **Task** | none started |
| **Step** | Spec and plan drafted; waiting on the owner's approval |
| **Status** | not started |
| **Next action** | Ralph confirms the spec's two assumptions; then task 001 |

## Where the work is

- Branch `feat/investor-raise`, checked out in the worktree `C:\code_files\spaarke-website-wt-investor-raise`.

## Open items

| # | Item | Status |
|---|---|---|
| 1 | Spec assumptions: transcript retention (12 months after close) and the sender address | Awaiting Ralph |
| 2 | Azure setup: container, session secret, SendGrid sender | Task 002 |
| 3 | Investor material and counsel's disclaimer | Content work, outside the build |
| 4 | Page layout | Decided 2026-12-05: layout A, one column with the timeline at the top. Prototype (private): https://claude.ai/artifact/RqoukeSbyyU8JAzbacKymd |

## Decisions made

- 2026-12-05: owner decisions 1 to 7 recorded in `design.md`. Links carry the member's random key, not the code. Texts are edited in admin; the deck and the video are uploaded by a script.
- 2026-12-05: page layout A chosen from the prototype: one column, a progress card at the top (steps on the left, next step on the right), sections in the spec's order, share as a dark block at the end. On a phone the steps fold to "Step N of 9" with a bottom bar for Ask and Book.

## Log

- 2026-12-05: design written in a cloud session (`f197d65`); decisions recorded; `spec.md`, `plan.md`, tasks written.
- 2026-12-05: page prototype built as a private Design canvas: layouts A and B, phone, sign-in; sample data only.
