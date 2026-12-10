# Task 053: Page layout from UAT

**Phase:** 5 (What Ralph sees)
**Status:** done
**Estimated:** 5 hours
**Dependencies:** 020, 040
**Tags:** react, tailwind, responsive, accessibility

## Goal

The investor page reads at a glance and keeps the AI in front of the visitor, from Ralph's UAT feedback on 2026-12-05.

## Context

Ralph found the progress column took a lot of room for little use, wanted the AI pane open on the right so visitors use it, asked for section tags (Founder, Learn more, Raise, Fit, Meet), no separate round section, and a smaller calendar that can show the next months.

## Steps

1. Material: a new short text, "At a glance" (`summary`), first in the editor.
2. `ProgressStrip` replaces `ProgressRail`: one line with the current step and its button, "All steps" for the list and "Not right now".
3. `SectionTags`: sticky under the site header (its height measured into `--site-h`), the section in view marked.
4. The page in the new order: At a glance (`#round`, the memo in a closed "Read the full terms", opened by a link to `#round` or `#terms`), Founder (`#founder`, `#video`), Brief (`#overview`), Fit (`#fit`, `#more`), Meet (`#book`), Use your own AI (`#ai`, only when the chat is on), Share. The fit stage's button points at `#fit`.
5. `AiPane`: sticky on the right, open by default, folds to a slim tab and remembers it in the browser; on a phone it opens over the page from the bottom bar or a link to `#ask`. `ChatPanel` has a pane variant whose list scrolls inside the pane.
6. Calendar: `SlotPicker` shows one month with arrows (also on `/meet`), smaller day cells, and a side-by-side layout for the investor page. `INVESTOR_MEET_WINDOW_DAYS` (60) for a signed-in investor's picker, availability (`?for=investor`) and booking check; the busy-time cache refetches when a longer window asks.
7. Checks: the window in `scripts/check-meet-slots.mts`; the investor, MCP and meet suites; a browser pass at desktop and phone widths.

Second round of feedback the same day: the pane starts at its resting gap (no jump on the first scroll), the tags are one width and "Learn more" is "Brief", and a tagline under the welcome (admin text "Tagline"; the home page's category and lead when empty).

Third request, approved the same day: the Fit section becomes one card with three steps (fit, timing, what would help), each saved as the investor moves on. `FitCard` replaces `FitForm` and `MoreInfoForm`; the answer lists sit in `investor-answers.ts` so the browser does not load server code; `/api/investor/timing` and `investor.timing` are new; the more-information route takes the chosen items; the pipeline row shows "Decides: …".

Fourth request: the investor sees four phases, Review the briefing, Establish fit, Schedule a meeting and Next steps (`INVESTOR_PHASES`, `investorPhases` in `investor-page.ts`), under "Your path"; the closing stages are not shown to them. `STAGE_ACTIONS` gave way to each phase's own button. The section tags follow the page order.

Fifth request: "Your path" is one column at full width, and the current step carries its own link instead of a separate button. On a phone the AI opens full screen like the article assistant: the page behind does not scroll, the height follows the keyboard (`100dvh`), Tab stays inside, and closing returns to the same place. The AI icon is the Spaarke mark on a black rounded square (`SpaarkeMark`, shared with the article assistant's button).

## Acceptance Criteria

- [x] No progress column; the strip shows the step and its button, and "All steps" opens the list.
- [x] Tags jump to each section and stay in view.
- [x] At a glance replaces the round section; citations to `/investor#round` still land on it.
- [x] The AI pane is open on a wide screen, folds and unfolds, and opens from the phone bar.
- [x] The calendar pages through the months of a 60-day window on the investor page; `/meet` keeps 21 days.
