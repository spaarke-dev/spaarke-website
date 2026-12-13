# Coordination with feat/engagement-method

Phase 4 runs on `feat/business-planning-lab` while Ralph's content-review changes land on `feat/engagement-method`. Both branches were cut from main at 76740a0 (PR 296).

## Shared files

| File | Phase 4 change | Rule |
|---|---|---|
| `src/lib/scenario/investor.ts` | Task 041 refactors `network()` into a cohort provider with optional schedules | Lands first, alone, in its own PR, with outputs proven unchanged. The other branch then merges main |
| `src/app/admin/layout.tsx` | Task 050 adds "Business plan" to the investor-role nav | Additive, one line; lands with this branch |
| `src/lib/scenario/investor.ts` | Task 049 exports `sensitivityCases()`, the case list `sensitivities()` already used; behavior unchanged (scenario and parity suites pass) | Additive; lands with this branch. Anyone editing the sensitivity cases edits them there, once |
| `src/lib/scenario/types.ts` | Task 043 adds a plan record type beside `Snapshot<T>` | Additive only; `Snapshot<T>` and engine ids unchanged |
| `src/lib/scenario/assumption-sets.ts` | Task 043 reads the reference roles and indirect lists to seed a plan | Read only; no change to the set format |
| `scripts/check-engagement.mts` | Task 061 adds plan route checks | Append only, in a separate section |
| `package.json` | `test:plan` script (040), `exceljs` (057) | Append only |

## Order

1. Task 041 PR to main, merged on Ralph's say-so.
2. `feat/engagement-method` merges main before its next PR.
3. Everything else in Phase 4 lives under `src/lib/plan/`, `src/app/admin/plan/`, `src/app/api/admin/plan/` and `src/components/plan/`, which no other branch touches.

## Private material

- v07 package: `C:\code_files\spaarke-research\2026-12-engagement-method\source\v07-extracted` (`SCENARIO_PARITY_PACKAGE`).
- BP-01 design, UI reference and, from task 042, the v06 reference package: `C:\code_files\spaarke-research\2026-12-business-planning-lab\`.

## Shared report library (BP-03, from 2026-12-13)

BP-03 builds the shared financial report library on `docs/scenario-lab-reporting-design` and later feature branches cut from main. Shared-file rules:

| File | BP-03 change | Rule |
|---|---|---|
| `src/lib/reports/`, `src/components/reports/` | new registry and renderers | BP-03 owns; BP-01 adds plan exhibits through a registry change |
| `src/lib/plan/reports.ts` | its tables become detailed variants of library exhibits | additive; ids unchanged |
| `src/lib/plan/publication.ts` | allowlists feed the library's audience policy | read only until the release manifest lands |
| `src/lib/scenario/types.ts`, `store.ts`, `commercial/stamp.ts` | snapshot gains lineage, lifecycle and hashes | additive; old rows readable |
| `src/lib/scenario/investor-v5.ts`, `commercial/*` | engine release 05.03 (profiles per cohort, attrition, funnel feasibility) | shared kernel: plan and lab parity tests must pass in the same PR |
| `src/components/scenario/investor/*`, `InvestorLabWorkspace.tsx` | report layer | after PR 316 merges |
