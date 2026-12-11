# Task 079: Network, funding and sensitivity views

**Phase:** 5C, Investor lab
**Status:** done (2026-12-11)
**Estimated:** 2 days
**Dependencies:** 076
**Tags:** react, tailwind, accessibility

## Goal

The network, funding and sensitivity views run on v5, with the funding mode choice (FR-74, FR-75).

## Steps

1. Five-year network: earned, billed and collected revenue; counts kept apart.
2. Funding: a mode switch (fixed seed or auto-sized); the fixed-seed measures; the historical auto-sized raise as a labeled comparison.
3. Sensitivities: shared seed; the new cases; deltas from the selected scenario.
4. Every chart with its table; reserve never drawn as spend.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/scenario/investor/` (views and results)

## Acceptance Criteria

- [x] Both modes display and switch without losing inputs.
- [x] Sustainability is never asserted beyond month 60.
- [x] Axe clean at four widths.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Network:**
  - revenue earned, billed and collected by year;
  - revenue, gross profit and EBITDA;
  - the annual table (counts apart from money, contract liabilities, funding received, cash), revenue by fee component, and monthly detail.
- **Funding:**
  - a fixed seed or auto-sized raise switch in the view (also an assumption); switching changes only the mode;
  - fixed-seed measures: seed and month, lowest cash and month, first month below zero, further funding to stay above zero and to hold the minimum, months below the minimum, first sustained positive month, cash at 24;
  - the auto-sized raise as a labeled comparison in fixed-seed mode;
  - the 60-month requirement in auto-sized mode;
  - a shortfall note, a funding bridge, and the two-year table;
  - the reserve is described as a cushion, never spending; nothing is asserted beyond month 60.
- **Sensitivities:** the seven v5 cases against the plan row, with the same seed in every case: lowest cash, its change, first month below zero, the auto-sized raise and its change, first sustained positive month.

- **Lab:** `InvestorLab` takes `edition="v5"`. One set of chrome, two editions: the edition picks the engine, views, results and integer keys. v4 callers are unchanged. The guided walkthrough explains v4 assumptions, so it is hidden on v5 until release 2.
- **Staff preview:** `/admin/campaigns/[slug]/lab?edition=v5` shows the v5 lab on the v5 set, approved or not, opened on the set's default preset. A version switch sits beside the current model (part of task 080).
- **Checks:**
  - all eleven v5 views are axe clean (WCAG 2.1 AA) at 1440, 1024, 768 and 390 px, with no sideways page overflow and no error alerts, on a synthetic set in local storage (Playwright plus the repo's axe-core);
  - `views-v5.test.ts`: v5 keys only, every v5 assumption on some view, no fee decline or discount wording, and VCP and the Capability Dividend labeled as analysis everywhere they appear.
