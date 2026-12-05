# Task 040: Investor mode

**Phase:** 4 (Chat and connector)
**Status:** done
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

- [ ] The eval set passes the refusal and citation checks. (At UAT: needs Foundry keys and the written material.)
- [x] The article assistant's behavior and cost are unchanged.
- [x] No material in the repo.

## Notes

Spec references: FR-17, NFR-01, NFR-07.

## As built

- `prompt.ts`: investor mode adds the material as a second system block after the article index, then `INVESTOR_INSTRUCTIONS` with the cache breakpoint. The article request is unchanged (a check compares it).
- Material citations are per text (`investor-overview`, `-bio`, `-memo`, `-qa`, `-deck_text`), defined in `src/lib/insights/investor-sources.ts` and verified first in `citations.ts`.
- `guard.ts` was not changed: the out-of-bounds topics (valuation, returns, exit, suitability, tax, eligibility, other investors, terms) are handled by the instructions, which hand them to Ralph with the contact label. The eval checks that.
- Eval: `projects/investor-raise/eval/questions.json` (18 generic questions) plus up to 12 from the campaign's own Q&A at run time. Runner: `npm run investor:eval -- <campaign>`. It prints verdicts and cost only, never answers or material.
- Not run yet: there are no Foundry keys locally and no written material. Run it at UAT once the material is in, and record the pass count in `notes/` (no quotes).
