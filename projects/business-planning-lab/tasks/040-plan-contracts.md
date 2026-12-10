# Task 040: Plan contracts

**Phase:** 4A - Foundations and reference
**Status:** done (2026-12-10)
**Estimated:** 1 day
**Dependencies:** none
**Tags:** typescript, contracts

## Goal

`notes/contracts.md` and `src/lib/plan/types.ts` define what every later task builds to.

## Steps

1. Write the account list: P&L, balance sheet and cash-flow lines, their sign convention (design section 5) and the schedule each comes from.
2. Define the provider and schedule interfaces: `OperatingProvider` (cohort revenue and delivery per month), `WorkforceSchedule`, `ExpenseSchedule`, `WorkingCapitalSchedule`, `CapexSchedule`, `TaxSchedule`, `FinancingSchedule`, each taking plan inputs and returning 60 monthly rows.
3. Define the plan record: id, version, parent version, status (draft, under review, approved, superseded), seed source, engine version, input hash, author and timestamps; inputs and results stored separately.
4. Define the result object: monthly schedules, statements, roll-ups, funding measures, checks; immutable, keyed by input hash.
5. Reserve the extension points: an optional `entityId` on rows (never created in this phase), a provider registry so a later per-MSO provider plugs in beside the aggregate one, and an actuals slot left empty.
6. Add `npm run test:plan` (node:test over `src/lib/plan/*.test.ts`) and a first test that the types compile against the synthetic fixture.
7. Update TASK-INDEX.md.

## Expected Outputs

- `projects/business-planning-lab/notes/contracts.md`
- `src/lib/plan/types.ts`
- `package.json` (`test:plan`)

## Acceptance Criteria

- [x] Every FR-50 to FR-60 output maps to a named type.
- [x] No financial value appears in the contracts or the types.
- [x] `npm run test:plan` runs and passes.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- `src/lib/plan/types.ts`: engine and schema versions, the account list with its sign convention and roll-up rule, dimensions with the reserved extension points, `PlanInputs` and its groups, `PlanScenario`, schedules (`ScheduleLine`, `ScheduleResult`, `SCHEDULE_ORDER`), `OperatingProvider` and `OperatingMonth`, `PlanResult` with statements, checks and the funding summary, `PlanRecord`, audit events, `REQUIRED_FOR_APPROVAL` and `ApprovedPublication`.
- `src/lib/plan/hash.ts`: the stable input hash (server only).
- `src/lib/plan/test-fixture.ts`: the synthetic plan, with invented figures.
- `src/lib/plan/types.test.ts`: seven tests (unique accounts, roll-ups, subtotals, engine pin, schedule order, complete fixture, hash). `npm run test:plan` passes.
- `notes/contracts.md`: the rules each later task builds to.
- Added beyond the steps: `tax.reviewed`, so a reviewed decision to leave tax off can satisfy approval; payroll burden as its own P&L account.
