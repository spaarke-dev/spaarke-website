# Task 050: Lab shell, header and Overview (U1)

**Phase:** 4D - Planning experience
**Status:** not-started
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

- [ ] Renders at 1440, 1024, 768 and 390 px.
- [ ] Every chart has a table counterpart.
- [ ] Investor sessions cannot reach the page or its bundle data.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
