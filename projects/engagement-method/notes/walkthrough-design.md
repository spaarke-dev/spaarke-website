# Scenario Walkthrough design (FR-44)

**Status:** draft for Ralph's review (task 030, 2026-12-09)
**Built in:** task 035

## The principle

The Walkthrough builds an investor's scenario by asking about the few
assumptions that move the model most, explaining each one as it asks. Every
question has a default, so the investor can accept it and move on. Everything
not asked stays at the approach the investor chose at the start. Nobody has to
set 57 assumptions (Ralph, 2026-12-09).

## Shape

- **Start:** choose an approach (one question).
- **Part 1, one member firm:** five questions, then the firm's result.
- **Part 2, the business:** four questions, then the network result.
- **Finish:** a summary of the choices and the headline figures, then "Open
  in the Scenario Lab" or "Ask Spaarke about this scenario".

Ten questions, about five minutes. A progress line reads, for example,
"Part 1 of 2 · Question 3 of 5".

## Each question

- A plain title, for example "How much spend moves to the Firm-MSO?"
- Two or three sentences on what the assumption is, from approved text (FR-10).
- One line on why it matters.
- The input, already set to its default, with the range shown.
- "Keep the default", Back, Next, and "Skip to the result".
- The effect on one headline figure, before and now, updated as the input
  changes. Every figure comes from the engine.

## Start: the approach

**"How would you like to start?"** Conservative, Base or Accelerated, each with
a one-line description. Base is the approved baseline. Conservative and
Accelerated are presets in the approved assumption set (the set already holds
up to 12 presets), so their values are Ralph's, approved in admin, and never
in code. Every later default comes from the approach chosen here.

What differs between the three approaches (Ralph, 2026-12-09): the number
of new Firm-MSOs (the yearly launches), the deal size (the transferable spend,
so the fee) and the margin (the initial margin). Ralph sets the Conservative
and Accelerated values in admin; everything else is the baseline in all three.

## Part 1: one member firm

| # | Question | Assumption | Effect shown |
|---|---|---|---|
| 1 | Meet the example firm: its annual revenue and equity partners, already filled in from the approved baseline, which the investor can change. | `firmRevenue`, `partners` | Profit per partner, Year 1 |
| 2 | How much of the firm's operating spend moves to the Firm-MSO? | `transferable` | Year-one MLO fee |
| 3 | What discount does the firm get in Year 1? | `discount` | Annual member savings |
| 4 | How much does the fee fall each year? | `feeDecline` | Five-year cumulative savings |
| 5 | What margin does the Firm-MSO start at? | `initialMargin` | Firm-MSO Year 1 gross profit |

**Result:** the firm's view: year-one fee, annual savings, profit per partner,
five-year savings, and the Firm-MSO's gross profit.

## Part 2: the business

| # | Question | Assumption | Effect shown |
|---|---|---|---|
| 6 | How many member firms by Year 5 (up to 500)? | `launches1` to `launches5`, through the `network-size` lever; the implied launch schedule is shown and can be edited year by year | Year 5 operating Firm-MSOs, Year 5 recognized revenue |
| 7 | How quickly do services reach full scope? | `activationRamp` | 24-month financing |
| 8 | How large is the central team's budget, against the plan? | `direct1`, `direct2`, through the `central-budget` lever | 24-month financing |
| 9 | What does each launch cost? | `launchExpense` | 24-month financing |

**Result:** the five-year network and the 24-month financing need.

## What is not asked

The other 40-odd assumptions (partner profit, the member firm mix, workflow
productivity, the Firm-MSO's cost shares, lean operator, indirect share, central growth, working capital,
collection lag, reserve, opening cash, capacity steps, delivery floor, the
acquisition funnel, baseline growth, launch delay) stay at the approach's
values. They remain in the Scenario Lab for anyone who wants them, and the
Finish summary says so with a link.

## Saving

The Walkthrough works on a draft. "Use this scenario" at the Finish, or
leaving early and choosing "Keep what I've set", writes it to the investor's
working copy (FR-12), after a confirmation if that replaces earlier changes.
No second store, no second engine. The Walkthrough has no AI of its own: its
text is approved, and Ask Spaarke can explain the current question if asked.

## Entry points

- Overview: "Try the Scenario Lab" offers "Guided walkthrough" or "Open the lab".
- The Scenario Lab: a "Guided walkthrough" button beside Share and Reset all.
- Ask Spaarke, for three or more changes at once.

## Decided (Ralph, 2026-12-09)

1. **Firm mix.** No change to the underlying model. The small, mid-sized and
   larger mix stays in the Member portfolio view (and the `firm-mix` what-if)
   and is not a Walkthrough question; deal size is covered by question 2.
2. **The example firm.** Question 1 shows the approved baseline firm's
   revenue and partners, which the investor can change. No new firm profiles.
3. **Approaches.** Conservative, Base and Accelerated differ in new
   Firm-MSOs, margin and cost path, from the deck's appendix presets (loaded 2026-12-09).
4. **Network size.** Up to 500 member firms by Year 5.
