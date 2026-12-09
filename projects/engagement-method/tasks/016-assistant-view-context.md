# Task 016: Assistant aware of the view

**Phase:** 1 - Investor workspace
**Status:** completed (2026-12-09)
**Estimated:** 3 hours
**Dependencies:** 011
**Tags:** ai, react

## Goal

The assistant receives the current view (and slide or lab view), suggests questions for it, and its citations link to the slide, section or lab view (FR-28).

## Context

Guide page 8, without Phase 3's model tools.

## Steps

1. Pass view context from the shell to the chat route; validate it server-side against what the participant may see.
2. Suggested questions per view from approved material.
3. Citation links that navigate within the workspace.
4. Checks: context never exposes a view the participant cannot see.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/investor/ChatPanel.tsx`, `src/app/api/investor/chat/**`, `src/lib/insights/**`

## Acceptance Criteria

- [x] FR-28 acceptance: the view, slide and lab view go with each question and are kept only when the participant may see them; the view's own questions come first; citations open the slide (`/investor/thesis?slide=N`) or lab view (`/investor/lab?view=<id>`) in place, keeping the conversation.
- [x] No scenario details go to the model at all: only the lab view's name. The instructions say the assistant never sees assumptions or results and does no arithmetic; for a lab number it points to the view.

## Done

- `src/lib/engagement/view-context.ts` (pure): `parseViewContext` drops a view the participant may not see (the lab before a set, diligence before Spaarke opens it, the dilution view always, slides beyond the deck), `viewOfPath`, `describeViewContext`, `labViewList` (titles and descriptions only).
- Chat route: allowance from the participant's own records (`currentSet`, `isDiligenceOpen` plus `authorize` for `ownDiligence`, the deck manifest); the slides and lab views go in the cached system block as citable places, the view line in the reader's turn only, so the cache is shared.
- `investor-sources.ts`: `investor-slide-N` and `investor-lab-<id>` citations.
- `view-detail.ts`: a client store holding a slide number or a lab view id, published by `DeckViewer` and `InvestorLabWorkspace`, read by `ChatPanel`. Both read `?slide=` and `?view=`.
- Suggested questions: a line of the approved "Suggested questions" material that starts with a view and a colon ("lab: ...") shows first on that view; other lines stay general.
- Deviation from the steps: the article sections (#overview, #founder) are not used as citation anchors, because the old-link redirects own those hashes; citations of the overview and bio open the Thesis view.

## Notes

No arithmetic by the model; lab numbers it cites come from the engine output passed as context.
