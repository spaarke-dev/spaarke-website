# Current-state assessment and gap analysis

Prepared 2026-12-13 for BP-03. It reconciles the owner's briefs and the design "Investment Economics: Reporting & Scenario Design" (Revision 01, then v02, which supersedes it and is canonical) with what is built and recorded. The design PDF and the two full reconciliation reports are private, in `spaarke-research/2026-12-scenario-lab-reporting/`: `source/report-design-v02.pdf` (and rev01), `reconciliation-code.md`, `reconciliation-docs.md` and `reconciliation-consumers.md`. This note carries no figures from them.

## Summary

The design was written without the production code. Most of what it asks for already exists in some form, and the calculation rules it states are, almost line for line, the shared financial calculation contract rev 02 that BP-02 implemented. So this project reorganizes and extends the current lab; it does not rebuild it, and it adds no second engine.

| Area | State | One line |
|---|---|---|
| Calculation engine | **Exists** | investor-v5 (Engine v05.02) on one provider kernel shared with the Business Planning Lab (BP-01); 60 monthly rows and five annual totals |
| Eleven investor models | **Exists** | 11 v5 views in four groups whose questions already match R1, R2, R3 and R5 |
| Fee bridge, VCP, independent cost, no fee decline | **Exists** | `feeBridge`, `vcp` (analysis only), `costProvider`; contract C2 and C5 |
| Funding: fixed seed or auto-sized raise, trough, breach, sustained positive month | **Exists** | `network().funding` (`FundingSummary`), `firstSustainedPositive` |
| Productivity ledger, Managed Capability Assurance | **Partial** | full modules (C7a, C7b); the investor lab shows one workflow and the lag proxy |
| Sensitivities | **Partial** | 8 fixed one-variable cases as a table; no ranked tornado, no combined downside |
| Acquisition funnel | **Partial** | `acquisition()` computes signed firms and CAC but does not drive or test launches |
| Firm profiles | **Partial** | one representative firm per run; small, mid and large exist only in the steady-state portfolio view |
| Presets | **Partial** | one flat list of partial patches in the private set, each with an investor flag; no independent axes |
| Executive Financial Summary | **Partial** | per-view headline figures; no cross-report summary |
| Financial Performance (R4) | **Partial** | EBITDA proxy, operating and free cash flow in the investor engine (no capex, tax or AP); full statements only in BP-01 |
| Enterprise & Investment Value (R6) | **Missing** | only a staff-only dilution calculator (`investor-dilution`), by decision |
| Wizard | **Partial** | the approved two-part Walkthrough (labeled Wizard since PR 316); two hard-typed parts, nine questions |
| Print Analysis | **Partial** | browser print of "this model" or "all models", plus BP-01's staff report route; no purpose-designed analysis document, no stored snapshot |
| Immutable snapshot with input hash | **Partial** | `stamp()` and `inputHash` exist but only tests use them; shared snapshots store inputs and outputs without a hash or set version |
| Attrition, intercompany elimination | **Missing** | attrition only in BP-01 (`stopMonth`); no internal charges exist, so elimination is trivially true today |

## Model-to-report mapping

The eleven view ids stay. They are link-stable: the assistant's view context (contract C5), deck links, insights sources and `views-v5.test.ts` depend on them. Reports become a layer above them: each report owns one or more models as its supporting evidence, and `?view=<model id>` keeps opening the right report with that model expanded.

| Current model (id) | Report | Role in the report |
|---|---|---|
| Member economics (`member`) | R1 Member Value | primary |
| Member acquisition economics (`acquisition`) | R3 Enterprise Scale | supporting: funnel and feasibility |
| Firm-MSO economics (`maturity`) | R2 Firm-MSO Profitability | primary |
| Productivity ledger (`workflow`) | R2 Firm-MSO Profitability | supporting evidence (expandable) |
| Member portfolio (`portfolio`) | R3 Enterprise Scale | supporting: profile mix (see decision M4) |
| Five-year network (`network`) | R3 and R4 | R3 launches and revenue; R4 the five-year summary |
| Central operating leverage (`scale`) | R3 Enterprise Scale | primary: second layer of leverage |
| Central budget detail (`budget`) | R4 Financial Performance | supporting summary; the detail stays in the Business Plan |
| Capacity-based scale (`capacity`) | R3 Enterprise Scale | supporting: central cost schedule |
| Funding (`funding`) | R5 Capital Requirements | primary |
| Risk and sensitivities (`sensitivity`) | R5, contextual in R1 to R4 | primary in R5 |
| (new) | R6 Enterprise & Investment Value | new module, gated (decision M6) |
| (new) | Executive Financial Summary | default entry point |

## Gap analysis

Each gap names what closes it and whether it waits on a management decision (M-numbers in [decisions.md](decisions.md)).

| # | Gap | Closes it | Waits on |
|---|---|---|---|
| G1 | No report layer, no Executive Financial Summary | report registry and pure report adapters over one `calculate()` result; summary adapter | none |
| G2 | Presets are one flat list | three axes in the set format: firm profile, business scenario, investment; each a partial patch over its own fields only; diff before replacing overrides | M1, M2, M3 |
| G3 | One representative firm per network run | firm profiles as named input groups; per-cohort fee and cost providers in `network()` (the kernel already accepts per-cohort providers); schema 05.03 with `migrate` | M4 |
| G4 | Relative pricing only in the approved set | catalog pricing for investors, with a target VCP that initializes the base fee and never changes cost | M5 |
| G5 | Funnel does not test launches | planned against feasible launches from the funnel, with a warning, never an automatic change to launches | none |
| G6 | No attrition in investor-v5 | per-cohort exit month in the kernel, default none | none (placeholder zero) |
| G7 | Sensitivities are a fixed table | ranked tornado on required capital and trough; one combined downside; same funding events | none |
| G8 | Member alternatives (internal build, scale crossover, net capability benefit) not modeled | new optional inputs and formulas in the member provider, with no-overlap rules | M14 |
| G9 | R4 lacks capex, tax and payables | statement source decision; until then R4 shows the investor engine's operating figures with those lines marked "not modeled" | M7, M8 |
| G10 | R6 does not exist | investment module as a separately tested extension; staff-only until released | M6 |
| G11 | Walkthrough is two hard-typed parts | generalize to N steps; six-step Wizard with a live outcome strip, review and generate | M10 |
| G12 | Print is a browser printout of the app | a purpose-designed analysis document rendered from an immutable snapshot | M11 |
| G13 | Snapshots lack hash and set version | snapshot contract: inputs, overrides, outputs, engine, schema and model versions, set id, input and output hashes, as-of time | none |
| G14 | One finance definition per item is not agreed | EBITDA, capex and launch expense, tax, AP, reserve, sustained positive cash, raise horizon | M8 |
| G15 | Lab and BP-01 reconcile only in private tests | public reconciliation fixtures on synthetic inputs, plus the private ones, for revenue, gross contribution, EBITDA and requirement | none |

## Where figures come from today (v02 scope)

v02 makes the report library shared across every surface, so the assessment covers the other consumers too ([contracts.md](contracts.md) for the target).

| Surface | Figure source today | Gap to the library |
|---|---|---|
| Investor Scenario Lab | investor-v5 in the browser on the served set | registry, snapshot identity, variants |
| Our Pitch, Investment Opportunity | mostly hand-typed in approved material; `plan:revenue` and `plan:members` run the engine at page render | bind material to exhibit ids |
| Business Planning Lab | its own engine on the shared kernel; report catalog (`plan/reports.ts`) feeding CSV, workbook and print | catalog becomes the detailed variant; plan versions as snapshots |
| Investor pitch deck | a private Slides artifact; figures written into slide HTML by Python copies of the older engine | exports from released snapshots (M18) |
| Customer decks | figures from fixture constants in a Python generator | member exhibits after M19 |
| Member lab | mlo-v3, outside the commercial contract, not mounted | M19 |
| Public website | a separate public estimate model with constants in git | M20 |

Existing pieces to reuse: the lab's figure registry (`FIGURES_V5`), the plan's report catalog and `MEASURES`, the publication allowlists, the shared chart parts (`scenario/parts.tsx`, `chrome.tsx`), `stamp()` and the plan's result hashing, and the `current.json` pointer pattern of the assumption sets and deck slides. Nothing spans surfaces today: no exhibit registry, no snapshot lineage or lifecycle, no release manifest, and access rules are spread over five mechanisms.

| # | Gap (v02) | Closes it |
|---|---|---|
| G16 | No shared exhibit registry or variants | L1, L3 |
| G17 | Snapshots lack lineage and lifecycle | L2 |
| G18 | No release manifest or dependency index; approval publishes at once | L4, M17 |
| G19 | Access spread over five mechanisms | L5 |
| G20 | Four separate figure sources outside the engine (deck Python, customer deck fixtures, public estimate, hand-typed material) | L8 migration, M18 to M20 |
## Constraints that shape the build

- **One engine.** No formulas in React, PDF layouts or scripts (commercial-v2 NFR-50). Report and print adapters only select and arrange engine outputs.
- **No figures in git** (NFR-52). Profile values, preset values, seed and terms live in the private assumption set; the parameter catalog in code carries metadata only.
- **Versions are write-once.** A new input schema is a new engine release (05.03) with `migrate`; old snapshots are never silently recalculated (C1, NFR-51).
- **An approved set is served to investors at once** (`servedInvestorSet`). New presets and profiles reach investors only when the owner approves a new set version.
- **Access.** The dilution engine and its inputs are staff-only and return 404 to investors (Engagement Method FR-27, C4); valuation and returns questions go to Meet (FR-40). Business Plan access is the per-contact grant from PR 314.
- **Guards.** `import-graph.test.ts`, the private-value scan and dilution isolation in `engagement:check`, and `views-v5.test.ts` (ids, analysis labels, wording) must stay green or be amended deliberately in the same task.
