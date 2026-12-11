# Commercial model v2 (BP-02): AI implementation specification

> **Status**: Approved by Ralph 2026-12-10
> **Created**: 2026-12-10
> **Source**: the revision 02 package (commercial model, financial calculation contract, BP-01 design revision 02, sensitivity script), archived privately in `C:\code_files\spaarke-research\2026-12-commercial-v2\source\`. The assessment is `...\2026-12-commercial-v2\assessment.md`.
> **Master plan**: Phase 5 of the Engagement Method. Requirements continue at FR-70; tasks start at 070.

## Executive Summary

Spaarke's pricing approach has changed:
- fees are priced from capability, not discounted from a firm's spend;
- price and delivery cost are planned independently;
- fees no longer step down automatically;
- savings count only when readiness is accepted and spend actually changes.

This project brings the investor Scenario Lab and the Business Planning Lab (BP-01) onto that model:
- a new engine version beside the frozen `investor-v4`;
- shared fee and cost providers plugged into the cohort kernel;
- updated investor views and BP-01 plan inputs, statements and exports.

Saved scenarios convert to the new engine. Investors see revised figures only from an assumption set Ralph approves.

## Scope

### In Scope

**Release 1: commercial semantics**
- **Engine:**
  - a new engine version, `investor-v5`, carrying the package's `commercial-v2` schema;
  - `investor-v4` frozen as the historical reference.
- **Providers and kernel:**
  - a fee provider, with components, a signed price adjustment, explicit escalation and credits, and no automatic decline;
  - an independent delivery cost provider;
  - the cohort kernel (task 041) consuming both.
- **Billing terms:** advance, same month or arrears, with contract assets and liabilities.
- **Funding:** a choice between a fixed proposed seed and the auto-sized raise, with sustainability measures.
- **Investor lab:**
  - member, Firm-MSO, network, funding and sensitivity views updated;
  - opens on the premium case;
  - illustrative labels until an approved set exists.
- **Assumption set and migration:**
  - the v5 assumption set schema, upload and approval;
  - conversion of saved investor scenarios from v4.
- **BP-01 commercial mode:**
  - a commercial plan section;
  - contract asset and liability lines;
  - three more XLSX sheets;
  - an updated publication allowlist;
  - legacy-mode plans unchanged.
- **Downstream bindings to the new fields:** AI what-if levers, insights tools, MCP tools, walkthrough and headlines.

**Release 2: assurance and realization**
- Managed Capability Assurance at cohort level: readiness states, required cost floor, retirement gating, suspension and restore.
- The productivity ledger: released hours allocated once; cash only when spend changes; human equivalent.

### Out of Scope
- **The MLO lab (`mlo-v3`).** It gets the same providers in a later phase.
- **The public `/services/estimate` calculators.** They belong to the v4 public-site work.
- **The investor Overview copy.** A separate session owns it.
- **The deck revisions.**
- **Per-entity accounting:** individual Firm-MSO P&Ls, intercompany eliminations by entity, and the parent and local allocation diagnostic. BP-01 stays on representative cohorts.
- **Corporate MLO economics,** which stay excluded from the group forecast.
- **Live service metering, actuals and accounting integration.**
- **Publishing revised figures to investors.** It stays locked until Ralph approves a v5 assumption set and the publication contract.

### Affected Areas
- `src/lib/scenario/`: `investor.ts`, new provider modules, `assumption-sets.ts`, `store.ts` (migration), `levers.ts`, `what-if*.ts`, `headlines.ts`, tests.
- `src/components/scenario/investor/`: views, results, walkthrough.
- `src/lib/plan/`: types, engine, statements, checks, results, xlsx, publication, seeding.
- `src/components/plan/`: assumptions, operating, statements, funding views.
- `src/lib/insights/`, `src/lib/mcp/`: tool and prompt bindings.
- `scripts/check-engagement.mts`.

## Requirements

### Functional Requirements

70. **FR-70 Versioned engine.**
    - `investor-v5` is a new engine module beside `investor-v4`.
    - v4 code, sets, snapshots and the BP-01 locked reference never change.
    - Acceptance: every v4 test and the private parity suite pass unchanged. In a legacy-equivalent configuration (signed adjustment equal to the old discount, decline as before, cost as fee times one minus margin), v5 reproduces v4's network, funding and sensitivity outputs within 1e-6 K.
71. **FR-71 Fee provider** (contract section 2).
    - **Annual contracted fee:**
      - the Managed Operating Capacity base;
      - optional capability fees;
      - overage above included capacity (monthly bands);
      - dedicated human capacity at approved loaded cost × (1 + markup);
      - gross reimbursables;
      - less explicit credits.
    - **Price adjustment:** signed (discount, neutral or premium) against the normalized comparable baseline.
    - **Changes over time:** none automatic. Fees change only through explicit escalation dates, scope amendments and credits.
    - **VCP** is computed as analysis only and never added to revenue. A zero baseline gives an undefined percentage.
    - Acceptance: the contract section 7 fixtures 2 and 3 pass, and changing price alone never changes cost.
72. **FR-72 Independent delivery cost** (contract section 3).
    - **Cost lines:** each has a unique ID, a classification (personnel, technology, other), a fixed or variable driver, timing and units.
    - **Totals and margin:** total external cost is the sum of the lines; margin is derived from revenue and cost.
    - **Legacy delivery cost:** treated as external for now (Ralph, 2026-12-10). Its technology and shared-services split stays visible as a disclosed classification.
    - **Validation:** duplicate cost IDs are refused.
    - Acceptance: fixture 2 at fixed cost, and a disclosed note on the classification.
73. **FR-73 Cohort kernel with providers.**
    - The kernel takes the fee and cost providers per cohort, keeping overrides and stop months.
    - **Revenue** is earned by the service activation fraction; the ramp stays a planning proxy.
    - **Cost floors** are absolute amounts, not fee percentages.
    - **Billing terms** are configurable per fee component (advance, same month, arrears):
      - receipts follow invoices and collection lag;
      - contract assets and liabilities roll forward;
      - unrelated contracts are never netted.
    - **Counts:** signed, launched, activated, earned, billed and collected are kept distinct.
    - Acceptance: the contract section 5 advance and arrears fixtures, and FR-70 parity with providers in legacy configuration.
74. **FR-74 Funding modes and sustainability.**
    - **Two modes, chosen per scenario** (Ralph, 2026-12-10):
      - (a) a fixed proposed seed in month 1, common across compared scenarios;
      - (b) the auto-sized raise as today.
    - **Fixed-seed reports:**
      - the trough and first breach month;
      - the gap to zero and to the reserve;
      - reserve breaches;
      - the first sustained positive monthly cash.
    - EBITDA, EBITA, operating cash flow, free cash flow and monthly cash are separate measures.
    - The historical auto-sized raise remains a labeled comparison in both modes.
    - Acceptance: the same seed is used across sensitivity cases; sustainability is never asserted beyond month 60.
75. **FR-75 Investor lab views.**
    - **View changes:**
      - Member economics shows the fee bridge against the comparable baseline, with the Capability Dividend leading and VCP analytical.
      - Firm-MSO economics shows a flat contracted fee, independent cost and derived margin.
      - Five-year network and funding run on FR-73 and FR-74.
      - Sensitivities share the seed and add new cases: premium acceptance, staffing and AI cost, collection delay, and delayed readiness (release 2).
      - Workflow becomes the productivity ledger in release 2; until then it shows the current view labeled illustrative.
      - Scale, budget, capacity, acquisition, portfolio and dilution keep their roles.
    - **Opening case:** the premium case (Ralph, 2026-12-10). Every figure not from an approved set is labeled illustrative.
    - **Wording:**
      - no automatic fee decline narrative;
      - "members", never "partners";
      - "independent" is not the default descriptor for law firms.
    - Acceptance: views render at 1440, 1024, 768 and 390 px, axe clean, with a table beside every chart.
76. **FR-76 v5 assumption set.**
    - The private set schema adds fee components, cost lines, billing terms, the funding mode and the presets (discount, neutral, premium, premium stress).
    - It is uploaded and versioned as sets are today, and reconciled only when Ralph approves it.
    - The investor workspace serves v5 only from an approved set. Until then it keeps v4.
    - Acceptance: a v5 set uploads and validates. An unapproved set is never served to investors.
77. **FR-77 Saved scenario conversion** (Ralph, 2026-12-10: convert).
    - Work copies, shared snapshots and named scenarios on v4 convert to v5 through an explicit, tested mapping. The v4 originals stay readable.
    - The conversion reports counts only.
    - Acceptance: a converted scenario opens on v5 with the mapping applied. Rerunning the conversion changes nothing.
78. **FR-78 BP-01 commercial mode.**
    - **Plan inputs:** plans gain a commercial plan section (FR-71 to FR-73) as a new, versioned record schema. Legacy-mode plans and the locked reference are unchanged.
    - **Statements:** they add contract assets and liabilities. The balance, cash and direct-versus-indirect checks still hold every month.
    - **Exports:** the XLSX adds CommercialFees, Assurance and Productivity sheets.
    - **Comparisons:** compare and sensitivities refuse mixed engine versions.
    - **Publication:** the allowlist replaces discount, fee decline and margin with the v5 aggregates and stays locked.
    - Acceptance: the existing BP-01 suite passes, and v5 plans pass all statement checks over 1,000 variations.
79. **FR-79 Managed Capability Assurance** (release 2, contract section 4).
    - **Per cohort and service:**
      - readiness state (not ready, pilot, accepted, suspended) and acceptance month;
      - required coverage and cost floor;
      - retained incumbent cost until retirement;
      - overlap and fallback cost.
    - **Rules:**
      - no cost retirement before both readiness acceptance and a scheduled resource exit;
      - suspension restores the required cost;
      - insufficient capacity blocks plan approval.
    - Acceptance: contract section 7 fixture 4, and a delayed-readiness stress raises cost against an otherwise identical case.
80. **FR-80 Productivity ledger** (release 2).
    - Baseline and actual human hours give released hours.
    - Released hours are allocated once: redeployed, monetized, avoided hiring, retired or unallocated.
    - Cash savings come only from removed spend, net of incremental cost.
    - The human equivalent is shown separately from cash.
    - Acceptance: contract section 7 fixture 5.
81. **FR-81 Downstream bindings.**
    - These move to v5 fields and wording:
      - AI what-if levers and previews (`levers.ts`, `what-if*.ts`);
      - insights prompt and scenario tools;
      - MCP investor tools;
      - the walkthrough steps;
      - headlines.
    - The AI may propose validated v5 patches, never approve or publish.
    - Acceptance: every v4 field reference outside the frozen v4 module is either removed or explicitly v4-only.
82. **FR-82 Fixtures.**
    - **Private fixtures** (outside git): contract section 7 fixtures 1 to 7, and the six sensitivity script cases reproduced on v5 within 1e-7 K. They run when the private package path is set and skip with a reason when it is not.
    - **Synthetic fixtures** (in git): equivalents of the same behaviors.

### Non-Functional Requirements
- **NFR-50 Reuse.** One kernel and one set of providers for the investor lab and BP-01. No formulas copied into React, decks or scripts.
- **NFR-51 Determinism and versioning.** Pure TypeScript. Model version, input hash, scenario ID and approval status travel with every output. Old snapshots are never silently recalculated.
- **NFR-52 Confidentiality.** No prices, costs, seed amounts or plan figures in git, logs or telemetry. The `engagement:check` private-value scan covers the new package.
- **NFR-53 Layout and accessibility.** Four widths, axe clean (Playwright and axe-core), no page overflow except financial tables, no color-only meaning.
- **NFR-54 Dependencies.** No new packages.

## Technical Constraints

### Tech Stack
- Next.js 16, TypeScript, Tailwind v4, Azure Static Web Apps.
- Azure Table and private Blob Storage.
- Existing modules: `src/lib/scenario/*`, `src/lib/plan/*`, the scenario store, assumption sets, the admin and investor shells.

### Key Decisions
- **Repository decisions govern.** Where the package mentions Fluent UI v9, Dataverse or a BFF, the repository's choices stand: Tailwind, website storage, `/admin` roles.
- **New version, not a mutation.** `investor-v5` sits beside v4 because sets, snapshots and caches key on the engine version.
- **Order:**
  1. contract types and fixtures;
  2. providers and kernel;
  3. investor lab and BP-01 adapters;
  4. migration and downstream bindings;
  5. release 2.
- **BP-01 is the base.** PR 304 merged to main on 2026-12-10 (7244f44), and this project builds on it.

## Success Criteria
1. [ ] **v4 untouched.** Verify by: v4 tests and private parity pass unchanged; v5 in legacy configuration reproduces v4.
2. [ ] **Price and cost independent.** Verify by: changing price alone leaves cost unchanged (fixture 2).
3. [ ] **No automatic fee decline in v5.** Verify by: a fee changes only at explicit escalation or credit events.
4. [ ] **Funding choice works.** Verify by: fixed seed and auto-sized modes both compute; sensitivities share the seed.
5. [ ] **Statements still reconcile.** Verify by: BP-01 checks pass every month for v5 plans, including advance billing.
6. [ ] **Investors see only approved v5 figures.** Verify by: an unapproved set is never served; illustrative labels show.
7. [ ] **Saved scenarios convert.** Verify by: every v4 scenario opens on v5; the originals stay readable.
8. [ ] **Release 2 gates.** Verify by: fixtures 4 and 5; delayed readiness raises cost; released hours never become cash without removed spend.
9. [ ] **No figures in git.** Verify by: the private-value scan, extended to the new package.

## Dependencies

### Prerequisites
- BP-01 merged to main (done 2026-12-10).
- The private package in `spaarke-research\2026-12-commercial-v2\source\`.

### External Dependencies
- None new. Ralph uploads the approved v5 assumption set to production storage.

## Owner Clarifications

| Topic | Question | Answer (Ralph, 2026-12-10) | Impact |
|---|---|---|---|
| Opening case | Which case does the investor lab open on? | The premium case | FR-75 default preset |
| Funding | Fixed seed or auto-sized raise? | A choice between the two; fixed seed if a choice is not feasible | FR-74 two modes |
| Delivery cost | Treat the legacy delivery cost as external? | Yes | FR-72; classification disclosed |
| Saved scenarios | Keep as v4 or convert? | Convert; few exist, mostly Ralph's | FR-77 |
| Order | Merge BP-01 first? | Yes; merged | Branch from main |
| Approvals | Who approves commercial, operations, finance and legal? | Ralph | Set and plan approval stay single-approver |

## Assumptions
- **Engine name:** `investor-v5`, carrying the `commercial-v2` schema.
- **MLO lab:** follows in a later phase on the same providers.
- **Overage:** monthly bands only. Annual bands with cumulative reconciliation are deferred.
- **Dedicated capacity markup:** the package's default is a sensitivity, not a policy.
- **Presets** in the v5 set: discount, neutral, premium and premium stress, matching the script cases.
- **Approved set status:** until Ralph approves a v5 set, investors keep the v4 lab, and the v5 lab is staff-only on `/admin/campaigns/[slug]/lab`.

## Unresolved Questions

Ralph approved the spec with these three open. Each has a default the tasks build to; any answer from Ralph replaces it.

- [ ] **VCP for investors.** Default: the member view shows the fee bridge and the Capability Dividend first, with VCP as a labeled analytical line, never revenue. Decided in task 078.
- [ ] **Auto-sized raise definition.** Default: today's definition (24-month peak plus reserve, less opening cash), with the 60-month requirement beside it as today. Decided in task 076.
- [ ] **Presets for investors.** Default: investors see the premium case and premium stress; staff see all four. Decided in task 077.

---

*AI-optimized specification. Original design: the revision 02 package (private).*
