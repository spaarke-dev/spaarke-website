# Task 010: Workspace shell with participant avatars

**Phase:** 0 - Foundations
**Status:** not-started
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

- [ ] No public navigation on `/investor`.
- [ ] Avatars meet FR-03.
- [ ] axe clean inside the shell; no overflow at 375 px.

## Notes

Build from the site primitives and tokens; the guide's mockups are references, not specs. Phase 0 exit gate: preview deploy after 010.
