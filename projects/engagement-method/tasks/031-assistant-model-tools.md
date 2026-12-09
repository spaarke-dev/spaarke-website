# Task 031: Assistant scenario answers

**Phase:** 3 - Intelligence
**Status:** not-started
**Estimated:** 3 to 4 days
**Dependencies:** 030; the lever library from 035 (or built here if 031 starts first)
**Tags:** ai, security, testing

## Goal

Ask Spaarke answers the what-if questions in `notes/what-if-catalog.md`, and
only those, by running the model on a copy of the investor's scenario (FR-40,
revised 2026-12-09). Everything else gets an approved redirect to the lab,
the Walkthrough, the materials or Meet. The connector offers the same tool to
outside AI.

## Context

Ralph, 2026-12-09: support the defined scenarios and anticipated questions,
but do not build an AI front end to the whole model; "we need guardrails and
answers that direct the user back to the scenario tool and materials".

## Steps

1. Lever library (`src/lib/scenario/levers.ts`), if 035 has not built it:
   each catalog lever as a pure function from typed input to an assumption
   patch, with its range and headline figures; unit tests for every lever,
   including `network-size` totals and rounding.
2. `what_if` server tool: lever ids from the fixed list, at most two;
   FR-04 access check; range and engine checks on a copy of the investor's
   current scenario; a per-investor limit; logs of counts and lever ids only.
   Returns the changes, the headline figures before and after, and the
   illustrative line in one block.
3. Reading tools: current figures, the funding sensitivities ranked, and the
   approach presets.
4. "Open this in the Scenario Lab": a short-lived, server-held change (24
   hours, this investor only) that the lab opens as unsaved changes. No
   assumption values in the address.
5. The chat's answer card, drawn from the tool result. Instructions: the
   catalog, the clarifying rules, the redirect answers (approved per FR-10),
   and no figures outside the card.
6. The connector (MCP) exposes the same `what_if` and reading tools under
   the same checks; its results carry the redirect text.
7. `notes/what-if-questions.md`: about 80 questions with the expected lever
   or redirect; a check that runs them against the assistant and must pass
   in full; add the deterministic parts (levers, ranges, refusals) to
   `engagement:check`.
8. Ralph reviews the redirect text and a run of the question bank.

## Acceptance Criteria

- [ ] Every catalog lever answers with an engine-drawn card; the model states no figure outside it.
- [ ] "What if we had 100 member firms?" asks "By Year 5?" (or accepts it), then answers with the implied launch schedule and the headline figures.
- [ ] Out-of-catalog, out-of-range, valuation and forecast questions get the approved redirects.
- [ ] The investor's saved scenario and the lab's controls never change.
- [ ] The connector gives the same answers under the same limits.
- [ ] The question bank passes in full; `engagement:check` passes.
