# Task 055: Compare

**Phase:** 4D - Planning experience
**Status:** done (2026-12-10)
**Estimated:** 1 day
**Dependencies:** 049, 050
**Tags:** react

## Goal

Compare the selected plan with its parent, the reference or a scenario on headline figures, statements and funding (FR-57, FR-61).

## Steps

1. Compare picker; side-by-side headline figures and annual statements with differences.
2. Legacy-to-plan variance bridge: timing and driver changes, labeled as not causal attribution.
3. Refuse comparisons across engine versions with a plain reason.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/compare/**`

## Acceptance Criteria

- [x] Differences match recomputed figures.
- [x] The bridge sums to the total difference.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **`src/lib/plan/compare.ts`:**
  - `effectiveInputs`: a scenario becomes one set of inputs;
  - `assertCurrentEngine`: a saved version from another plan or operating engine is refused, with a plain reason;
  - `MEASURES` and `headlines`: Year 5 revenue and EBITDA, five-year EBITDA and net income, the 24- and 60-month requirements, lowest cash, the reserve gap and month-60 cash;
  - `varianceBridge`: walks from the compared plan to this one, one input group at a time (launch timing; fees and service maturity; central budget; launch cost and working capital; capex and tax; financing, reserve and opening balances), recalculating after each step. "Other inputs" closes the bridge exactly. A group that cannot be calculated alone is carried into the next step and named there.
- **`assertComparable`** now takes any engine-version pair.
- **`src/components/plan/compare/CompareView.tsx`:**
  - picker: the parent version, the locked reference, this plan's other scenarios, and other plans;
  - headline table with differences;
  - annual statements showing the difference, this plan or the compared one;
  - the bridge, with a measure picker and the label "timing and driver changes, not causal attribution";
  - both sides are recalculated on the current engine, and this plan includes unsaved edits.
- **PlanLab:** the header Compare button is enabled. It shows the comparison in place of the views, and any tab or Close returns to them.
- **Tests:** `compare.test.ts` (5):
  - headline differences equal the recomputed measures;
  - for every measure, the bridge adds up to the total difference;
  - a single change lands in its own group;
  - a scenario equals its effective inputs;
  - another engine version is refused.
- **Verified in the browser:**
  - against the reference, a scenario and the parent version, the bridges sum to the headline difference;
  - version 3 against version 2 puts the whole difference in Central budget, where the added position is;
  - no overflow at 390 px;
  - recalculation takes about 0.25 s once compiled.
