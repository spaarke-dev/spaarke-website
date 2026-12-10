# What-if catalog and guardrails (FR-40)

**Status:** draft for Ralph's review (task 030, 2026-12-09)
**Used by:** Ask Spaarke (task 031), the Spaarke connector (task 031), the Scenario Walkthrough (task 035)

## The principle

Ask Spaarke answers the what-if questions listed here, and only these. It is
not an AI front end to the whole model. Anything else gets a short, friendly
answer that points the investor back to the Scenario Lab, the Walkthrough, the
materials, or a meeting with Ralph (Ralph, 2026-12-09: "we need guardrails and
answers that direct the user back to the scenario tool and materials").

New questions are added to this catalog as testing and investor feedback show
they are asked, one lever at a time, each with its own tests. The catalog
grows; the assistant's freedom does not.

## How an answer works

1. The assistant matches the question to one lever, or two at most, from the
   catalog, with its value. If the question is ambiguous, it asks one
   clarifying question and offers the default (for example "By Year 5?").
2. The server checks the investor's access (FR-04), checks the lever's
   value against its range, applies the lever to a copy of the investor's
   current scenario, and runs the engine. The investor's saved scenario is
   never changed.
3. The answer card shows what changed (before and after) and the lever's
   headline figures (before and after). The card is drawn from the engine's
   result, not written by the model, so the model cannot misstate a figure.
4. The assistant adds one or two sentences of plain explanation, the line
   "Illustrative figures from the Spaarke model, not a forecast," and two
   links: "Open this in the Scenario Lab" (opens the lab with the change
   applied as unsaved changes, which the investor can keep or discard) and,
   where it helps, the lab view that holds the assumption.

The model does no arithmetic, never states a figure the card does not show,
and never moves the lab's controls.

## The levers

A lever is a named, tested function from one plain input to one or more model
assumptions. The same lever library serves the assistant, the connector and
the Walkthrough (`src/lib/scenario/levers.ts`, built in task 035 or 031,
whichever starts first). Ranges are the lab's own ranges unless noted.

### Network size and pace

| Lever | Example questions | Input | Changes | Headline figures |
|---|---|---|---|---|
| `network-size` | "What if we had 100 member firms?" "What if there were 150 members by Year 5?" "What if we only reach 25 firms?" | Member firms (one member firm is one Firm-MSO) in operation by Year N (N is 3, 4 or 5; default 5), up to 500 by Year 5 within the lab's yearly launch ranges | `launches1` to `launches5`, scaled from the current schedule so the total by Year N is the number asked; whole numbers that add up exactly; later years keep the same proportion | Year 5 operating Firm-MSOs, Year 5 recognized revenue, Year 5 operating contribution, 24-month financing |
| `launch-pace` | "What if we launched twice as fast?" "Half as many launches each year?" | A multiple of the current schedule, 0.25 to 4 | `launches1` to `launches5` | as above |
| `launch-year` | "What if we launched 10 firms in Year 2?" | One year's new Firm-MSOs | that year's `launchesN` | as above |
| `launch-delay` | "What if every launch slipped six months?" | Months, 0 to 24 | `launchDelay` | 24-month financing, peak cash need, Year 5 operating Firm-MSOs |
| `activation-ramp` | "What if services take a year to reach full scope?" | Months, 1 to 18 | `activationRamp` | 24-month financing, Year 1 operating contribution |

### Pricing and member economics

| Lever | Example questions | Input | Changes | Headline figures |
|---|---|---|---|---|
| `service-fee` | "What if the average service fee were $1.2M?" | Year-one fee, $K | `transferable`, set so the fee after the initial discount is the number asked; the discount is unchanged | Year-one fee, annual member savings, Year 5 recognized revenue, 24-month financing |
| `initial-discount` | "What if members got a 25% discount?" | %, 0 to 40 | `discount` | Annual member savings, Year-one fee, Year 5 recognized revenue |
| `fee-reduction` | "What if fees fell 5% a year?" | %, 0 to 15 | `feeDecline` | Five-year cumulative savings, Year 5 gross margin |
| `transferable-spend` | "What if a firm moved $5M of spend to the Firm-MSO?" | $K | `transferable` | Year-one fee, annual member savings, profit per partner |
| `firm-profile` | "What about a firm with $50M revenue and 30 partners?" | Firm revenue, equity partners, partner profit (any of the three) | `firmRevenue`, `partners`, `partnerProfit` | Profit per partner, annual member savings |

### Delivery economics

| Lever | Example questions | Input | Changes | Headline figures |
|---|---|---|---|---|
| `starting-margin` | "What if the Firm-MSO started at a 10% margin?" | %, 0 to 50 | `initialMargin` | Year 1 gross profit, Year 5 gross margin, 24-month financing |
| `cost-reduction` | "What if delivery costs only fell 2% a year?" "What if AI cut costs faster?" | %, 0 to 25 | `costDecline` | Year 5 gross margin, Year 5 operating contribution |

### Central costs and funding

| Lever | Example questions | Input | Changes | Headline figures |
|---|---|---|---|---|
| `central-budget` | "What if the central budget were 20% higher?" | % change to the plan, -30 to +50 | `direct1`, `direct2` | 24-month financing, peak cash need |
| `central-growth` | "What if central costs grew 30% a year after Year 2?" | %, 0 to 60 | `centralGrowth` | Year 5 operating contribution |
| `launch-expense` | "What if each launch cost $400K?" | $K per Firm-MSO, 0 to 750 | `launchExpense` | 24-month financing, peak cash need |
| `working-capital` | "What if each Firm-MSO needed more working capital?" | $K per Firm-MSO, 0 to 500 | `otherWorkingCapital` | 24-month financing |
| `collection-lag` | "What if members paid two months late?" | Months, 0 to 4 | `collectionLag` | 24-month financing, peak cash need |
| `opening-cash` | "What if we started with $2M in cash?" | $K, 0 to 10,000 | `openingCash` | 24-month financing |

### Portfolio, workflow and acquisition

| Lever | Example questions | Input | Changes | Headline figures |
|---|---|---|---|---|
| `firm-mix` | "What if we had 30 small, 15 mid-sized and 5 large firms?" | Counts by size (any of the three) | `small`, `mid`, `large` | Annualized fees, annual gross profit, steady-state break-even |
| `workflow-time` | "What if a task took 5 minutes instead of 20?" | Minutes before and after, volume | `beforeMinutes`, `afterMinutes`, `workflowVolume` | Annual savings, realized savings |
| `funnel` | "What if half of designs signed?" "What if we had 40 qualified opportunities?" | Opportunities, design rate, sign rate | `qualified`, `designRate`, `signRate` | Expected signed members |

### Whole-scenario and reading questions (no lever)

| Kind | Example questions | What happens |
|---|---|---|
| Approach | "Show me the conservative case." "What does the accelerated case look like?" | Runs the approved Conservative, Base or Accelerated preset (new Firm-MSOs, deal size and margin; see the Walkthrough design) and shows the same headline figures. |
| Current figures | "What is Year 5 revenue in my scenario?" | Reads the investor's current results; nothing changes. |
| Biggest risks | "What drives the funding need most?" "What is the biggest risk?" | Reads the lab's Risk and sensitivities, ranked, and links to that view. |
| Explain | "What does activation ramp mean?" | Explains from approved text (the field's help and the materials), links to the lab view. |

## Combining and clarifying

- Two levers at most in one answer ("100 firms and a $1.2M fee"). For three
  or more: "That is a few changes at once. The Walkthrough builds a full
  scenario step by step, or you can set each one in the Scenario Lab."
- Ambiguous questions get one clarifying question with a default the
  investor can accept in one click:
  - a number of firms without a year: "By Year 5?" (default Year 5);
  - "members" or "firms": one member firm is one Firm-MSO (Ralph, 2026-12-09);
  - "fee" without a qualifier: the year-one fee after the discount;
  - "budget" without a qualifier: the central direct budget.
- A value outside a lever's range: "The model runs from X to Y for this
  assumption. The closest I can show is Y." with that answer, never a silent
  clamp.

As built (task 031, 2026-12-09), for Ralph's review:

- The defaults above are applied and stated in the answer ("Taking 100
  member firms as by the end of Year 5") rather than asked first; a
  clarifying question is kept for questions the defaults do not settle
  ("What if pricing were higher?"). One click fewer for the common case.
- Out of range: the answer gives the model's range and points to the lab;
  it does not run the closest value. Running it would show figures for a
  question the investor did not ask.
- With a fee and a discount together, the fee is set last, so it comes out
  at the fee asked under the new discount.

## Questions the assistant does not answer, and where it points

| Kind of question | Answer points to |
|---|---|
| A model assumption that is not in the catalog (for example delivery floor, capacity steps, indirect share) | "That one is in the Scenario Lab under <view>." Link to the view. |
| Building a full scenario, three or more changes, "build me a plan where..." | The Walkthrough, or the lab. |
| Saving or changing the investor's scenario | "Open this in the Scenario Lab" only; the assistant never saves. |
| Valuation, returns, ownership, dilution, round terms, use of funds beyond the materials | "That is a conversation with Ralph." Link to Meet. |
| Forecasts and likelihood ("will you hit 100 firms?", "how likely is this?") | "The lab shows what the assumptions imply; it is not a forecast." Link to the Thesis and Diligence. |
| Things the model does not cover (competitors, market size beyond the materials, pricing of other providers, macroeconomics) | The approved materials if they cover it; otherwise Meet. |
| Other investors, other engagements, Spaarke's internal data | A plain refusal (FR-04 already blocks the data). |
| Anything else off topic | A one-line redirect to the Scenario Lab, the materials and Meet. |

The redirect answers are approved text (FR-10), not improvised.

## Guardrail layers

1. **Instructions.** The assistant's instructions list the catalog, the
   clarifying rules and the redirect answers, and tell it to use the tool
   for every figure.
2. **The tool's shape.** One tool, `what_if`, takes a lever id from a fixed
   list and typed values. There is no way to pass a raw assumption name or
   a free formula.
3. **The server.** Access check (FR-04), lever ranges, the engine's own
   checks, a limit per investor (proposed: 30 what-ifs an hour), and logs
   that record counts and lever ids only, never values or figures.
4. **The card.** Figures reach the investor in a card drawn from the
   engine's result, not in model-written text.
5. **The question bank.** `notes/what-if-questions.md` (task 031) holds about
   80 test questions: in-catalog, ambiguous, out of range, out of scope and
   adversarial. Each has the expected lever or redirect. The bank runs
   before every release and must pass in full; questions from testing and
   feedback are added to it.

## The connector (outside AI)

ChatGPT or Claude, through the investor's own Spaarke connector, gets the same
`what_if` tool, the same levers, ranges, checks and limits, and the same
redirect text in its results. Nothing else is exposed. Outside AI cannot draw
our card, so the tool's result carries the figures, the changed assumptions
and the illustrative line together in one block.
