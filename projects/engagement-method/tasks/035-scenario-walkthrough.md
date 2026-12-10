# Task 035: Scenario Walkthrough

**Phase:** 3 - Intelligence (investor first)
**Status:** built (2026-12-09); awaiting Ralph's text approval; Conservative and Accelerated presets loaded 2026-12-09
**Estimated:** 3 to 4 days
**Dependencies:** 030, 019; Ralph's Conservative and Accelerated presets in admin
**Tags:** react, content, accessibility

## Goal

A guided Scenario Walkthrough (FR-44, `notes/walkthrough-design.md`): one
approach question (Conservative, Base, Accelerated), five questions about one
member firm, four about the business, each explained, each with a default,
each showing its effect, ending in the investor's own scenario.

## Context

The lab has 57 assumptions across eleven views. Ralph, 2026-12-09: ask
questions that explain a parameter and ask for input only where it has a core
effect on the model; always give defaults; start with the approach; the
investor should never have to enter every assumption.

## Steps

1. Lever library (`src/lib/scenario/levers.ts`), shared with task 031:
   `network-size` and `central-budget` first, with unit tests.
2. Presets: the assumption set's presets named `conservative` and
   `accelerated` (Base is the baseline), differing in the yearly launches,
   the transferable spend and the initial margin. Values are Ralph's,
   entered in admin; the check fails clearly if a preset is missing.
3. Step content (`src/components/scenario/investor/walkthrough-steps.ts`):
   title, explanation, why it matters, assumption or lever, effect figure.
   Draft the text from the deck; Ralph approves it before release (FR-10).
4. The Walkthrough component: progress line, one question per screen, the
   input at its default with its range, Keep the default, Back, Next, Skip to
   the result; the effect figure before and now, from the engine.
5. Part results and the Finish summary; "Use this scenario" writes the
   working copy (FR-12) with a confirmation if it replaces earlier changes;
   leaving early offers "Keep what I've set".
6. Entry points: the lab's "Guided walkthrough" button, Overview's "Try the
   Scenario Lab", and Ask Spaarke's redirect for three or more changes.
7. Checks in `engagement:check`; test at 1480 and 375 px and by keyboard;
   update the UAT script.

## Acceptance Criteria

- [ ] An investor builds a complete scenario in ten questions without opening the lab's views.
- [ ] Every question explains its assumption, shows its default and range, and shows the effect on a headline figure.
- [ ] Every default comes from the chosen approach; nothing not asked changes from it.
- [ ] Finishing, or leaving and keeping, writes the working copy; the lab then shows the same figures.
- [ ] Every figure comes from the engine; no arithmetic in the component.
- [ ] Works at 375 px and by keyboard; no console errors.

## Notes

- Keep it a guided path through the existing model: no second model, no new views, no AI of its own.

## Outcome (2026-12-09)

- `src/lib/scenario/levers.ts` (`network-size`, `central-budget`, the yearly launch limits shared with the lab's sliders) with five tests; `src/lib/scenario/headlines.ts` reads the eight headline figures from the engine, for the Walkthrough now and the assistant's answers in task 031.
- `walkthrough-steps.ts` holds the draft text (for Ralph's approval, FR-10); `Walkthrough.tsx` is the component; the lab opens it from "Guided walkthrough" and from `?guide=1`, which Overview's "Try the Scenario Lab" now uses.
- Verified locally with made-up test presets (kept in the scratchpad, never in git): all three starting points, nine questions, both results, 250 firms by Year 5 (a schedule that adds up exactly), Back, Keep the default, Skip, Leave (Stay, Discard, Keep), "Use this scenario" with the replace warning, and the lab showing the same 24-month financing afterwards; no overflow at 375 px; keyboard reachable; no console errors.
- `engagement:check`: 91 checks and 34 scenario tests pass.
- Open: Ralph approves the step text, and enters the `conservative` and `aggressive` presets (new Firm-MSOs, transferable spend, initial margin) in the assumption set. Until then those two show "Not yet available".
