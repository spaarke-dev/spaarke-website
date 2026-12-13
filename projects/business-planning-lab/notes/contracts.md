# Business Planning Lab: contracts

Task 040, 2026-12-10. The code is the source of truth: `src/lib/plan/types.ts`. This note explains it and lists the rules every later task builds to. Nothing here holds a plan figure, salary or reference value.

## Engine and versions

- `PLAN_ENGINE_VERSION = "plan-v1"` runs on `PLAN_OPERATING_ENGINE`, which is the investor engine's version (`investor-v4`). The plan and the investor lab use one cohort kernel (task 041); there is no second calculator.
- A plan saved on an older version is never recomputed silently. A version change needs an explicit migration, as the investor engine's `migrate` does today.
- Units: USD thousands (K) throughout. Rates are percentage points. Months run 1 to 60 from month 1 of the plan; `fiscalStart` ("YYYY-MM") maps them to dates once finance sets it.
- `inputHash(engineVersion, inputs)` in `src/lib/plan/hash.ts`: sha256 of the engine version plus the inputs with keys sorted at every level. It runs on the server only. Results are stored and found by this hash.

## Accounts and sign convention

`ACCOUNTS` lists every line of the three statements, from design BP-R07:

| Statement | Accounts |
|---|---|
| P&L (`pl.*`) | external revenue; delivery personnel, technology and other; gross profit; central payroll, payroll burden, nonpayroll, unallocated growth, reference adjustment; launch and transition; management planning EBITDA; D&A; EBIT; interest and debt fees; tax; net income |
| Balance sheet (`bs.*`) | cash, AR, other working capital, fixed assets at cost, accumulated depreciation (contra), other assets; AP, accrued tax, accrued interest, debt, other liabilities; paid-in capital, retained earnings; the two totals |
| Cash flow (`cf.*`) | direct: receipts, suppliers, payroll, launch and working capital, tax, interest; capex; equity, issuance costs, debt drawn and repaid, distributions; the subtotals. Indirect bridge (`cf.ind.*`): net income, D&A, changes in AR, other working capital, AP and accruals, debt fees, ending in indirect operating cash |

Rules:
- Revenues and inflows are positive. Costs are positive in schedules and subtracted in the P&L (`sign: -1`). Balance-sheet accounts are positive, except accumulated depreciation. Cash outflows are negative.
- Subtotals are computed by the statement engine. A schedule line may never post to a subtotal (check `no-subtotal-postings`).
- Payroll burden has its own account, separate from base salary (Ralph, 2026-12-10).
- Flows sum over a quarter or year; balances take the last month (`rollupOf`). Ratios are recomputed from the summed figures, never added up.
- There is no plug or suspense account. If a check fails, it fails.

## Plan inputs (`PlanInputs`)

| Group | Contents | Spec |
|---|---|---|
| `operating` | the investor engine's inputs (`drivers`), launches by year or by explicit month, per-cohort overrides (fee, margin, declines, ramp, collection lag, reviewed stop month), the delivery split, an optional signed-value schedule | FR-52 |
| `centralBudget` | expense lines carry amounts by year (Years 1 to 5) or by month; budget mode (legacy aggregate, detailed or stepped capacity, one at a time), burden rate, roles (positions, never named people), expense lines, unallocated growth rate, the explicit reference adjustment by year | FR-53 |
| `launchCosts` | how per-launch expense splits into setup, transition and migration | FR-52 |
| `workingCapital` | payment lags by cost class; other working capital permanent or released on a schedule | FR-54 |
| `capex` | events, with nothing capitalized until `policyApproved` | FR-54 |
| `tax` | on or off (off by default), `reviewed`, rate, loss carryforward, payment months | FR-54 |
| `financing` | funding events (equity or debt, status, included or not, debt terms), distributions | FR-55 |
| `openingBalances` | `null` until supplied: the engine then uses zeros and flags them | FR-56 |
| `reserve` | percent of peak or a fixed amount | FR-57 |
| `policies` | revenue basis (gross, net, unresolved) and issuance-cost treatment | FR-56 |

`PlanScenario` is a named patch over `operating.drivers` (base, downside, accelerated, custom). The seeded presets are the lab's Standard, Conservative and Accelerated.

## Schedules and providers

- Every schedule returns a `ScheduleResult`: flow `lines` posted to P&L and cash-flow accounts, `balances` for the balance-sheet accounts it owns, and `warnings`. A `ScheduleLine` carries its account, its 60 values and a `SourceRef`, so every statement line drills down to the rows behind it.
- Schedules run once each, in `SCHEDULE_ORDER`: operating, workforce, expenses, launch, capex, financing, working capital, tax. Each may read only those before it (`ScheduleContext`).
- `OperatingProvider` produces `OperatingMonth` rows. Each row counts launched, active and full-scope cohorts separately, and keeps contracted, activated, recognized and collected revenue apart. BP-01 registers one aggregate provider on the cohort kernel.

## Results

`PlanResult` is the one immutable object behind every screen, report and export (FR-58). It holds:
- the operating months and every schedule;
- statements by month, quarter and year;
- the funding summary;
- the checks and the warnings.

Checks run every month, within `CHECK_TOLERANCE_K` ($0.01):

| Check | Rule |
|---|---|
| `bs-balance` | total assets equal total liabilities and equity |
| `cash-rollforward` | opening cash plus net change equals closing cash |
| `cfo-direct-indirect` | direct operating cash equals the indirect bridge |
| `ebitda-legacy` | management planning EBITDA reconciles to the legacy operating contribution (when the plan has not changed the legacy drivers) |
| `opening-balance` | opening assets equal opening liabilities and equity |
| `schedule-rollforward` | each balance: opening plus movements equals closing |
| `no-subtotal-postings` | no schedule line posts to a subtotal |

`FundingSummary` holds:
- cash before and after funding;
- the reserve target, peak deficit, trough and first breach month;
- the amounts that restore zero and the reserve;
- the 24- and 60-month requirements;
- the first month of sustained positive operating cash;
- the legacy estimate, kept only as a comparison.

## Records, review and publication

- **Plan records:** `PlanRecord` is one saved version. It holds ids, status, seed, versions, input hash, scenarios and who did what, but no figures. Task 043 stores each version's inputs in its `MaPlans` version row, written in one transaction with the head. Results are immutable blobs keyed by input hash (task 048).
- **Status:** draft, under review, approved or superseded. The locked reference has `locked: true`.
- **Saving:** optimistic concurrency through the storage ETag.
- **Audit:** `PlanAuditEvent` records only ids, hashes and counts.
- **Access:** plan routes need the admin and investor roles, and answer 404 without the investor role (task 043).
- **Approval:** blocked until `REQUIRED_FOR_APPROVAL` is met: fiscal start, opening balances, a reviewed tax approach and a revenue basis. Integrity checks must also pass (FR-59). Only Ralph's principal approves.
- **Publication:** `ApprovedPublication` holds allowlisted metrics, assumptions and disclosures. It stays locked in BP-01 (FR-60). The allowlists and the lock are in `src/lib/plan/publication.ts` (task 060).

## Extension points (reserved, unused in BP-01)

- **`Dimensions`:** `entityId`, `counterparty`, `costCenter` and `serviceLine` are reserved for per-MSO financials, consolidation and eliminations. BP-01 sets only `group` (central or delivery) and `function`. The statement engine sums across dimensions.
- **Providers:** a per-MSO `OperatingProvider` can register beside the aggregate one and return the same rows with `dims.entityId`. A consolidation step would add eliminations as separate lines, so nothing is counted twice.
- **Actuals:** `PlanRecord.actualsRef` is typed `never` and is always absent. Budget versus actual attaches here later.
- **`Snapshot<T>` and the investor engine ids are unchanged.** The plan record is a separate type.

## Shared report library (amendment 2026-12-13, BP-03)

The plan joins the shared financial report library ([scenario-lab-reporting/notes/contracts.md](../../scenario-lab-reporting/notes/contracts.md)). Nothing changes in the plan engine; the changes are in how its results are identified and shown.

- **Results as snapshots.** A stored `PlanResult` (keyed by input hash) is the output of an L2 snapshot; an approved plan version is an "approved operating plan" snapshot, a draft is exploratory.
- **Reports as detailed variants.** The report and table catalog in `src/lib/plan/reports.ts` becomes the detailed variant of the matching library exhibits (for example the revenue schedule of `network.annual-revenue`, the funding tables of `funding.monthly-cash`). CSV, workbook and print keep reading it.
- **Publication as a release.** `ApprovedPublication` becomes one release in the publication manifest (L4); its allowlists become the investor audience policy for plan exhibits (L5). The lock stays until Ralph approves the publication contract.
- **Actuals.** `actualsRef` is where the actual lifecycle state attaches; the performance variant compares it with the pinned approved plan.
## Tests

- `npm run test:plan` runs `src/lib/plan/*.test.ts` with node:test.
- The synthetic fixture is `src/lib/plan/test-fixture.ts`, built on the investor test fixture. Its figures are invented.
- Parity tests against the private packages skip, saying why, when `SCENARIO_PARITY_PACKAGE` or `PLAN_REFERENCE_PACKAGE` is not set.
