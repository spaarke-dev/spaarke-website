# Task 086: Exports and the publication allowlist

**Phase:** 5D, BP-01 commercial mode
**Status:** completed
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

- [x] Exports match the result object.
- [x] No non-allowlisted field passes.
- [x] Publishing stays locked.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Reports and CSVs** (`reports.ts`): in commercial mode the schedules report adds five tables from the same result as the statements:
  - fees earned by component;
  - delivery cost by line;
  - billing and collection;
  - contract balances;
  - the year-one fee bridge, marked as analysis.
- **Funding measures:** they add the minimum cash balance and what is still to fund to keep it. The PDF reads the same tables.
- **Workbook** (`xlsx.ts`): a CommercialFees sheet holds those tables with annual summaries. It appears only for commercial plans (`sheetsFor`), and the Readme lists it only then. Contract assets and liabilities already reach the BS and CF sheets through `accountsFor` (task 084).
- **Publication** (`publication.ts`, `commercialAggregates` in `commercial.ts`):
  - A commercial plan publishes four v5 aggregates in place of the v4 discount, fee decline, margin and cost decline:
    - the contracted fee against the comparable baseline (percent);
    - the annual contractual escalation;
    - the gross margin at full scope in the first contract year;
    - the weighted annual change in planned delivery cost.
  - All four are ratios, never a price, a cost line or a seed amount.
  - A disclosure says what the ratios cover.
  - Legacy plans keep the v4 keys and never carry the new ones.
  - `PUBLICATION_LOCKED` stays true.
- **Tests:**
  - `xlsx.test.ts`: every cell of a commercial workbook equals its report table. Earned revenue, collected cash and contract balances equal the result object. Contract lines reach BS and CF.
  - `publication.test.ts`: the legacy and commercial allowlists, aggregate values, no figures in disclosures, publishing refused.
- **Checks:** test:plan 148, test:scenario 141, test:services 46, tsc 0, eslint clean, build compiled.
