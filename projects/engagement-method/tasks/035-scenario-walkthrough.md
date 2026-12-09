# Task 035: Scenario Walkthrough

**Phase:** 3 - Intelligence (investor first)
**Status:** not-started
**Estimated:** 2 to 3 days
**Dependencies:** 030, 018
**Tags:** react, content, ai

## Goal

A guided Scenario Walkthrough in the investor Scenario Lab (FR-44): a step-by-
step builder that explains each element of the model in plain language, asks
for one input at a time with the starting value and its range, and shows what
it changes. It builds a law firm's example scenario first, then the full
business growth, and ends in the lab with the investor's own scenario.

## Context

The lab has 57 assumptions across eleven views. Setting them assumes the
investor already knows what each one means. The walkthrough teaches the model
while the investor builds a scenario, so the lab's figures read as the result
of choices they understand (Ralph, 2026-12-09).

## Steps

1. Detail in 030. Outline to confirm there:
   - **Part 1, one law firm:** the firm (revenue, partners, partner profit),
     what moves to the Firm-MSO (transferable spend), the fee (discount,
     annual reduction), the Firm-MSO's delivery cost and margin, then the
     result: the member's savings and the Firm-MSO's gross profit.
   - **Part 2, the business:** how many Firm-MSOs launch each year, the lean
     operator and central budget, launch capital, then the result: the
     five-year network and the 24-month funding need.
   - Each step: what the element is, why it matters, the starting value and
     its range, the input, and the effect on one headline figure.
   - The investor can skip a step (keeping the starting value), go back, and
     leave at any point; what is set so far is their working copy.
   - The walkthrough writes the same working copy as the lab (FR-12): no
     second store, no second engine.
2. Which assumptions are asked and which stay at their starting values is
   decided in 030; the rest remain in the lab for anyone who wants them.
3. The text for each step is drafted from the deck and approved by Ralph
   before it ships (FR-10).

## Expected Outputs

- A walkthrough component and its step content, entered from the lab and from Overview's "Try the Scenario Lab"
- Step text approved by Ralph

## Acceptance Criteria

- [ ] An investor can build a law firm scenario and then the full growth scenario without opening the lab's views.
- [ ] Every step explains its element, shows the range and shows the effect on a headline figure.
- [ ] Finishing, or leaving early, opens the lab with the scenario built so far.
- [ ] Every figure comes from the engine; the walkthrough does no arithmetic of its own.
- [ ] Works at 375 px and by keyboard.

## Notes

- Keep the walkthrough's scope modest: a guided path through the existing model, not a second model or a new set of views.
