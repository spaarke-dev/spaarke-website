# BP-03 implementation plan

Plan for [spec.md](spec.md), approved for planning 2026-12-13. Architecture: [notes/contracts.md](notes/contracts.md) (L1 to L8). Decisions: [notes/decisions.md](notes/decisions.md). Tasks: [tasks/TASK-INDEX.md](tasks/TASK-INDEX.md).

## Approach

The library comes first, then one figure end to end, then the remaining exhibits. The shared contracts (registry, snapshot, audience policy, renderers) land before any report work, so the investor lab, Our Pitch, the Business Plan, print and the deck all build on the same pieces. The vertical slice, `network.annual-revenue`, proves those contracts across five surfaces before the other exhibits are written. Each phase ships behind no visible change until its own milestone, and every phase keeps the existing guards green.

## Phases

| Phase | Tasks | Deliverable | Milestone |
|---|---|---|---|
| 0 Library foundations | 001 to 006 | registry, metrics, snapshot shape, audience policy, parameter catalog and axes, renderer base | M0: contracts in code with tests; no visible change |
| 1 Vertical slice | 010 to 015 | `network.annual-revenue` on the lab, Our Pitch, Business Plan, print and a deck export | M1: the L6 suite passes for one exhibit on five surfaces. Reached 2026-12-13 (`src/lib/reports/reconcile.test.ts`). |
| 2 Engine 05.03 | 020 to 025 | profiles, catalog pricing, attrition, funnel feasibility, tornado, member alternatives; draft private set | M2: parity and legacy tests unchanged; Medium with Standard equals today's case |
| 3 Investor reports | 030 to 035 | R0 to R5 exhibits and screens, report selector, scenario bar, axis selection | M3: every model reachable; all reports update from one state |
| 4 Wizard | 040 to 042 | six-step Wizard replacing the Walkthrough | M4: a scenario built and printed by keyboard |
| 5 Print Analysis | 050 to 052 | three modes from the registry, stored print snapshots | M5: print equals screen and snapshot |
| 6 Publication | 060 to 064 | release store and manifest, dependency index, staging and rollback, surfaces on the release pointer, deck exports | M6: one release changes every investor consumer together and rolls back |
| 7 R6 staff-only | 070 to 071 | investment module and exhibits in the staff preview | M7: R6 in staff preview, absent for investors |
| 8 Release | 080 to 081 | Ralph approves the new set and first release; UAT; production | M8: live for investors |
| Wrap-up | 090 | acceptance, Lighthouse, lessons | project complete |

## Dependencies

- PR 316 (lab layout) merges before phase 3; phases 0 to 2 do not touch its files.
- Phase 1 needs phase 0. Phases 2 and 1 can run in parallel (different files) once 004 lands.
- Phase 3 needs phases 1 and 2. Phases 4 and 5 need phase 3. Phase 6 needs phase 1 and is fully used after 5. Phase 7 needs phase 3. Phase 8 needs everything before it.
- Ralph: approval of the new set version (025 drafts it, 080 approves it) and of the first release (080).

## Shared files and coordination

Rules for files other projects use are in [business-planning-lab/notes/coordination.md](../business-planning-lab/notes/coordination.md) ("Shared report library"). Kernel and engine changes run the plan and lab parity tests in the same PR. Snapshot and store changes are additive and keep old rows readable (Engagement Method C4 amendment).

## Risks

| Risk | Mitigation |
|---|---|
| Report layer breaks link-stable view ids | ids kept as evidence ids; test that every `?view=` link resolves (030) |
| Engine 05.03 shifts approved figures | Medium with Standard must equal today's case exactly on the private set (025) |
| Server rendering of charts for exports | renderers draw plain SVG from props; export route uses `react-dom/server`; fall back to the browser print path if a chart needs layout (014) |
| Release step changes how approved sets reach investors | until 063, `servedInvestorSet` stays the source; 063 switches it behind a test that both paths agree |
| Scope grows into member and website surfaces | M16: later phases get their own plans (below) |
| Investor exposure of staff-only data | audience policy on the server (003), import-graph and private-value guards extended in each phase |

## Later phases (own plans, same contracts)

1. Member engine onto the commercial contract; member and corporate exhibits and the business case lifecycle (M19); customer decks on released exports.
2. Public website exhibits from a public-audience release; the separate estimate model retired (M20).
3. Performance variant on imported actuals.
4. R6 for investors, after approved terms and counsel review (M6).

## Phase 10: Executive summary and progressive drill-down (2026-12-13)

Design: design.md, "Executive summary and progressive drill-down". Tasks 100 to 107. 100 lands the contracts (engine outputs, `DataTableDef`, `ReportTab`, `assessFunding`); 101 to 104 then run in parallel worktrees on separate files; 105 to 107 follow.

| Task | Files | After |
|---|---|---|
| 100 contracts | engine, `types.ts`, `funding-assessment.ts`, `data-tables/index.ts` | none |
| 101 R0 dashboard | `exhibits/summary*.ts`, `components/reports/SummaryDashboard.tsx`, `SvgChart.tsx` | 100 |
| 102 data tables | `src/lib/reports/data-tables/*` | 100 |
| 103 views and navigation | `ReportView.tsx`, `shell-state.ts`, `InvestorLabWorkspace.tsx` | 100 |
| 104 export | `src/lib/reports/table-export.ts`, `src/app/api/investor/lab/export/`, `components/reports/DataExport.tsx` | 100 |
| 105 print hierarchy | `print-plan.ts`, `PrintAnalysis.tsx` | 101, 102 |
| 106 integration and docs | merges, wiring, UAT script, contracts | 101 to 105 |
| 107 verification | scenarios, reconciliation, axe | 106 |

## Phase 11: Scenario Builder (2026-12-13)

Design: design.md, "Scenario Builder". Tasks 110 to 114. 110 lands the catalogue metadata, stage definitions and readiness (pure library); 111 and 112 then run in parallel on separate files; 113 integrates; 114 verifies.

| Task | Files | After |
|---|---|---|
| 110 Builder metadata | `catalog.ts` (+ test), `src/lib/scenario/builder.ts` | none |
| 111 Builder shell and stages 1 to 6 | `src/components/scenario/builder/*` (not Review) | 110 |
| 112 Stage 7 and readiness | `builder/ReviewStage.tsx`, `builder/Readiness.tsx`, review exhibits | 110 |
| 113 Integration and rename | `InvestorLab.tsx`, workspace, About copy, docs, UAT script | 111, 112 |
| 114 Verification | scenarios, warnings, save and resume, axe | 113 |
