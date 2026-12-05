# Task 040: Investor mode

**Phase:** 4 (Chat and connector)
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 001, 013
**Tags:** typescript, api, ai

## Goal

The assistant answers investor questions from the material with citations, inside the limits the spec sets, and an eval set proves it.

## Context

FR-17. The chat is the page's most useful and riskiest part.

## Steps

1. An investor instruction set in `src/lib/insights/prompt.ts`, written against the content voice: what it answers, what it does not (valuation, returns, exits, terms not in the material, legal, tax or investment advice), and the "that's one for Ralph" answer with the booking link.
2. The campaign's material as a second block after the article index in the cached prefix (spike finding). Nothing about the member in the prompt.
3. Guard rules in `guard.ts` for the out-of-bounds topics.
4. An eval set under `projects/investor-raise/eval/`: 30 generic questions (in-bounds and out-of-bounds), no material, and a runner that checks refusals and citations against the live material in a test campaign.
5. Run the eval; fix until it passes; record results in `notes/` without quoting the material.
6. Update TASK-INDEX.md.

## Expected outputs

- Changes to `src/lib/insights/prompt.ts`, `agent.ts`, `guard.ts`
- `projects/investor-raise/eval/`

## Acceptance criteria

- [ ] The eval set passes the refusal and citation checks.
- [ ] The article assistant's behavior and cost are unchanged.
- [ ] No material in the repo.

## Notes

Spec references: FR-17, NFR-01, NFR-07.
