# Task 085: Commercial assumptions in the Lab

**Phase:** 5D, BP-01 commercial mode
**Status:** done (2026-12-11)
**Estimated:** 2 days
**Dependencies:** 083
**Tags:** react, tailwind, accessibility

## Goal

Staff edit the fee bridge, cost lines and billing terms in the Business Planning Lab (FR-78).

## Steps

1. Assumptions: an editable fee bridge (base, options, included and excess volume, dedicated capacity, credits), cost lines, billing terms; VCP shown as analysis.
2. Funding: the mode switch and the shared seed.
3. Validation beside each field; illustrative flags block approval until resolved.
4. Playwright and axe at four widths.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/assumptions/`
- `src/components/plan/funding/`

## Acceptance Criteria

- [x] Every input shows its source and change state.
- [x] Axe clean at four widths.
- [x] Approval is blocked while material inputs are flagged illustrative.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **New plan** (`NewPlanForm.tsx`, `admin/plan/page.tsx`): the form offers "The approved commercial v2 assumptions" for each program whose v5 set is approved, and says so when none is. The plan starts in commercial mode (task 083).
- **Assumptions** (`assumptions/groups.ts`, `AssumptionsView.tsx`, `FeeBridgePanel.tsx`). In commercial mode the v4 fee, discount, fee decline, margin and delivery split give way to four groups:
  - Pricing and the fee bridge: the baseline, price adjustment (relative basis), escalation, and each catalog component's amounts (base, options, included and expected volume and its rate, dedicated capacity, reimbursables, credits). A year-one fee bridge with VCP sits above it, marked as analysis.
  - Delivery cost lines: each line's annual cost, annual change and driver, plus the floors and assurance.
  - Billing and collection: each component's term and, for advance terms, its block length; the collection lag.
  - Funding choice: the mode, the seed amount and month, and the minimum cash balance.
  - Every field shows its source and change state, and the validator's rule beside it when an edit is refused.
- **Illustrative flags:**
  - Material inputs can be flagged illustrative and later marked confirmed (`illustrative` on the schema 2 record, validated paths).
  - A flag blocks approval: the approval banner links to the flagged input, and the review checklist gains a "Commercial assumptions" item.
- **Funding** (`funding/FundingChoice.tsx`, `CapitalSchedule.tsx`):
  - The capital schedule opens with the fixed-seed or auto-sized switch. The switch decides which proposed event enters cash.
  - The auto-sized raise is set from the plan's own 24-month requirement in whole $K, when staff ask.
  - The seed is entered once: the funding choice and the seed event move together, a drifting saved plan is refused, and a scenario that changes the seed moves cash (`boundEvents`).
  - A plan scenario can no longer switch the funding mode.
- **Accessibility:**
  - Axe (WCAG 2.1 AA and best practice) is clean on every view and sub-view of a commercial plan at 1440, 1024, 768 and 390 px, with no page overflow.
  - The Positions and Nonpayroll expense tables now scroll as keyboard-reachable regions.
  - The browser check covered the fee bridge, a flag blocking approval and the funding switch, with no console errors.
- **Tests:**
  - `commercial-ui.test.ts` (7): groups, every field editable with checks passing, billing per component, the shared seed, the funding switch, illustrative flags.
  - test:plan 144, test:scenario 141, check-engagement 101; tsc, eslint and the build are clean.
- **Not in this task:**
  - Adding or removing fee components and cost lines. The structure comes from the seeded set; amounts, terms and drivers are editable.
  - XLSX sheets and the publication allowlist (task 086).
