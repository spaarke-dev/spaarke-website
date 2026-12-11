# Task 060: Investor publication adapter, locked

**Phase:** 4E - Reports and governance
**Status:** completed
**Estimated:** 1 day
**Dependencies:** 059
**Tags:** typescript

## Goal

An allowlisted adapter from an approved plan to an audience-safe publication, locked in this phase (FR-60).

## Steps

1. Allowlist: aggregate metrics and assumptions with disclosures; no names, compensation, member data or internal cash breakdowns.
2. Build the adapter and its tests; the Publish action shows Locked until Ralph approves the publication contract.
3. Investor site unchanged: it keeps reading uploaded assumption sets.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/publication.ts`
- `src/lib/plan/publication.test.ts`

## Acceptance Criteria

- [x] A test proves no non-allowlisted field passes.
- [x] No investor route reads plans.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- `src/lib/plan/publication.ts` (pure): `buildPublication` turns an approved version into an `ApprovedPublication` from two allowlists. Metrics: revenue, EBITDA and gross margin for each year, five-year EBITDA, and the 24- and 60-month requirements with the reserve. Assumptions: launches per year, fee discount and decline, initial margin, delivery cost decline, activation ramp, collection lag, revenue basis. Fixed disclosures, figure-free. `assertAllowlisted` checks every key and value again.
- Locked: `PUBLICATION_LOCKED = true` in code, so unlocking is a reviewed change after Ralph approves the publication contract, not a setting. `publish()` always refuses.
- Route `/api/admin/plan/[planId]/publication`: GET a staff preview of the approved version (plan admins only); POST is always 423 Locked and writes nothing.
- The Review & reports tab shows the preview and a disabled "Publish to the investor site" button marked Locked.
- `publication.test.ts`: exactly the allowlisted fields, every kind of extra field refused, no role titles, expense labels or financing labels in the output, only approved versions, locked; and a source scan proving nothing outside the admin plan area imports the plan library or reads the plans table or blob container.
- The investor site is unchanged and keeps reading the uploaded assumption sets.
