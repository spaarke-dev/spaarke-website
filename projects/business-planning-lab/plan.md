# Business Planning Lab (BP-01): plan

From [spec.md](spec.md) (approved by Ralph 2026-12-10). Phase 4 of the Engagement Method master plan, delivered in five stages, each with an exit gate. Nothing an investor sees changes in this phase.

## Approach

**Extend, don't duplicate.** The plan engine is the investor engine with schedules added around it:

| Spec concept | Built on |
|---|---|
| Cohort revenue and delivery | `network()` in `src/lib/scenario/investor.ts`, refactored into a pure cohort provider that takes optional schedules (task 041). Its legacy output is unchanged |
| Locked reference | The investor-v4 engine run on the private v06 inputs, checked against the private package like `parity.test.ts` |
| Plan seed | The current approved assumption set (`assumption-sets.ts`), its presets and its reference roles and indirect lists |
| Plan storage | Website storage: a `MaPlans` table for versions and status, private blobs for inputs and results. Never Dataverse |
| Access | `requireAdminApi` and the admin layout; approval and publication checked against Ralph's principal |
| Lab experience | The admin shell and the existing lab components (charts, tables, assumption controls), restyled only through existing tokens |
| Exports | One immutable result object feeds the screens, CSV, XLSX (`exceljs`, values only) and the PDF report |

**Contracts first.** Task 040 writes `notes/contracts.md`: the account list, schedule and provider interfaces, the plan record, the result object and the extension points (an optional `entityId`, reserved and never created). Every later task builds to it.

**Engine in `src/lib/plan/`, pure and tested.** Each schedule has its own module and `node:test` file, run by `npm run test:plan`. No figures in git: tests use the synthetic fixture; parity tests read the private packages when their folders are set.

## Stages

### Stage A: Foundations and reference

| Deliverable | Tasks | Spec |
|---|---|---|
| Plan contracts | 040 | all |
| Cohort kernel refactor | 041 | FR-52, NFR-40 |
| Locked v06 reference and parity | 042 | FR-50 |
| Plans, versions and storage | 043 | FR-51, FR-59 |

**Exit gate:** the investor lab, MLO lab and their tests unchanged; the reference reproduces the private figures within 1e-6 K; a plan can be cloned and saved.

### Stage B: Operating schedules

| Deliverable | Tasks | Spec |
|---|---|---|
| Network operating provider | 044 | FR-52 |
| Workforce and central budget | 045 | FR-53 |
| Working capital, capex and tax | 046 | FR-54 |
| Financing and book equity | 047 | FR-55 |

**Exit gate:** every schedule runs 60 months from a plan, with unit tests and validation.

### Stage C: Statements and funding

| Deliverable | Tasks | Spec |
|---|---|---|
| Three statements and integrity checks | 048 | FR-56 |
| Funding, liquidity and sensitivities | 049 | FR-57 |

**Exit gate:** the balance sheet balances, cash rolls forward, and direct and indirect CFO agree, every month, for the fixture and the seeded plan.

### Stage D: Planning experience

| Deliverable | Tasks | Spec |
|---|---|---|
| Lab shell, header and Overview (U1) | 050 | FR-61 |
| Assumptions (U2) | 051 | FR-61, FR-51 |
| Operating plan (U3) | 052 | FR-61, FR-52, FR-53, FR-54 |
| Financial statements (U4) | 053 | FR-61, FR-56 |
| Funding (U5) | 054 | FR-61, FR-57 |
| Compare | 055 | FR-57, FR-61 |

**Exit gate:** a plan built end to end in the Lab at 1440, 1024, 768 and 390 px, every chart with its table.

### Stage E: Reports and governance

| Deliverable | Tasks | Spec |
|---|---|---|
| Result object, report catalogue and CSV | 056 | FR-58 |
| XLSX workbook | 057 | FR-58 |
| PDF report | 058 | FR-58 |
| Review, approval and audit (U6) | 059 | FR-59 |
| Investor publication adapter, locked | 060 | FR-60 |
| Plan acceptance suite and isolation | 061 | NFR-42, success criteria 6 and 7 |

**Exit gate:** a plan reviewed and approved by Ralph; exports match the result object; investors get 401 or 403 on every plan route.

### Wrap-up

Task 069.

## Dependencies

- 040 before everything.
- 041 lands first and alone, in its own PR to main ([notes/coordination.md](notes/coordination.md)); 042 and 044 need it.
- 043 needs 040; 044 to 047 need 043's plan record. 045, 046 and 047 can run in parallel after 043.
- 048 needs 044 to 047; 049 needs 048.
- 050 needs 043 and 048; 051 to 054 need 050; 055 needs 049 and 050.
- 056 needs 048 and 049; 057 and 058 need 056; 059 needs 043 and 048; 060 needs 059; 061 runs last, before 069.

## Milestones

| Milestone | Done when |
|---|---|
| M4.0 Contracts | 040 done. **Done** 2026-12-10. |
| M4.1 Reference reproduced | Stage A exit gate. **Done** 2026-12-10 (private parity within 1e-6 K). |
| M4.2 Integrated statements | Stage C exit gate. **Done** 2026-12-10. |
| M4.3 Lab in review | Stage D on the PR preview. **Done**: merged in PR 304 (2026-12-10), live in production. |
| M4.4 First approved plan | Stage E exit gate, Ralph approves a plan. The working plan is seeded in production (2026-12-12); waits for Ralph's opening balances, seed confirmation and approval. |

## Risks

| Risk | Mitigation |
|---|---|
| The refactor changes the investor lab's figures | Task 041 alone, with a before-and-after test over thousands of scenarios and the private parity tests |
| Plan figures leak into git, logs or telemetry | Synthetic fixture only; parity reads private folders; no values in audit events; a grep check in 061 |
| Statements forced to balance | No plug accounts; integrity checks fail loudly and block approval |
| Shared files collide with Ralph's content changes | The coordination note: one shared-file PR first, the rest in new folders |
| Approval without real opening balances, tax or fiscal start | Required inputs block approval and show on Review (FR-59) |
| Monthly grids slow on 60 columns | Results computed once per change on the server, cached per input hash; grids virtualize only if measured slow |

## Dependency: shared financial report library (2026-12-13)

BP-03 ([scenario-lab-reporting](../scenario-lab-reporting/README.md)) makes the plan's reports the detailed variant of shared exhibits, approved plan versions into operating plan snapshots and the locked publication into a release (contracts.md, "Shared report library"). The first shared exhibit, `network.annual-revenue`, includes the plan's revenue schedule; its reconciliation test joins `test:plan`.
