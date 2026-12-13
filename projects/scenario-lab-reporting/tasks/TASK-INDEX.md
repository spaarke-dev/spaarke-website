# Task index

| ID | Task | Phase | Est. (h) | Depends on | Status |
|---|---|---|---|---|---|
| [001](001-report-registry-types.md) | Report, exhibit and metric registry types | 0 Library foundations | 3 | none | completed |
| [002](002-snapshot-shape.md) | Snapshot shape with lineage and lifecycle | 0 Library foundations | 4 | 001 | completed |
| [003](003-audience-policy.md) | Server-side audience policy | 0 Library foundations | 3 | 001 | completed |
| [004](004-parameter-catalog-axes.md) | Parameter catalog and axis lists in the set format | 0 Library foundations | 4 | 001 | completed |
| [005](005-scenario-state.md) | Scenario state: axis selections plus overrides | 0 Library foundations | 3 | 004 | completed |
| [006](006-renderer-base.md) | Renderer base for card, exhibit, interactive and detailed | 0 Library foundations | 4 | 001 | completed |
| [010](010-exhibit-annual-revenue.md) | Exhibit network.annual-revenue | 1 Vertical slice | 2 | 001, 002 | completed |
| [011](011-slice-lab.md) | Slice on the lab: interactive variant in the network model | 1 Vertical slice | 2 | 006, 010 | completed |
| [012](012-slice-our-pitch.md) | Slice on Our Pitch: card and exhibit | 1 Vertical slice | 3 | 006, 010 | completed |
| [013](013-slice-business-plan.md) | Slice on the Business Plan: detailed variant | 1 Vertical slice | 3 | 006, 010 | completed |
| [014](014-exhibit-export-route.md) | Static exhibit export (SVG, PNG, JSON) | 1 Vertical slice | 4 | 003, 006, 010 | completed |
| [015](015-slice-print-reconcile.md) | Slice in print and cross-surface reconciliation | 1 Vertical slice | 3 | 011, 012, 013, 014 | completed |
| [020](020-engine-profiles.md) | Engine 05.03: firm profiles per cohort | 2 Engine 05.03 | 4 | 004 | completed |
| [021](021-engine-catalog-pricing.md) | Engine 05.03: catalog pricing with target VCP | 2 Engine 05.03 | 3 | 020 | completed |
| [022](022-engine-attrition-funnel.md) | Engine 05.03: attrition and funnel feasibility | 2 Engine 05.03 | 3 | 020 | completed |
| [023](023-engine-tornado.md) | Engine 05.03: ranked tornado and combined downside | 2 Engine 05.03 | 3 | 020 | completed |
| [024](024-engine-member-alternatives.md) | Engine 05.03: member alternatives | 2 Engine 05.03 | 4 | 020 | completed |
| [025](025-draft-private-set.md) | Draft the 05.03 private set with profiles and scenarios | 2 Engine 05.03 | 3 | 021, 022, 023, 024 | in-progress (upload awaits Ralph) |
| [030](030-investor-report-registry.md) | Report definitions R0 to R5 and model mapping | 3 Investor reports | 3 | 015 | completed |
| [031](031-exhibits-member-mso.md) | Exhibits for Member Value and Firm-MSO Profitability | 3 Investor reports | 4 | 030, 024 | completed |
| [032](032-exhibits-scale-finance-capital.md) | Exhibits for Enterprise Scale, Financial Performance and Capital | 3 Investor reports | 4 | 030, 022, 023 | completed |
| [033](033-executive-summary.md) | Executive Financial Summary (R0) | 3 Investor reports | 2 | 031, 032 | completed |
| [034](034-lab-shell.md) | Lab shell: report selector, scenario bar, links and assistant context | 3 Investor reports | 4 | 030, 005 | completed |
| [035](035-report-screens.md) | Report screens R0 to R5 | 3 Investor reports | 4 | 033, 034 | completed |
| [040](040-wizard-engine.md) | Generalize the Walkthrough to N steps | 4 Wizard | 3 | 035 | completed |
| [041](041-wizard-steps.md) | Six Wizard steps and wording | 4 Wizard | 3 | 040 | completed |
| [042](042-wizard-strip-review.md) | Outcome strip, review and generate | 4 Wizard | 3 | 041 | completed |
| [050](050-print-composition.md) | Print Analysis composition and modes | 5 Print Analysis | 4 | 035 | completed |
| [051](051-print-snapshots.md) | Stored print snapshots | 5 Print Analysis | 2 | 050, 002 | completed |
| [052](052-print-reconcile.md) | Print reconciliation tests | 5 Print Analysis | 2 | 051 | completed |
| [060](060-release-store.md) | Release store and manifest | 6 Publication | 4 | 015 | completed |
| [061](061-dependency-index.md) | Dependency index | 6 Publication | 3 | 060 | completed |
| [062](062-release-admin.md) | Propose, stage, approve and roll back (staff UI) | 6 Publication | 4 | 061 | completed |
| [063](063-surfaces-on-release.md) | Investor surfaces read the release pointer | 6 Publication | 3 | 062 | completed |
| [064](064-deck-exports.md) | Investor deck on released exports | 6 Publication | 3 | 063, 014 | completed (unreleased draft) |
| [070](070-investment-module.md) | Investment module (staff-only) | 7 R6 staff-only | 4 | 032 | completed |
| [071](071-r6-staff.md) | R6 exhibits in the staff preview | 7 R6 staff-only | 3 | 070, 035 | completed |
| [080](080-approve-set-release.md) | Ralph approves the set and first release; UAT | 8 Release | 2 | 042, 052, 063 | not-started |
| [081](081-production.md) | Production deployment and verification | 8 Release | 2 | 080 | not-started |
| [100](100-contracts-for-the-summary-and-drill-down.md) | Contracts for the summary and drill-down | 10 Summary and drill-down | 3 | none | completed |
| [101](101-r0-executive-dashboard.md) | R0 executive dashboard | 10 Summary and drill-down | 3 | 100 | completed |
| [102](102-supporting-data-tables.md) | Supporting data tables | 10 Summary and drill-down | 3 | 100 | completed |
| [103](103-analysis-data-and-assumptions-views.md) | Analysis, Data and Assumptions views | 10 Summary and drill-down | 3 | 100 | completed |
| [104](104-csv-and-xlsx-export-of-data-tables.md) | CSV and XLSX export of data tables | 10 Summary and drill-down | 3 | 100 | completed |
| [105](105-print-analysis-on-the-drill-down-hierarchy.md) | Print Analysis on the drill-down hierarchy | 10 Summary and drill-down | 3 | 101, 102 | completed |
| [106](106-integration-docs-and-uat.md) | Integration, docs and UAT | 10 Summary and drill-down | 3 | 101-105 | not-started |
| [107](107-verification.md) | Verification | 10 Summary and drill-down | 3 | 106 | not-started |
| [110](110-builder-metadata-in-the-parameter-catalogue.md) | Builder metadata in the parameter catalogue | 11 Scenario Builder | 4 | none | not-started |
| [111](111-builder-shell-and-stages-1-to-6.md) | Builder shell and stages 1 to 6 | 11 Scenario Builder | 4 | 110 | not-started |
| [112](112-stage-7-review-and-readiness.md) | Stage 7 review and readiness | 11 Scenario Builder | 4 | 110 | not-started |
| [113](113-builder-integration-and-rename.md) | Builder integration and rename | 11 Scenario Builder | 4 | 111, 112 | not-started |
| [114](114-builder-verification.md) | Builder verification | 11 Scenario Builder | 4 | 113 | not-started |
| [090](090-project-wrap-up.md) | Project wrap-up | 9 Wrap-up | 2 | 081, 071, 064, 107, 114 | not-started |

Total: 53 tasks, 170 estimated hours.
