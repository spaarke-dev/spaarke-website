# Task 051: Assumptions view (U2)

**Phase:** 4D - Planning experience
**Status:** done (2026-12-10)
**Estimated:** 1 to 2 days
**Dependencies:** 050
**Tags:** react, tailwind, forms

## Goal

Inputs grouped (general and opening balances, network and fees, central budget, launch and working capital, capex and tax, financing and reserves) with source, units and change status against the parent (FR-61, FR-51).

## Steps

1. Grouped input tables with precise inline editing and validation beside the field.
2. Source column (reference, approved set, plan) and change indicator against the parent version; View changes and Reset group (confirmed).
3. Missing opening balances, fiscal start and accounting policies flagged as required for approval.
4. Link to view the locked reference read-only.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/assumptions/**`

## Acceptance Criteria

- [x] Every input shows its source and whether it changed.
- [x] Reset asks for confirmation.
- [x] Invalid values are refused beside the field.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Groups** (`src/components/plan/assumptions/groups.ts`):
  - the six groups: general and opening balances; network and fees; central budget; launch and working capital; capex and tax; financing and reserves;
  - network drivers keep the Scenario Lab's labels (from `views.ts`), so one assumption reads the same in both labs;
  - the lab's own reserve and opening cash are left out, because a plan takes them from its reserve policy and opening balances;
  - lists (roles, expense lines, launch months) are left for the Operating plan view (task 052).
- **Editing** (`src/lib/plan/edit.ts`):
  - inputs are read and set by path;
  - every edit runs the server's own validator (`validatePlanInputs`), so the browser refuses exactly what a save would refuse, with the rule shown beside the field ("Not applied");
  - a delivery-cost or launch-cost share rebalances the last share of its set;
  - changing the reserve basis replaces the policy;
  - opening balances are entered as a set, show the balance gap, and apply together once they balance (the validator's own `openingGap` and tolerance).
- **View** (`AssumptionsView.tsx`):
  - columns: Assumption, Value, Source, Status;
  - Source is the seed ("Reference", "Approved set" or "Copied plan") while a value equals version 1, and "This plan" after;
  - Status: required for approval, edited and not saved, changed in this version (against the parent version), or unchanged;
  - View changes filters to changed fields and adds the parent's value;
  - Reset group restores the parent's values after a confirmation;
  - what blocks approval (fiscal start, opening balances, tax review, revenue basis) is listed at the top, with links to the fields;
  - a link opens the locked reference, where every field is read-only.
- **Lab:**
  - `PlanLab` now works out unsaved state by comparing with the saved inputs, so undoing an edit by hand clears it;
  - the Assumptions view stays open even when the plan cannot calculate, so the inputs can be fixed;
  - the plan page loads the parent version and version 1 alongside the plan.
- **Verified in the browser** (local Azurite, synthetic plan):
  - a refused issuance cost (more than the proceeds) shows its rule and is not applied;
  - a tax-rate edit applies;
  - the personnel share rebalances "other";
  - an unbalanced opening set is refused with its gap, and a balanced set applies and clears that requirement;
  - View changes filters the groups;
  - Reset group asks first: declining keeps the edit, accepting restores it;
  - Save draft created version 2, whose fields read "Changed in version 2";
  - the reference is read-only (70 fields disabled, no reset);
  - no page overflow at 390 px; tables scroll inside their cards.
- **Tests:** `edit.test.ts` (8).
- **Known (dev only):** React's hydration check reports a different generated id for the Overview chart's title on first load. The server's HTML keeps a matching pair, so the chart stays labeled for screen readers. The cause is not found yet.
