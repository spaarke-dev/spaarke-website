# Business Planning Lab (BP-01) - AI Implementation Specification

> **Status**: Approved by Ralph, 2026-12-10
> **Created**: 2026-12-10
> **Master plan**: Phase 4 of the Engagement Method (`projects/engagement-method/spec.md`)
> **Source**: `business-plan-lab-design.md` (BP-01, 10 December 2026) and `Business_Planning_Lab_UI_UX.pdf` (screens U1 to U6). Both are private: `C:\code_files\spaarke-research\2026-12-business-planning-lab\source\`. They hold financial defaults, salaries and reference figures, so they are not copied into git.

## Executive Summary

The Business Planning Lab is an internal management mode of the existing Scenario Lab. Spaarke's staff build, adjust, review, approve and export the five-year business plan and the detailed 24-month operating budget there. One monthly engine runs 60 months and rolls them up into quarters and years. It reuses today's investor engine, assumption sets, lab components, admin shell, storage and access check. No standalone site, second calculator or parallel workbook.

The deliverables are:
- the five-year consolidated plan;
- the 24-month operating budget;
- representative Firm-MSO cohort projections;
- central workforce and expense planning;
- integrated projected P&L, balance sheet and cash flow;
- capitalization and financing requirements;
- an interactive planning experience;
- reports and Excel exports.

## Scope

### In Scope
- **Plans:** a locked historical reference, plus versioned management plans (draft, under review, approved, superseded) cloned from it or from each other.
- **Revenue and delivery:** a cohort revenue and delivery-cost forecast from the investor engine's launch schedule, with monthly overrides. It shows launched, activated, recognized and collected revenue as separate lines.
- **Central budget:**
  - workforce: roles, functions, start and end months, FTE, base salary, annual increases;
  - payroll burden as a separate assumption;
  - nonpayroll expense lines;
  - budget modes: legacy aggregate, detailed schedule or stepped capacity, mutually exclusive.
- **Launch and working capital:** launch expense and its categories; working capital (receivables and payables lags, other working capital).
- **Investment and tax:** capex with depreciation; a simple group tax schedule, off by default.
- **Financing:** equity and debt events with a status of proposed, committed or received. There is no automatic plug financing.
- **Statements:** a projected group P&L, balance sheet and cash flow each month. The balance sheet balances, and the direct and indirect operating cash flow agree.
- **Funding and liquidity:** peak deficit, trough, first breach, reserve policy, residual gap, 24- and 60-month requirements, and sensitivities recalculated with the full engine.
- **Reports:** the executive summary, assumptions register, schedules, statements, scenario comparison, reconciliation checks and approval status. They come out as CSV per table, an XLSX workbook (values only) and a printable PDF report.
- **Review and approval:** an integrity checklist, submit for review, approval by Ralph only, an audit trail, and stale-write protection.
- **Investor publication:** an allowlisted adapter that turns an approved plan into an audience-safe publication. It is locked until Ralph approves a publication contract, so the investor experience does not change in this phase.

### Out of Scope
- Individual Firm-MSO P&L, balance sheet or cash flow, entity bookkeeping, intercompany charges and eliminations.
- Member-specific staffing or service-line costing, pipeline automation, accounting integrations, actual-versus-budget.
- A detailed cap table, security classes, option vesting; tax provisioning by entity; 10-year forecasts.
- Corporate MLO revenue, unless separately approved.
- No empty navigation tabs for any of these. Stable account, cohort and provider contracts keep the extension points; an optional `entityId` is reserved and never created in this phase.

### Affected Areas
- `src/lib/scenario/`:
  - `investor.ts` (cohort kernel: refactor `network` into a pure cohort provider with optional schedules, with its outputs unchanged);
  - `assumption-sets.ts` (plan seeding from the approved set and its reference roles and indirect lists);
  - `types.ts` (a backward-compatible management plan record).
- `src/lib/plan/` (new): plan schema, operating provider, schedules, statement engine, funding, checks, export builders.
- `src/app/admin/plan/` (new): the lab's views inside the existing admin layout.
- `src/app/api/admin/plan/` (new): save, version, review, approve, export, publication.
- `src/components/scenario/` and `src/components/admin/`: reused charts, tables, assumption controls, lab chrome.
- `scripts/check-engagement.mts` or a new `scripts/check-plan.mts`: acceptance checks; `src/lib/plan/*.test.ts` unit tests.
- `package.json`: `exceljs` (MIT), the one new dependency.

## Requirements

### Functional Requirements: Phase 4, Business Planning Lab

Numbering continues the master plan. The design's IDs (BP-R01 to BP-R09) are in brackets.

50. **FR-50 Locked historical reference** [BP-R01].
    - A read-only `v06-reference / investor-v4` snapshot reproduces the legacy calculations exactly, including the simplified cash definition and the automatically sized raise.
    - Its inputs and acceptance figures live in the private reference package, never in git (contract C4).
    - Acceptance: the legacy annual table, the 24- and 60-month figures and the phased sensitivity match within 1e-6 K when the private package is present. The test skips, saying why, when it is absent.
51. **FR-51 Management plans** [BP-R02].
    - A plan is cloned from the reference, the current approved investor assumption set, or another plan.
    - The default seed is the set the Scenario Lab uses today, which matches the v07 deck (Ralph, 2026-12-10).
    - Each plan carries its scenarios (base, downside, accelerated, custom). The seeded presets match the lab's Conservative and Accelerated.
    - The reference never changes. Changing an approved plan makes a new version.
    - The proposed initial financing is a plan input labeled proposed, not committed.
52. **FR-52 Cohort revenue and delivery** [BP-R03].
    - **Launches:** annual counts generate launch months on the legacy schedule, with a monthly override mode.
    - **Formulas:** activation, anniversary age, fee step-down, delivery cost with floor, and the delivery split (personnel, technology, other) follow the design's formulas.
    - **Overrides:** optional cohort-level overrides of fee, margin, declines, ramp and payment lag.
    - **Counts:** launched, active and full scope are counted separately.
    - **Signed value:** forecast only from an explicit input, and never called ARR.
    - **No churn by default:** a reviewed cohort stop month is available, and its absence is disclosed.
    - **Reference views stay diagnostics:** workflow, portfolio, acquisition and capacity drive nothing unless a recorded override says so.
53. **FR-53 Central workforce and expense budget** [BP-R04].
    - A monthly editable schedule is seeded from the approved set's reference roles and indirect lists.
    - Each role has function, start and end month, FTE, base salary and annual increase.
    - **Payroll burden is a separate assumption** (a percentage of base salary, with an optional per-role override), so salaries and burden can be adjusted independently (Ralph, 2026-12-10). It is never applied to marketing or nonpayroll lines, and never counted again through overhead.
    - Headcount and FTE are shown separately.
    - Years 3 to 5 scale by the set's growth rate, as an unallocated growth line, until real hires are entered.
    - The Y1 legacy rounding difference shows as an explicit adjustment line.
    - Budget modes (legacy aggregate, detailed schedule, stepped capacity) are mutually exclusive.
54. **FR-54 Working capital, capex and tax** [BP-R05].
    - **Receivables and payables:** AR and AP roll forward with collection and payment lags. Billed equals earned in this phase. Payroll is paid in the current month.
    - **Capex:** events with straight-line depreciation from the in-service month. Nothing is capitalized without an approved policy.
    - **Tax:** a simple group tax with a rate, loss carryforward on or off, and a payment schedule. It is off by default, and its exclusions are shown.
    - **Validation:** inputs must be finite and nonnegative where required. Anything beyond the 60-month horizon is flagged.
55. **FR-55 Financing and book equity** [BP-R06].
    - **Events:** funding events (month, equity or debt, proceeds, issuance costs, status). Only included events enter cash.
    - **Debt:** draw, rate, repayments and interest lag. Principal repaid never exceeds the balance.
    - **Equity:** issuance costs reduce paid-in capital by default. Distributions are zero by default.
    - **Negative cash** is a shown funding shortfall, never an invented overdraft. Approval is blocked while one is unresolved, unless documented with a corrective plan.
    - The existing dilution calculator stays a staff-only diagnostic.
56. **FR-56 Three statements** [BP-R07].
    - One monthly engine produces the P&L, balance sheet and cash flow, with the design's sign convention, from explicit opening balances.
    - "Management planning EBITDA" reconciles to the legacy operating contribution.
    - **Every month:**
      - assets equal liabilities plus equity;
      - opening plus CFO, CFI and CFF equals closing cash;
      - direct CFO equals indirect CFO (all within $0.01, with no plugs).
    - **Roll-ups:** quarters and years sum the flows and take closing balances. Ratios come from aggregates, never summed margins.
    - Gross versus net revenue stays an open policy, disclosed.
57. **FR-57 Funding and sensitivities** [BP-R08].
    - **Measures:**
      - pre-financing cumulative cash and cash after scheduled funding;
      - reserve target (a percent of peak, or a fixed amount);
      - peak deficit, trough and first breach month;
      - amounts to restore zero and to restore the reserve;
      - the 24- and 60-month requirements;
      - the first sustained positive operating cash flow.
    - The historical planning estimate is shown as a comparison, not an approved raise.
    - Scenario comparisons use the same engine version. Sensitivities are deltas from the selected plan.
58. **FR-58 Reports and exports** [BP-R09].
    - The report catalogue as in the design, including the legacy-to-plan variance bridge, which shows timing and driver changes, not causal attribution.
    - All reports and exports read one immutable result object.
    - **Formats:**
      - CSV per table;
      - XLSX: Readme, Inputs, Launches, Cohorts, Workforce, Opex, WC, Capex, Financing, P&L, BS, CF, Funding, Scenarios and Checks sheets, with 60 monthly columns plus annual summaries;
      - a printable PDF of the executive and financial report, with annual summaries and separate monthly sections and no cut tables.
    - **XLSX is values only** (Ralph, 2026-12-10). It carries calculation definitions, the input snapshot, the engine version and source IDs, and says it is not an editable model.
59. **FR-59 Persistence, review and approval**.
    - **Saving:** versioned plans with immutable inputs and results on save; the server recomputes; atomic save with optimistic concurrency. A stale write is rejected, with an offer to compare or clone.
    - **Audit:** author, timestamps, input hash, engine version and parent version are recorded. Changes, approvals and exports are audited, without sensitive values in logs.
    - **Roles:** staff with the admin role view and edit drafts and submit them. Only Ralph approves and publishes (Ralph, 2026-12-10). A finance role can be added later without a schema change.
    - **Approval** is blocked while integrity checks fail or required inputs (opening balances, fiscal start, tax and accounting policy) are missing.
60. **FR-60 Controlled investor publication**.
    - An approved plan can produce an allowlisted publication: aggregate metrics and assumptions only, with disclosures, and no names, compensation, member data or internal cash breakdowns.
    - It stays locked in this phase: the investor site keeps reading uploaded assumption sets until Ralph approves the publication contract.
    - Investor scenario clones never overwrite a plan.
61. **FR-61 Planning experience** [design section 7, screens U1 to U6].
    - **Location:** `/admin/plan`, inside the existing admin layout.
    - **Header:** plan name, version, status, Compare, Save draft, Submit for review, Export.
    - **Views:**
      - Overview;
      - Assumptions (grouped by source and status, with change indicators against the parent);
      - Operating plan (Network, Workforce, Central budget, Launch & WC);
      - Financial statements (P&L, BS, CF);
      - Funding (Capital schedule, Liquidity, Sensitivities);
      - Review & reports.
    - Monthly, quarterly and annual toggles and units are display only. Grids allow precise inline editing, with a sticky header and first column, frozen totals and validation beside the field.
    - Every chart has a table counterpart.
    - Reset, leaving with unsaved changes, and publication all ask for confirmation.

### Non-Functional Requirements
- **NFR-40 Reuse.** One engine for the reference, plans and the investor lab. The cohort kernel is refactored, not copied. The 12 investor views, the MLO lab and their tests keep their behavior, apart from approved bindings.
- **NFR-41 Determinism.** Pure TypeScript, deterministic, with stable IDs and input hashes. No LLM arithmetic. The client preview runs the same engine version as the server.
- **NFR-42 Confidentiality.** No plan figures, salaries or reference values in git, logs or telemetry. Plans live in website storage (tables and private blobs), never Dataverse. The access check (FR-04) applies at the page, API, record and export level. Investors cannot reach internal routes, bundles or records.
- **NFR-43 Layout.** 1440, 1024, 768 and 390 px, with the assistant pane open or closed. Only financial tables scroll sideways. Keyboard, screen reader, contrast, no color-only meaning.
- **NFR-44 Design system.** Spaarke's existing Tailwind tokens and lab components. The PDF screens are a visual reference, not a new design system. No Fluent UI v9.

## Technical Constraints

### Tech Stack
- Next.js 16 (App Router, TypeScript), Tailwind v4, Azure Static Web Apps (standalone build, PR 281), Azure Table Storage and private Blob Storage.
- Existing modules: `src/lib/scenario/*` (investor-v4 engine, assumption sets, scenario store), `src/lib/market/auth.ts` (roles), the admin layout and components, the lab components.
- New dependency: `exceljs` (MIT).

### Key Decisions
- **Reconciled against the repository (2026-12-10):**
  - the design's v07 functions are already ported in `investor.ts`, with parity tests against the private package (`parity.test.ts`);
  - reference roles and indirect lists already exist in assumption sets;
  - persistence is website storage, not the BFF or Dataverse the design allows for;
  - the staff shell is `/admin` with Entra roles admin and investor;
  - there is no Excel library yet.
- **Cohort provider:** wrap and refactor `network()` into a pure cohort provider that accepts optional schedules; the legacy `network` output is unchanged, which a test proves.
- **Statement engine:** consumes operating schedules, never the investor UI's outputs.
- **Snapshots:** the management plan record is a new, backward-compatible record type; `Snapshot<T>` and its engine ids are unchanged.
- **Approval** is separate from investor sharing.

## Success Criteria
1. [ ] Finance can build and approve a plan without another workbook. Verify by: a full plan built, reviewed and approved in the Lab.
2. [ ] The legacy figures reproduce exactly. Verify by: private parity tests within 1e-6 K.
3. [ ] Every statement line reconciles to a schedule. Verify by: monthly balance and CFO checks, and an XLSX Checks sheet with no failures.
4. [ ] Timing changes show their liquidity effect. Verify by: moving launches and a funding event, then comparing trough and gap.
5. [ ] Complete, reviewable exports. Verify by: XLSX, CSV and PDF matching the result object; every PDF page inspected.
6. [ ] Existing labs unchanged. Verify by: existing scenario tests, `engagement:check` and a build all pass.
7. [ ] Isolation. Verify by: investor sessions get 401 or 403 on every plan route, and admins can't approve while checks fail.

## Dependencies

### Prerequisites
- The Engagement Method merged to main (done 2026-12-10, PR 296).
- The private v07 reference package (`spaarke-research/2026-12-engagement-method/source/v07-extracted`) for the parity tests.
- The current approved investor assumption set (on `inv-1`) for the default seed.

### External Dependencies
- `exceljs` on npm.
- Azure storage (existing).

### Coordination
- Phase 4 runs on `feat/business-planning-lab` (worktree `spaarke-website-wt-business-planning`).
- Shared files with `feat/engagement-method`: `src/lib/scenario/investor.ts`, `types.ts`, `assumption-sets.ts`, and the check script. The cohort-kernel refactor lands first and alone, with parity tests, and the other branch rebases on it.

## Owner Clarifications

| Topic | Question | Answer | Impact |
|-------|----------|--------|--------|
| Placement | Where does BP-01 sit? | Phase 4 of the master plan (Ralph, 2026-12-10) | FR-50 to FR-61; tasks 040 onward |
| Salaries and burden | Salaries are fully loaded (Dec 9), but the design adds payroll taxes and benefits. Which? | Separate them in the model so each can be adjusted on its own (2026-12-10) | FR-53: base salary and payroll burden are separate assumptions |
| Base case | Start from v06 legacy defaults or the current set? | Whatever the Scenario Lab and the current deck (v07) use (2026-12-10) | FR-51 seeds from the approved set; v06 stays the locked reference |
| Users and approval | Who plans, reviews, approves? | The admin role; Ralph approves and publishes (2026-12-10) | FR-59 |
| Excel | Add a library? Formulas or values? | exceljs, values only (2026-12-10) | FR-58 |

## Assumptions
- **Fiscal start and opening balances:** relative M1 to M60 with zero illustrative opening balances until supplied. Approval requires real ones.
- **Initial financing:** one proposed event in M1 at the raise decided on 2026-12-09, with no assumed later round.
- **Launch costs:** the legacy cash launch expense stays the default. The aggregate planning capital is a separate comparison, never added on top.
- **Tax, depreciation, debt, issuance costs:** editable, with zero or off defaults, shown as unresolved.
- **Revenue basis:** gross external fees, with no intercompany entries, pending finance review.
- **Ask Spaarke in the Lab:** deferred. The design makes it optional; it can follow as a read-and-explain tool after release.
- **Investor publication:** the adapter is built and locked; no change to the investor site in this phase.

## Unresolved Questions
- [ ] Fiscal year start month and actual opening balances. Blocks: approving a plan (not building one).
- [ ] Tax rate and accounting policy (capitalization, issuance costs, gross versus net). Blocks: approving a plan.
- [ ] Whether a finance lead joins before release, which would bring the finance role forward. Blocks: nothing now.

---

*AI-optimized specification. Original design: `business-plan-lab-design.md` (private).*
