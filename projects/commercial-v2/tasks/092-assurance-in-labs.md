# Task 092: Assurance and productivity in both labs and exports

**Phase:** 5E, Release 2
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 090, 091
**Tags:** react, tailwind, accessibility

## Goal

Both labs and the exports show assurance and the productivity ledger (FR-79, FR-80).

## Steps

1. Investor lab: the workflow view becomes the productivity ledger; a delayed-readiness sensitivity.
2. Business Planning Lab: readiness gates and cost floors in the Operating plan; approval blocks for capacity shortfalls and unvalidated savings.
3. XLSX Assurance and Productivity sheets; report sections.
4. Playwright and axe at four widths.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/scenario/investor/`
- `src/components/plan/operating/`
- `src/lib/plan/xlsx.ts`

## Acceptance Criteria

- [ ] Axe clean at four widths.
- [ ] Approval blocked for a capacity shortfall.
- [ ] Exports match the result object.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
