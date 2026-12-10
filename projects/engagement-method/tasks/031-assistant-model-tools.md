# Task 031: Assistant scenario answers

**Phase:** 3 - Intelligence
**Status:** built; waiting on Ralph (step 8)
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

## Outcome (2026-12-09)

Built and verified locally against the model; step 8 (Ralph's review of the
redirect text and a question-bank run) is open, so the boxes above stay open
until then.

- `src/lib/scenario/what-if.ts`: the catalog as 21 levers (each with its
  range from the lab's own field, the figures it reports and the lab view),
  `runWhatIf` (one or two changes on a copy; the fee lever goes last so a
  fee with a discount comes out at the fee asked), and the reading results
  `currentFigures`, `fundingRisks` and `approachCase`. `cardText` is the same
  result as text. Tests in `what-if.test.ts` on the synthetic fixture (now
  `test-fixture.ts`, shared with `investor.test.ts`).
- `src/lib/insights/scenario-tools.ts`: the four tools (`what_if`,
  `current_figures`, `funding_risks`, `approach_case`), the runner (two
  what-ifs a question; 30 an hour per participant across the chat and the
  connector, open on a storage failure) and `SCENARIO_INSTRUCTIONS`, which
  follow the investor instructions inside the cached prefix only when the
  program has a published lab.
- `src/lib/scenario/what-if-server.ts`: the runner for one participant
  (investor programs only, under the lab's own `ownDraft` authorize; their
  working copy, or the plan before a first save) and `heldChangeFor`.
- The chat route sends `cards` (rows and a hold id, never the raw patch);
  telemetry adds card and refusal counts and lever ids only. `ScenarioCard.tsx`
  draws the card in the chat with the illustrative line.
- "Open this in the Scenario Lab": `holdChange` / `heldChange` in the store
  (row `held:<contactId>:<id>`, the patch only, 24 hours). The link carries
  the id; the lab applies it over the saved scenario with Keep this change /
  Discard, saves nothing until Keep, and drops the id from the address. An
  unknown or expired id says so.
- The personal connector registers the same four tools when the program has
  a lab; results are the card as text with the lab link.
- `notes/what-if-questions.md`: 86 questions with the expected handling.
  `engagement:check` checks the tool shapes, the rules, the wiring, the hold
  (live, against Azurite) and that the bank covers every lever: 92 checks
  and 43 scenario tests pass.

Local run (model calls, the local test set): 100 member firms (read as by
Year 5, card, no figures in the text); three changes (Walkthrough); 90%
discount (the range); valuation (Ralph, no offer to arrange it); "will you
reach 100 firms" (not a forecast); $2M fee with a 20% discount (both, fee
last); "pricing higher" (one clarifying question); conservative case and
funding risks (cards); a no-op change (says nothing changes); the card in
the pane, Open in the lab, Discard, Keep and an expired id; the connector's
tool list, a what-if and a refused lever. Two fixes came out of the run: the
fee lever's order, and the instructions now ask for which way the figures
moved rather than an explanation of the model's mechanics.

Open for Ralph: the redirect wording in `SCENARIO_INSTRUCTIONS` (rules 5 to
11) and the card's labels; a run of the full bank on the preview once a raise
campaign and its set exist there. The rate limits (6 questions a minute, 30
what-ifs an hour) are proposals.
