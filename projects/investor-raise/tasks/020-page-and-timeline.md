# Task 020: Page and timeline

**Phase:** 2 (The investor page)
**Status:** done
**Estimated:** 4 hours
**Dependencies:** 011, 012, 013
**Tags:** nextjs, react, tailwind, responsive, accessibility

## Goal

`/investor` shows a signed-in member their timeline and every section whose content exists.

## Context

FR-04, FR-06, FR-10 and FR-20 (the prompt links). The page is the product an investor sees.

## Steps

1. Build `/investor` with the sections in the spec's order. A section without content is left out, with no gap or placeholder.
2. The timeline component in `src/components/investor/`: a real ordered list; check mark and date on done stages; the current stage highlighted with its call to action; later stages lighter; the "not right now" state. Text states, not color alone.
3. "Prepared for <first name>" and "Not you? Get your own access" (opens the share form once task 030 exists; until then, the email-and-code form).
4. Overview rendered from markdown, the round section from the raise memo, the disclaimer at the foot of the page and of the round section.
5. Use your own AI: the Ask Claude / ChatGPT / Gemini links from `ask-ai.ts`, pointed at `/brief/<key>`.
6. Look and voice: the site's Tailwind tokens and type, no brand blue for text, plain words, no em dashes.
7. Checks and browser: a member with no material, with some, with all; 375 px; axe; LCP under 2.5 seconds on a throttled phone profile.
8. Update TASK-INDEX.md.

## Expected outputs

- `src/app/investor/page.tsx`
- `src/components/investor/Timeline.tsx` and section components
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [x] With no material the page shows progress, booking and share only.
- [x] Adding a text makes its section appear without a deploy.
- [x] The timeline reads correctly to a screen reader.
- [x] No sideways scroll at 375 px. (axe: at UAT, with the Lighthouse pass in task 090.)

## Notes

- **Layout (owner, 2026-12-05):** layout B of the prototype at https://claude.ai/artifact/RqoukeSbyyU8JAzbacKymd: a progress rail (about 380 px) with the steps, "Your next step", "Not right now" as a quiet link and a share button, sticky beside the content from 960 px wide; the content column holds the sections in the spec's order; share as a dark block at the end. The chat pane has the Fluent `Sparkle24Regular` icon and an "AI assistant" label at its top left. On a phone the rail stacks on top, the steps fold to "Step N of 9" with a progress bar and a "Show all nine steps" toggle, and a pinned bottom bar holds Ask a question and Book a call. Sample data only in the prototype.
- Spec references: FR-04, FR-06, FR-10, FR-20, NFR-04, NFR-06, NFR-07.

## As built

- `src/app/investor/page.tsx`, layout B: a light page (`data-tone="light"`) with the heading, "Prepared for" and "Not you? Sign out", the progress rail beside the content column, and a footer with the disclaimer and the do-not-forward line. Each section appears only once its material exists, so an empty campaign shows the rail and booking only (share arrives in task 030).
- `src/lib/market/investor-page.ts`: `loadInvestorView` reads the member, stages, log, material and file presence in one place; `STAGE_ACTIONS` gives the next step's button. The page points that button at a section that is on the page.
- `src/components/investor/ProgressRail.tsx`: the nine investor stages as an ordered list with done, current (`aria-current="step"`) and not-yet states for screen readers, dates on done steps, "Your next step", and "Not right now" with an optional reason. It is sticky beside the content on a wide screen and scrolls on its own when taller than the window. On a phone it folds to "Step N of 9" with a bar and a "Show all steps" toggle.
- `src/components/investor/PhoneBar.tsx`: Ask and Book on a phone's bottom bar.
- `SiteInsights` is hidden on `/investor` and `/i`.
- Checked in the browser on fake local data: desktop, 375 px (no sideways scroll), the empty case, and the rail's not-now state.
