# Task 086: Exports and the publication allowlist

**Phase:** 5D, BP-01 commercial mode
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 084, 085
**Tags:** typescript

## Goal

Exports carry the commercial schedules, and the investor allowlist moves to v5 aggregates (FR-78, FR-60).

## Steps

1. XLSX: a CommercialFees sheet; contract balances in BS and CF; CSV and PDF report sections.
2. Publication allowlist: replace discount, fee decline and margin keys with v5 aggregates; publication stays locked.
3. Tests: every cell equals the result object; allowlist test updated.
4. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/xlsx.ts`
- `src/lib/plan/reports.ts`
- `src/lib/plan/publication.ts`

## Acceptance Criteria

- [ ] Exports match the result object.
- [ ] No non-allowlisted field passes.
- [ ] Publishing stays locked.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
