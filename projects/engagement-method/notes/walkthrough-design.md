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
- **Part 2, the business:** five questions, then the network result.
- **Finish:** a summary of the choices and the headline figures, then "Open
  in the Scenario Lab" or "Ask Spaarke about this scenario".

Eleven questions, about five minutes. A progress line reads, for example,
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

**"How would you like to start?"** Conservative, Base or Aggressive, each with
a one-line description. Base is the approved baseline. Conservative and
Aggressive are presets in the approved assumption set (the set already holds
up to 12 presets), so their values are Ralph's, approved in admin, and never
in code. Every later default comes from the approach chosen here.

Proposed fields that differ between the three approaches (Ralph sets the
values): launches by year, launch delay, activation ramp, initial discount,
annual fee reduction, initial margin, annual delivery cost reduction,
collection lag.

## Part 1: one member firm

| # | Question | Assumption | Effect shown |
|---|---|---|---|
| 1 | What kind of firm? Small, mid-sized or larger, or enter its revenue and equity partners. | `firmRevenue`, `partners`, `partnerProfit` (from approved firm profiles, or entered) | Profit per partner, Year 1 |
| 2 | How much of the firm's operating spend moves to the Firm-MSO? | `transferable` | Year-one MLO fee |
| 3 | What discount does the firm get in Year 1? | `discount` | Annual member savings |
| 4 | How much does the fee fall each year? | `feeDecline` | Five-year cumulative savings |
| 5 | What margin does the Firm-MSO start at? | `initialMargin` | Firm-MSO Year 1 gross profit |

**Result:** the firm's view: year-one fee, annual savings, profit per partner,
five-year savings, and the Firm-MSO's gross profit.

## Part 2: the business

| # | Question | Assumption | Effect shown |
|---|---|---|---|
| 6 | How many member firms by Year 5? | `launches1` to `launches5`, through the `network-size` lever; the implied launch schedule is shown and can be edited year by year | Year 5 operating Firm-MSOs, Year 5 recognized revenue |
| 7 | What mix of small, mid-sized and larger firms? | `small`, `mid`, `large` | Portfolio annualized fees |
| 8 | How quickly do services reach full scope? | `activationRamp` | 24-month financing |
| 9 | How large is the central team's budget, against the plan? | `direct1`, `direct2`, through the `central-budget` lever | 24-month financing |
| 10 | What does each launch cost? | `launchExpense` | 24-month financing |

**Result:** the five-year network and the 24-month financing need.

## What is not asked

The other 40-odd assumptions (workflow productivity, the Firm-MSO's cost
shares, lean operator, indirect share, central growth, working capital,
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

## Open questions for Ralph

1. **Firm mix and the network.** The five-year network uses one fee for every
   Firm-MSO; the mix of small, mid-sized and larger firms drives only the
   Member portfolio view. Keep question 7 as a portfolio illustration, or
   should the mix drive the network (an engine change, outside this
   project's "no second engine" rule)?
2. **Firm profiles.** Question 1 needs approved small, mid-sized and larger
   firm profiles (revenue, partners, partner profit). Use the Services
   page's typical firms, or set new ones in the assumption set?
3. **Approach presets.** Confirm the fields that differ between
   Conservative, Base and Aggressive, then set their values in admin.
