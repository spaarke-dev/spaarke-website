# Shared financial report library and the investor Scenario Lab (BP-03)

> **Status:** design for design v02; M1, M2, M4 to M7 accepted 2026-12-13; M16 to M20 open ([notes/decisions.md](notes/decisions.md))
> **Created:** 2026-12-13
> **Source:** owner briefs of 2026-12-13 and "Investment Economics: Reporting & Scenario Design v02", which supersedes Revision 01 and is the canonical reference for this project and its dependencies (private: `spaarke-research/2026-12-scenario-lab-reporting/source/report-design-v02.pdf`)
> **Architecture:** [notes/contracts.md](notes/contracts.md), contracts L1 to L8 for the shared report library, snapshots, variants, publication and audience policy
> **Builds on:** commercial-v2 (BP-02, Engine v05.02), Business Planning Lab (BP-01), Engagement Method, PR 316 (lab action row and About panel)

## Purpose

The project has two outcomes, in this order:

1. **A shared financial report library.** Spaarke's financial reports and exhibits are defined once, calculated by the shared engine and rendered from pinned snapshots on every surface: the Scenario Lab, Our Pitch and the investor overview, pitch and customer decks, the Business Planning Lab, member and corporate engagement, the public website and, later, performance tracking. The aim is not only that the numbers agree; it is that every surface shows the same canonical exhibit. Today the same figures come from five places: the lab engine, the plan engine, a separate public estimate model, Python copies of the older engine in the deck tooling, and hand-typed text ([notes/assessment.md](notes/assessment.md)).
2. **The investor Scenario Lab as the first consumer.** The eleven models become six reports and an Executive Financial Summary from one scenario, with a six-step Wizard and a printed Scenario Analysis. The defining test: an investor builds a scenario without help and produces a coherent presentation from it.

Both build on what exists: investor-v5 already implements the calculation contract, and the plan's report catalog, the lab's figure registry and the chart parts are the seeds of the library.

## Principles

1. **One engine.** Every figure comes from the shared engine (the kernel, investor-v5 and the plan engine, and later the member engine) and, for R6, one new pure module. Exhibits select outputs; React, print layouts and deck tooling hold no formulas.
2. **One report library.** Reports, exhibits, metric definitions, methodology and qualifications are defined once in the registry and versioned. Surfaces choose which exhibits, in which variant, for which audience; they do not redefine them.
3. **Snapshots, not live copies.** Anything published binds a pinned, hashed snapshot. Exploration forks a snapshot and never changes the canonical one.
4. **Controlled publication.** A changed approved assumption regenerates every affected artifact through a release, with a manifest, review and rollback; published material never changes silently.
5. **One scenario state** in the lab: axis selections plus overrides. All reports, the summary, the Wizard strip and print read it.
6. **Independent axes.** Firm profile, business scenario and investment assumptions each own their own inputs and combine freely.
7. **Honest results.** Headlines are computed and change with results, unfavorable ones included. Negative cash, shortfalls and unmodeled lines are shown, never hidden or plugged.
8. **Access at the data boundary.** Each exhibit declares its audiences and the server enforces them for data, renders, exports, caches and shared links. Investors see approved aggregate inputs and their own what-ifs; budgets by position, member data and staff-only valuation stay where they are.

## Architecture

The library sits between the engine and every surface ([notes/contracts.md](notes/contracts.md)):

| Layer | Responsibility | Where |
|---|---|---|
| Approved assumptions | parameters, presets, profiles, provenance | private assumption sets; parameter catalog metadata in code |
| Engine | calculates the financial facts | `src/lib/scenario/commercial/*`, `investor-v5.ts`, `src/lib/plan/*` |
| Snapshots (L2) | pinned inputs and outputs with hashes, lineage and lifecycle | scenario store, plan results, new release store |
| Report library (L1) | reports, exhibits, metrics, conclusions, methodology, qualifications | `src/lib/reports/` (new, pure) |
| Renderers (L3) | card, exhibit, interactive, detailed and performance variants; static exports | `src/components/reports/` (new), on the existing chart parts |
| Publication (L4) and audience policy (L5) | releases, manifests, dependency index, who may see what | private release store; one server-side policy |
| Surfaces | choose scenario, audience, exhibit sequence and variant; add context | lab, Our Pitch, decks, Business Plan, member and corporate labs, website |

Snapshot lifecycle: approved canonical, exploratory, validated business case, approved operating plan, actual (L2). The investor lab uses the first two; the member engagement lifecycle (representative pitch, firm-specific lab, validated business case, approved Firm-MSO plan, performance tracking) uses all five, and corporate engagement follows it with department scope.
## Information architecture

```
Investor > Scenario Lab
  Action row: Wizard | Presets | Save | Share | Reset | Print        (PR 316 row, Print added)
  Scenario bar: firm profile · business scenario · [investment case] · Engine | Model label
  Report selector: Summary | Member Value | Firm-MSO Profitability | Enterprise Scale |
                   Financial Performance | Capital Requirements | [Enterprise & Investment Value]
  About Scenario Lab (collapsed)
```

Scenario selection (the scenario bar) is separate from report selection. The summary is the default. Brackets mark the gated R6 parts (decision M6).

## Reports

Reports and their exhibits are registry entries (L1), shared with every other surface; the lab shows them in the interactive variant. Every report has the same anatomy: business question, computed headline and conclusions, key metrics, one or two charts each with a data table, the relevant editable assumptions (opening that family in place), methodology, and expandable evidence (the current models).

| Report | Question | Evidence (current models) | Notes |
|---|---|---|---|
| R0 Executive Financial Summary | What does this scenario add up to? | figures from R1 to R5 | seed, year-5 network, revenue, EBITDA, cash trough, funding gap or reserve breach; links into each report |
| R1 Member Value | Why will firms join? | Member economics | fee bridge, VCP as analysis, five-year alternatives, scale crossover, net capability benefit (new inputs, M14) |
| R2 Firm-MSO Profitability | Can Spaarke deliver profitably? | Firm-MSO economics, Productivity ledger | unit waterfall, maturity schedule after readiness and retirement, released hours versus realized savings |
| R3 Enterprise Scale | Can the network scale? | Five-year network, Central operating leverage, Capacity-based scale, Member portfolio, Member acquisition | launches and revenue, planned versus feasible launches from the funnel, network contribution against central cost |
| R4 Financial Performance | How does scale become earnings? | Five-year network, Central budget detail | five-year summary to operating EBITDA and cash; capex, tax and payables shown as not modeled (M7) |
| R5 Capital Requirements | Is the funding enough? | Funding, Risk and sensitivities | monthly cash, trough, shortfall, reserve breach, sustained positive month, ranked tornado and combined downside |
| R6 Enterprise & Investment Value | What could the investment be worth? | new | valuation matrix and ownership and proceeds bridge; staff-only until M6 |

## Presets and profiles

The set format gains three axis lists (T6). Each entry is a partial patch over its own axis fields, validated so it cannot touch another axis. The existing preset list becomes the business scenarios; Premium stress stays as a sensitivity. All values live in the private set and reach investors only when Ralph approves a new set version (`servedInvestorSet`).

Changing an axis replaces only its fields. If the investor has changed any of those fields, a diff lists them and asks before replacing them. Profiles change only profile fields; scenarios only scenario fields.

## Wizard

Six steps, replacing the two-part Walkthrough (M10) and reusing its approved wording:

1. **Starting point:** business scenario and firm profile, or an existing saved scenario; shows what each changes.
2. **Member economics:** comparable spend and scope, quote components from the target VCP or a direct quote, alternatives and demand growth.
3. **Delivery economics:** independent cost, readiness and retirement, productivity, coverage and assurance; flags unsupported savings.
4. **Scale and execution:** launches by year, ramp, delay, funnel feasibility, attrition, central cost policy.
5. **Capital:** seed, opening cash, minimum liquidity, billing and collection, explicit later financing; investment assumptions only when R6 is released.
6. **Review and generate:** every changed assumption against its axis default, validation messages, the summary, then save, print or both.

A sticky outcome strip shows year-5 revenue, EBITDA, cash trough and required capital, recalculated from the validated draft. Back and Next keep edits; Leave confirms when unsaved. Each input shows its unit, the axis default and a reset. Invalid inputs block Generate; negative cash is allowed with a warning. On a phone the strip sits below the fields. Advanced users never need the Wizard: every report edits its assumptions in place.

## Print Analysis

The printed document is titled "Spaarke Investment Economics: Scenario Analysis" and is built from the selected scenario's snapshot in one of three modes.

| Mode | Pages |
|---|---|
| Executive | cover, summary, member value, capital and cash |
| Standard | cover; Executive Financial Summary; Member Value Proposition; the Capability Dividend; Firm-MSO Unit Economics; Technology-Led Margin Expansion (labeled a target); Network and Revenue Growth; Enterprise Operating Leverage; Consolidated Financial Performance; Capital and Cash Requirements; Risk and Sensitivities; Enterprise and Investment Value (only when released) |
| Detailed | Standard plus assumptions, methodology and supporting exhibits (no diligence-class material before diligence opens) |

Print Analysis composes the registry's exhibits in the exhibit variant, the same definitions and snapshot the screens and the pitch exhibits use, in the deck's visual language (Inter Tight and Inter, blue with amber emphasis, a data table with each chart, no nested cards). Every page carries the scenario label, page number and the version line. Each print stores an immutable snapshot (L2) and records its exhibit and renderer versions, so the figures can be reproduced. Browser print to PDF in release 1 (T9).

## Other surfaces

| Surface | Today | With the library |
|---|---|---|
| Our Pitch and investor overview | hand-typed figures in approved material; a `plan:revenue` tile and chart computed at page render | cards and exhibits bound to the investor release; material references exhibit ids instead of typing figures |
| Investor deck | a claude.ai Slides artifact; figures written into slide HTML by Python copies of the older engine | slides place exhibit exports (image and data) rendered by the site from the released snapshot; the Python copies retire (M18) |
| Business Planning Lab | its own report catalog, CSV, workbook and print | its tables become the detailed variant of shared exhibits; plan versions become approved operating plan snapshots; the locked publication becomes a release |
| Member and corporate engagement | member engine outside the commercial contract; the lab is not mounted | after M19, member exhibits (for example `member.comparative-investment`) and the business case lifecycle |
| Customer decks | figures from fixture constants in a Python generator | released member exhibits, after M19 |
| Public website | a separate public estimate model with constants in git | a public-audience release, after M19 (M20) |
| Performance tracking | none | the performance variant against an approved operating plan, once actuals are imported |

## Access

| Surface | Investor | Staff |
|---|---|---|
| R0 to R5, Wizard, print | yes, on the approved set | yes, all presets |
| R6 and investment inputs | no until M6 | yes |
| Full approved plan | only with the per-contact Business Plan grant | yes |
| Detailed budget, member data | no | Business Plan |

The audience policy (L5) enforces this on the server for data, renders, exports, caches and shared links. The assistant keeps its Meet rule for valuation and terms until M6 releases R6 (FR-40).

## Delivery phases

1. **Library foundations:** registry, metric definitions, snapshot shape with lineage and lifecycle, renderer interfaces, audience policy, parameter catalog, axis lists in the set format. Published as contracts before any parallel report work. No visible change.
2. **Vertical slice:** `network.annual-revenue` end to end on the lab, Our Pitch, the Business Plan revenue schedule, Print Analysis and a deck export, with cross-surface reconciliation (L8 step 1).
3. **Engine 05.03:** profiles per cohort, catalog pricing with target VCP, attrition, funnel feasibility, ranked tornado, member alternatives; parity and legacy tests unchanged.
4. **Investor reports:** R0 to R5 exhibits and screens over the current models; report selector and scenario bar.
5. **Wizard:** six steps and the outcome strip, replacing the Walkthrough.
6. **Print Analysis:** three modes from the registry, stored snapshot.
7. **Publication:** release manifest, dependency index, staging, rollback; investor deck moves to released exports (M17, M18).
8. **R6, staff-only:** investment module and exhibits.
9. **Later phases (own plans):** member engine onto the commercial contract and member exhibits (M19); customer decks; public website (M20); performance variant.

## Test strategy

- **Engine:** the design's fixtures on synthetic inputs (quote sum and VCP, released hours and FTE, planned launches, readiness and retirement timing, price never changes cost, no silent funding plug, advance receipts and arrears reconcile), plus the existing parity, legacy and private tests.
- **Registry:** every exhibit's outputs exist in the engine result; exhibit functions are pure and import no provider; every model maps to one report; conclusions change sign with results; old exhibit versions still resolve.
- **Snapshots:** identical snapshot, engine, model and exhibit versions give identical metrics and series; a fork never changes its parent; output hashes are stable.
- **Axes:** every combination of profile, scenario and investment case validates; a patch touching another axis is rejected; changing a scenario leaves profile fields untouched.
- **Cross-surface reconciliation (L6):** for each released exhibit, lab, Our Pitch, plan, print and deck export carry the same metric ids, values, periods, units and series.
- **Business Planning Lab:** a plan seeded from the same set agrees with the lab on revenue, gross contribution, EBITDA and requirement.
- **Publication:** a release flags every dependent artifact; an investor override cannot change released material; rollback restores the prior manifest; released exports are never rewritten.
- **Access:** exhibit, export and share routes refuse out-of-audience requests; investor bundles never import staff-only modules; the private-value scan covers the library.
- **Interface:** axe at 375, 768, 1024 and 1440 px; keyboard through the Wizard; the walk-through in `engagement-method/notes/uat-script.md` updated.

## Acceptance criteria

1. An investor builds a complete scenario in the Wizard and generates a presentation from it.
2. All reports and the summary update from one scenario state after any change.
3. Profiles, scenarios and investment cases combine independently.
4. Lab and Business Planning Lab figures reconcile for the same set.
5. Every current model remains reachable, by its existing link.
6. The summary's figures equal the reports'; printed figures equal the screen and the snapshot.
7. Shortfalls, negative cash and unmodeled lines are shown.
8. A stored snapshot reprints identically.
9. Access boundaries hold on the server, R6 included, for data, exports, caches and shared links.
10. The same snapshot and exhibit version give the same metrics and series on every authorized surface; variants keep units, definitions, scope and qualifiers.
11. An investor override cannot change approved material; an approved revision flags every dependent artifact; publication and rollback keep prior snapshots.
12. The library carries nothing investor-specific that would stop member, corporate, plan or performance surfaces using it.

## Coordination

The library is a shared dependency of Investor Assessment, Member Engagement, Business Planning and Performance Tracking. Amendments recorded 2026-12-13:

- **Engagement Method** ([design.md](../engagement-method/design.md), [contracts.md](../engagement-method/notes/contracts.md)): the library, snapshot service and publication join the shared foundations; C4 snapshot shape, C5 view context (report and exhibit), C6 audience classes.
- **Commercial v2** ([contracts.md](../commercial-v2/notes/contracts.md)): C1 stamp becomes snapshot identity; C6 outputs feed exhibits; C8 names the member engine move (M19).
- **Business Planning Lab** ([contracts.md](../business-planning-lab/notes/contracts.md), [coordination.md](../business-planning-lab/notes/coordination.md)): plan reports as detailed variants, plan versions as operating plan snapshots, publication as a release, actuals hook.
- **Investor and customer decks** (private): figure sourcing moves to released exports (M18, M19).
- **PR 316** (lab layout) lands before report-layer work.
## Executive summary and progressive drill-down (revision of 2026-12-13)

Source: owner directive of 2026-12-13 and "Executive Financial Summary Design v02" (private: `spaarke-research/2026-12-scenario-lab-reporting/source/executive-summary-design-v02.pdf`). It revises the presentation of R0 and adds three standard views to every report. "Investment Economics: Reporting & Scenario Design v02" remains the governing architecture; nothing here adds a calculation outside the engine.

**Governing principle:** tell the story visually, substantiate it numerically, make the methodology transparent.

### R0, From commercial opportunity to enterprise value

R0 becomes an executive dashboard that reads in 15 to 20 seconds, composed of canonical exhibits in compact variants (no figures of its own):

| Block | Content | Canonical source |
|---|---|---|
| A. Headline metrics | Year 5 operating Firm-MSOs, recognized revenue, operating EBITDA, EBITDA margin | R3, R4 |
| Capital assessment | deterministic status (funded through sustainability, additional funding required, sustainability not achieved) with its one-line reason | R5 (`assessFunding`) |
| B. Five-year trajectory | grouped revenue, gross profit and EBITDA bars (negatives shown), a separate operating Firm-MSO chart, margin progression; units never mixed on one axis | R3, R4 |
| C. Unit economics | representative fee (mix-weighted), delivery cost, gross profit and margin, margin maturity (technology-led expansion labeled a target); VCP stays analysis, not revenue | R2, R1 |
| D. Operating leverage | Firm-MSO delivery margin by year and central expenditure relative to revenue, from the annual schedules | R2, R3 |
| E. Capital sufficiency | selected funding, 24-month auto-size, funding through sustainability, minimum cash and trough month, first negative month, minimum liquidity, gap to zero and to the minimum, sustained positive month, the 60-month cash line with zero and minimum reference lines | R5 |
| F. Enterprise and investment value | R6 exhibits for staff; for investors a labeled "not yet available" panel, never an invented multiple or terms | R6 |
| Financial Metrics & Supporting Reports | the existing headline table, collapsed | R0 table |

Two flags, both of which can fail: cash-flow sustainability (sustained positive monthly cash flow within 60 months) and funding sufficiency (cash above zero and above the minimum liquidity with the selected funding). Positive Year 5 EBITDA alone never reads as sustainable.

### Four levels and three views

Level 1 is R0; level 2 the six reports (Analysis); level 3 their data tables (Data); level 4 their assumptions and methodology (Assumptions). Every report has the three views, Analysis by default:

- **Analysis:** the current report (metrics, charts, conclusions, relationships) with links to its data.
- **Data:** the report's registered data tables (`src/lib/reports/data-tables/`, `DataTableDef`): annual and monthly schedules with units, periods, totals and reconciliations, exported to CSV and XLSX through a server route that recomputes from the scenario and applies the audience policy.
- **Assumptions:** each parameter the report depends on with its current value, the selected preset's value and whether the investor changed it, editable in place on the one scenario state; formulas and methodology, dependencies, sources and qualifications, engine, model, report and exhibit versions.

Navigation contract: `?report=<id>&tab=<analysis|data|assumptions>&exhibit=<id>&table=<id>`; a breadcrumb (Summary › Report › View) and Back to Summary; switching views never resets assumptions. Each KPI and exhibit links to its report, data table and assumptions.

### Data tables by report

| Report | Tables |
|---|---|
| R0 | headline metrics; five-year consolidated summary |
| R1 Member Value | comparable operating expenditure, fees, VCP, comparative transformation investment, scale economics, Capability Dividend |
| R2 Firm-MSO Profitability | revenue, delivery cost by category, gross profit and margin, productivity ledger, margin maturity |
| R3 Enterprise Scale | acquisition, monthly launch cohorts, activation, portfolio mix, exits, central capacity and cost |
| R4 Financial Performance | consolidated annual P&L, monthly revenue, delivery, gross profit, central cost, EBITDA, operating cash flow |
| R5 Capital Requirements | 60-month cash, billing and collections, operating and launch spend, financing, reserve and gaps, sensitivity results |
| R6 (staff) | valuation matrix, capitalization and ownership, dilution, proceeds, MOIC and IRR |

Engine additions (additive outputs, no figure changes; the 05.02 and 05.03 digests still hold): annual fully activated and exits; funding `capitalSelected`, `openingCash`, `minimumLiquidity`, `reservePercent`, `fundingToSustainability`; the productivity ledger in the result. Gaps that stay open are labeled in the table notes: central capacity per month is applied but not output; the ledger and sensitivities use Medium terms for a firm mix.

### Print and export

Executive mode opens with the R0 dashboard; Standard adds the six reports with principal charts and selected tables; Detailed adds the data tables, assumptions and methodology. Every export uses the same snapshot and registry as the screen.

### Integrity

The presentation distinguishes recognized revenue from contracted fees, launched from operating from fully activated Firm-MSOs, Firm-MSO gross profit from consolidated EBITDA, released capacity from realized savings, profitability from cash-flow sustainability, the initial funding from the total requirement, and the gap to zero from the gap to the minimum liquidity. Access is enforced at the data and export routes, not by hiding controls.

## Scenario Builder (revision of 2026-12-13)

Source: owner directive of 2026-12-13 and "Scenario Builder Design Addendum v01" (private: `spaarke-research/2026-12-scenario-lab-reporting/source/scenario-builder-design-addendum-v01.pdf`), subordinate to the two v02 reporting references. The Wizard becomes the **Scenario Builder** (user-facing name "Builder"): a guided investment analysis that teaches the business model while it collects the assumptions a complete analysis needs. It replaces the six-step Wizard and keeps its engine, state and snapshot paths.

### Stages

| # | Stage | Question | See the impact (canonical source) |
|---|---|---|---|
| 1 | Market & Member Profile | Who are we selling to? | firm sizes and portfolio mix, weighted comparable spend (R1/R3 `firm-sizes`) |
| 2 | Commercial Model | Why will firms buy, and what will they pay? | fee bridge, five-year alternatives (R1) |
| 3 | Service Economics | How does Spaarke deliver services profitably? | unit economics, margin maturity (R2) |
| 4 | Growth & Scale | How does the business scale? | launches, operating and fully activated counts, feasibility (R3) |
| 5 | Capital & Sustainability | Can the seed fund the business through sustainability? | capital assessment, 60-month cash (R5, `assessFunding`) |
| 6 | Investment Economics | What value could the investment create? | R6 for staff; for investors an explicit "not yet available" until M6 releases R6 |
| 7 | Your Investment Analysis | What do the assumptions add up to? | the R0 dashboard's headline blocks, readiness, risks, differences from the published scenario |

Each stage has four parts: **Understand** (a short explanation of the business concept), **Configure** (strategic decisions and material assumptions), **See the impact** (live canonical exhibits in compact variants) and **Explore further** (detailed assumptions grouped by economic purpose, data and methodology, collapsed). Desktop uses a named stage rail, a two-column explain and configure column beside the live analysis, and a compact global summary (revenue, EBITDA, minimum cash); narrower screens stack.

### Parameters

The parameter catalogue (`src/lib/scenario/catalog.ts`) gains Builder metadata, so the Builder is not a second form model: stage, tier (strategic decision, material assumption, detailed assumption; calculated outputs are never inputs), scope (firm profile, member portfolio or enterprise), control (percent slider with exact entry, formatted currency, descriptive choice, annual schedule, count, months), economic group for the detailed tier, visibility conditions (for example only the inputs of the selected growth driver or funding approach), choice labels that replace numeric strategy codes, and the reports that need it. A test proves every engine input has exactly one Builder placement.

### Completeness and warnings

Readiness is assessed per report from the catalogue's report dependencies: a report is ready when every input it needs is present and valid, whether entered or inherited from the preset; R6 reads "Terms required" or "Not yet available" rather than ready. Invalid inputs (validation errors) block generation; valid but unfavorable scenarios (negative margin, cash below zero, planned launches above expected signings, capacity shortfalls) stay as entered with plain-language warnings and links to the assumptions that drive them. Nothing is silently repaired.

### State and generation

The Builder, the report Assumptions views and the lab's controls edit one scenario state; Back, Skip, named stage navigation, Reset (to the selections' baseline) and save and resume keep it. Stage 7 replaces the old review page: headline outcomes, the scenario and assumption summary, differences from the published scenario, feasibility and risk indicators, readiness by report, links to revise each assumption, and two actions, **View Financial Analysis** (applies the scenario and opens R0) and **Generate Financial Presentation** (the stored print snapshot, Standard mode), both from the same scenario snapshot.

## Scenario Builder as an interactive pitch (revision of 2026-12-14)

Source: owner directive of 2026-12-14 and "Scenario Builder Simplification and Strategic Engagement, Design Addendum v02" (private: `Spaarke_Scenario_Builder_Simplification_v02.pdf`, pages 3 to 8 are the reference mockups). It supersedes the experience of the revision of 2026-12-13; the engine, the parameter catalog, the Builder metadata on it, readiness and warnings stay. The Builder explains the business and exposes a few value levers; it is not a parameter editor. Detailed assumptions stay in the reports' Assumptions views and the Business Planning Lab.

### Stages and levers

Six stages on one working surface: the business question, a short explanation, two or three levers and one canonical exhibit at full width. No side pane, no repeated enterprise KPI strip, no Understand / Configure / Explore further headings, no exhibit identifiers or renderer versions. Investment Economics leaves the journey (R6 stays staff-only and optional). Code: `src/lib/scenario/builder-journey.ts` (stages, levers, mappings, execution conditions) and `src/components/scenario/builder/`.

| # | Stage | Levers (engine inputs written) | Exhibit |
|---|---|---|---|
| 1 | The Market | starting case (the scenario bar's selection); portfolio mix (`mixSmall`, `mixMedium`, `mixLarge`, only when the launch driver is not signings by size, where the mix is the signings' result and is shown read-only) | firm profiles by size as entered; the mix the engine applied (`sizes.weights`); comparable spend (`member.fee-bridge`) and Year 1 VCP (`member.value-capture`) |
| 2 | Member Value | change to the price position, in points from the starting case (`priceAdjustment` and `targetVcp`, both moved by the same points); equivalent internal investment (`avoidedInvestment`) | the commercial exchange, Year 1 (`member.alternatives`: status quo, MLO, internal build) |
| 3 | Service Economics | annual realized cost improvement (`costDecline`); months before savings start (`readinessLag`) | margin maturity (`mso.maturity`, with `summary.unit-economics` cost share and margin change) |
| 4 | Enterprise Scale | five-year network target (the signings by size under driver 3, else `launches1`..`launches5`; not available under the funnel driver); central capacity (`capacityMode`) | network growth (`summary.network`: launched and operating) |
| 5 | Financial Sustainability | initial capitalization (`fundingMode`); seed amount (`seedAmount`, fixed seed only); minimum liquidity reserve (`minimumLiquidity`) | need before reserve, minimum cash, sustained cash flow (`summary.capital`), the capital assessment, need against selected capital, monthly cash (`capital.monthly-cash`) |
| 6 | Your Investment Case | none | `summary.kpis`, key assumptions, the capital result, execution conditions, actions; the comparison with the published case and report readiness behind disclosures |

Mapping rules. Every lever has `read` and `write` functions; `write(read(x))` changes nothing, so an untouched Builder hands back the starting case exactly. The network target scales the starting case's schedule (by year and size) to the target in whole Firm-MSOs: each cell's exact share rounded down, the remainder to the largest fractions, earlier cells first. A per-size cost sensitivity was considered and not used: Small and Large carry their own delivery cost lines in `firmSizes`, so a single scaling of the base lines would move Medium only; the cost improvement and savings timing apply to every size.

### Execution conditions and actions

The stage's material warnings show in one "Execution conditions" box, never blocking. The Year 5 revenue target comparison is left out unless the target drives the launches. The last stage never presents an infeasible scenario as an achievable plan. Actions: View Financial Analysis, Generate Financial Presentation (where printing is available) and Save Scenario (investors: a named scenario through `/api/engagement/scenarios/named`, listed under Your scenarios). A Builder draft saved by the seven-stage Builder is not resumed (saved version 2).
