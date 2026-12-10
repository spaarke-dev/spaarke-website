# Task 010: Workspace shell with participant avatars

**Phase:** 0 - Foundations
**Status:** completed (2026-12-08, branch feat/em-010-workspace-shell)
**Estimated:** 4 hours
**Dependencies:** 003
**Tags:** nextjs, react, tailwind, accessibility, responsive

## Goal

`/investor` renders in a private layout: no public header, audience toggle or banner; Spaarke mark, engagement type, participant initials at the top left, account and privacy controls, a small footer, the assistant as a foldable, resizable companion and a phone sheet (FR-03, FR-13).

## Context

Ralph's direction (2026-12-08) and the guide's mockups. Phase 1 adds the navigation and views into this shell.

## Steps

1. A route group or layout for private engagement routes that skips the site header and banner.
2. `src/components/engagement/Shell.tsx`, `Avatars.tsx` (initials, full name on hover and focus, four plus "+N" past five, an accessible label), `StageCard.tsx`, `Footer.tsx`.
3. Move the AI pane into the companion slot: fold, resize on desktop (persist width), full-screen sheet on phones (reuse the existing phone behavior).
4. Today's page content renders inside the shell unchanged.
5. axe and 375 px checks; keyboard order.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/app/investor/layout.tsx` (or a route group)
- `src/components/engagement/**`
- `src/components/investor/AiPane.tsx`

## Acceptance Criteria

- [x] No public navigation on `/investor`.
- [x] Avatars meet FR-03.
- [x] axe clean inside the shell; no overflow at 375 px.

## Notes

Build from the site primitives and tokens; the guide's mockups are references, not specs. Phase 0 exit gate: preview deploy after 010.

## Outcome (2026-12-08)

- `src/app/investor/layout.tsx` renders `Shell` (contract C3) with a session, and `PrivateFrame` (mark and footer) on the sign-in and claim pages. The root layout still draws the public banner, header and footer; the frame hides them with a scoped style (`body:has([data-private-frame])`), so no shared file changed. A route group would drop them from the HTML too; that is a larger move of the public routes.
- `src/components/engagement/`: `Shell`, `Avatars`, `StageCard`, `Footer`, `AccountMenu` (Privacy, Sign out; on a phone also the secondary actions), `InvestorAssistant` (the companion plus `OwnAi` and `connectorBase`, moved whole from the page) and `investor-workspace.ts` (`investorWorkspace()`, a request-cached load of actor, view and shown sections shared by the layout and the page; `workspaceParticipants()` from `participantsOf`, with the signed-in person always present and active).
- `stage` is `null` and `nav` is empty today: the page's progress strip and section tags already show the phase and sections. Phase 1 passes the stage and the views.
- `AiPane`: resizable from its left edge on a wide screen (drag, or the arrow keys on a focusable separator; Home and End; double-click resets), 320 to 720 px and at most half the window, width kept in `localStorage` (`inv-ai-pane-w`). Fold and the phone sheet are unchanged.
- Checked against `next dev --webpack` with Azurite (`MA_TABLE_SUFFIX=Em010`) and synthetic investors (six people: four circles and "+2"; three people: three circles): axe (WCAG 2.1 A/AA and best practice) shows no violations in the signed-in shell at 1024 px and 375 px; no horizontal overflow at 375 px; keyboard order is skip link, mark, avatars, Share, Account, page, pane; tooltips show on focus; Escape closes the menu and the phone sheet; width and fold persist across reloads.
- The top bar is sticky and measures itself (`StickyBar` sets `--site-h` on the frame), so the section tags and the AI pane rest under it and the pane fits the window at the top of the page as well as scrolled. Without it the pane's foot, and the chat's Ask button, began below the window.
- The Spaarke chat variant of the pane (`INVESTOR_CHAT_ENABLED=true` locally) was checked the same way: axe clean at 1024 px and 375 px, the pane and its Ask button inside the window, the phone sheet above the bar. With no model key locally the chat shows its "could not be reached" message, as designed; live answers were not checked.
- Known and accepted (owner, 2026-12-08): white on the site's primary blue (#5078DC) is about 4.2:1, under AA for button-size text. It affects every primary button on the site, including the sign-in page's "Email me a link"; the brand color stays.
