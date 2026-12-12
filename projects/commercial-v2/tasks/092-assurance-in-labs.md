# Task 092: Assurance and productivity in both labs and exports

**Phase:** 5E, Release 2
**Status:** completed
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

- [x] Axe clean at four widths.
- [x] Approval blocked for a capacity shortfall.
- [x] Exports match the result object.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

Ralph chose to derive the service data from the existing inputs first (2026-12-11). Each set and plan has one delivery service whose readiness acceptance and scheduled exit come from the readiness and retirement lags. Costs are therefore unchanged, and real service records can follow when operations supply them.

- **Investor lab (v5):**
  - The workflow view is now the productivity ledger, built from the existing workflow inputs. It shows released hours allocated once, the modeled reduction marked as not cash, and projected cash only where labor spend is removed (the realization share), net of technology cost.
  - A "Readiness delayed 6 months" sensitivity raises delivery cost against the same case.
  - Investors see this only once the v5 set is approved.
- **Business Planning Lab:**
  - A "Readiness and capacity" assumption group holds the two lags, required and provided capacity (material), and whether readiness is projected. Plans seeded earlier gain the record on their first edit.
  - The Operating plan shows live Firm-MSOs by readiness gate and the floor and assurance cost.
  - The "Commercial assumptions" checklist item blocks approval on a capacity shortfall. It asks for attention when readiness is projected or savings are projected.
- **Exports:** two report tables and two workbook sheets, Assurance and Productivity, read from the same result (`src/lib/plan/assurance.ts`). The ledger is analysis and never reaches the statements.
- **Checks:**
  - test:plan 150, test:scenario 159 (1 todo, task 093), engagement check 103, lint clean.
  - Axe is clean on the v5 lab (11 views) and the Business Planning Lab (64 runs) at four widths.
  - The ledger view and the Operating rows were checked in the browser, with no console errors.
