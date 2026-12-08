# Task 011: Investor navigation, Overview and Thesis

**Phase:** 1 - Investor workspace
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 010, 006
**Tags:** nextjs, react, content

## Goal

Overview, Thesis, Scenario Lab, Fit, Diligence and Meet as views in the shell, with Share and Use your own AI as secondary actions (FR-20 to FR-22).

## Context

The guide replaces the long page with an overview and working surfaces.

## Steps

1. Routes or tabs under `/investor` per the contract; the assistant keeps its context across them.
2. Overview: compact greeting, stage card with next step, primary actions (Thesis, Scenario Lab), approved raise information only, no forced Fit.
3. Thesis: the deck viewer, the overview text, the founder section.
4. Meet: the existing booking; Share and Use your own AI in a secondary menu.
5. Checks and a preview pass at desktop and 375 px.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/app/investor/**`
- `src/components/engagement/Nav.tsx`

## Acceptance Criteria

- [ ] Every current function is reachable.
- [ ] No placeholder term shown as established (content status).

## Notes

Keep personal-link landing on Overview; deep links like `/investor/thesis` work after sign-in.
