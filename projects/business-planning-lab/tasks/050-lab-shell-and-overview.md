# Task 050: Lab shell, header and Overview (U1)

**Phase:** 4D - Planning experience
**Status:** done (2026-12-10)
**Estimated:** 2 days
**Dependencies:** 043, 048
**Tags:** nextjs, react, tailwind

## Goal

`/admin/plan` lists plans and opens one in the Lab with its header, view tabs and Overview (FR-61, U1).

## Steps

1. Plan list page: plans, versions, status, seed source; New plan (clone from reference, approved set or a plan).
2. Lab header: name, version, status, Compare, Save draft, Submit for review, Export; leaving with unsaved changes asks first.
3. View tabs: Overview, Assumptions, Operating plan, Financial statements, Funding, Review & reports.
4. Overview: Year 5 revenue and contribution, 24-month central budget, planned financing (labeled proposed), a five-year chart with its table, and a liquidity warning when there is a shortfall.
5. Results come from the server's result object for the saved inputs; edits preview with the same engine on the client.
6. Spaarke's existing tokens and lab components; the PDF screens are a reference only.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/app/admin/plan/**`
- `src/components/plan/**`

## Acceptance Criteria

- [x] Renders at 1440, 1024, 768 and 390 px.
- [x] Every chart has a table counterpart.
- [x] Investor sessions cannot reach the page or its bundle data.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Plan list** (`src/app/admin/plan/page.tsx`): plans with version, status (or "Locked reference"), source and update time. "Business plan" is added to the investor-role admin nav.
- **New plan** (`NewPlanForm.tsx`): start from the approved assumptions of a raise campaign visible to you, the locked reference, or a copy of another plan. It posts to `/api/admin/plan` and opens the new plan.
- **Plan page** (`[planId]/page.tsx`): the server calculates the saved inputs once with `calculatePlan` and the stored input hash, then passes the result to the Lab without the schedules. If calculation fails, the page shows an error rather than crashing.
- **Lab shell** (`PlanLab.tsx`):
  - Header: name, version, status, unsaved badge and units.
  - Actions: Compare, Submit for review and Export are disabled ("Coming in a later release"). Save draft is a PUT with If-Match; a conflict names the latest version and keeps the changes. The locked reference cannot be saved.
  - A scenario picker; the six view tabs (a tablist that scrolls on narrow screens).
  - "Saved result" versus "Preview, calculated in your browser": the client recalculates on the same engine.
  - The browser warns before unloading with unsaved changes, and "All plans" confirms first. The `edit` hook is ready for 051 and 052.
- **Overview** (`Overview.tsx`, figures from `src/lib/plan/overview.ts`):
  - Year 5 revenue and management planning EBITDA; the 24-month central budget; planned financing (labeled proposed when it is).
  - The five-year chart, with its table and CSV beside it.
  - A funding-shortfall alert with its month and restore amounts; a failing-checks alert; the check list; the plan's notes.
- **Verified in the browser** (dev server with webpack on local Azurite, synthetic plans and the reference):
  - The scenario switch recalculates in the browser, with no console errors.
  - The unfunded plan shows the shortfall.
  - The reference shows its legacy figures.
  - No page overflow at 1440, 1024, 768 or 390.
  - One hydration warning (chart id) appeared on the reference page's first compile only and did not recur on reloads.
- **Access, checked with signed-in headers:**
  - admin without the investor role gets 404 on the pages and the API;
  - investor without admin gets "Access denied" on the pages and 403 from the API;
  - admin with the investor role sees the plans.
- **Tests:**
  - `overview.test.ts` (4);
  - `bundle.test.ts` (2): no page, layout or route outside /admin and /api/admin imports `lib/plan` or `components/plan`, and only the plan pages and routes do.
- **Note:** Turbopack's dev server refuses this worktree's junctioned `node_modules`; run `next dev --webpack` here.
