# Task 016: Assistant aware of the view

**Phase:** 1 - Investor workspace
**Status:** not-started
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

- [ ] FR-28 acceptance.
- [ ] No scenario details sent to the model unless the participant asks about them in the chat.

## Notes

No arithmetic by the model; lab numbers it cites come from the engine output passed as context.
