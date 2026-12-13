# Shared financial report library and investor Scenario Lab reporting (BP-03): AI implementation specification

> **Status:** draft for owner review
> **Created:** 2026-12-13
> **Source:** [design.md](design.md), from "Investment Economics: Reporting & Scenario Design v02" (canonical; private copy in `spaarke-research/2026-12-scenario-lab-reporting/source/`)
> **Architecture:** [notes/contracts.md](notes/contracts.md) (L1 to L8)

## Executive summary

Build Spaarke's financial reports once and use them everywhere. A shared report library defines reports, exhibits and metrics over the existing engine, renders them in five variants from pinned snapshots, and publishes them through approved releases with server-enforced audiences. Release 1 moves the investor surfaces onto it: the Scenario Lab becomes six reports and an Executive Financial Summary from one scenario, with a six-step Wizard and a printed Scenario Analysis, and Our Pitch, the Business Plan's matching schedules and investor deck exports bind to the same exhibits.

## Scope

### In scope (release 1)

- Shared report and exhibit registry, metric definitions, variants and renderers (L1, L3).
- Snapshot identity, lineage and lifecycle for lab, plan and released snapshots (L2).
- Release manifest, dependency index, staging and rollback for investor-audience material (L4).
- One server-side audience policy for exhibit data, exports and shares (L5).
- Cross-surface reconciliation suite (L6).
- investor-v5 release 05.03: firm profiles, catalog pricing with target VCP, attrition, funnel feasibility, ranked tornado, member alternatives.
- Parameter catalog metadata; profile, scenario and investment axes in the assumption set format.
- Investor Scenario Lab: report selector, scenario bar, R0 to R5, the six-step Wizard, Print Analysis.
- R6 Enterprise & Investment Value, staff-only.
- Our Pitch exhibits bound to the investor release; Business Plan tables as detailed variants of the shared exhibits; static exhibit exports for the investor deck.

### Out of scope (later phases, same contracts)

- Member engine onto the commercial contract and member and corporate exhibits (M19); customer decks.
- Public website exhibits (M20).
- Performance variant and actuals import.
- R6 for investors (needs approved terms and counsel review, M6).
- Server-side PDF or PowerPoint generation; intercompany elimination; weighted profile mix in network revenue.

### Affected areas

- `src/lib/reports/` (new), `src/components/reports/` (new)
- `src/lib/scenario/` (`investor-v5.ts`, `commercial/*`, `assumption-sets.ts`, `store.ts`, `types.ts`, `catalog.ts` new, `what-if-v5.ts`)
- `src/components/scenario/investor/*`, `src/components/engagement/InvestorLabWorkspace.tsx`, `src/app/investor/lab/`
- `src/lib/engagement/pitch.ts`, `plan-series.ts`, `src/components/engagement/investor-sections.tsx`
- `src/lib/plan/reports.ts`, `publication.ts`, `results.ts`
- new API routes for exhibit data, exports and releases under `src/app/api/`
- `scripts/check-engagement.mts`, `import-graph.test.ts`, `views-v5.test.ts`

## Requirements

### Library

1. **FR-01 Registry.** Reports, exhibits and metrics are versioned registry entries with the L1 fields. Acceptance: a test proves every exhibit's outputs exist in the engine result, exhibit functions import no provider, and old versions still resolve.
2. **FR-02 Computed conclusions.** Each exhibit's conclusion is computed from the result. Acceptance: a fixture where revenue falls produces a conclusion that says so.
3. **FR-03 Variants.** Card, exhibit, interactive and detailed variants render from one exhibit definition; performance is defined but not built. Acceptance: the same snapshot gives identical metric values and series in every variant.
4. **FR-04 Identity on every render.** Each rendered exhibit shows the scenario label, exhibit id and version, as-of date and the version line. Acceptance: visible on screen, print and export.
5. **FR-05 Static exports.** A staff route renders a released exhibit to SVG and PNG with a JSON sidecar of its data and identity. Acceptance: the sidecar values equal the snapshot.

### Snapshots and publication

6. **FR-06 Snapshot record.** Snapshots carry the L2 fields; lab shares, prints, releases and approved plan versions produce or reference one. Acceptance: re-reading a snapshot reproduces its output hash; existing shared rows stay readable as exploratory.
7. **FR-07 Forks never mutate parents.** An exploratory scenario records its parent and cannot change it. Acceptance: tested at the store.
8. **FR-08 Releases.** A release pins a snapshot and exhibit versions for an audience, with approval, and moves that audience's pointer atomically. Acceptance: a new release changes every investor consumer together; rollback restores the prior manifest; released exports are never rewritten.
9. **FR-09 Dependency index.** Changing a parameter lists the exhibits and consumers it affects before release. Acceptance: changing launches lists the lab, Our Pitch, plan, print and deck consumers of `network.annual-revenue`.

### Access

10. **FR-10 Audience policy.** One server function decides each exhibit, variant and export request by audience. Acceptance: out-of-audience requests to exhibit data, export and share routes return 404; R6 data never reaches investor bundles.

### Engine 05.03

11. **FR-11 Profiles.** Small, Medium and Large profiles as axis patches; one profile per scenario drives every cohort. Acceptance: Medium with Standard reproduces today's approved case exactly.
12. **FR-12 Catalog pricing.** Quote components with a target VCP that initializes the base fee; a direct quote is allowed; price never changes cost. Acceptance: the design's quote, VCP and contribution fixture.
13. **FR-13 Attrition, funnel feasibility, tornado, member alternatives.** Attrition defaults to none; the funnel reports planned against feasible launches without changing launches; the tornado ranks required capital deltas with a combined downside; member alternatives default to "not entered". Acceptance: fixtures for each; parity and legacy tests unchanged.

### Investor Scenario Lab

14. **FR-14 Axes and scenario bar.** Profile, scenario and (staff) investment case selectable independently; changing an axis replaces only its fields and asks before replacing overrides. Acceptance: tests for every combination and the override diff.
15. **FR-15 Reports.** R0 to R5 with the shared anatomy, the summary as default, every current model reachable by its existing `?view=` link. Acceptance: views and report mapping tests; links from the assistant, deck and insights still resolve.
16. **FR-16 Wizard.** Six steps with a live outcome strip, back and next keeping edits, defaults and resets per input, review of every change, then save, print or both; it replaces the Walkthrough. Acceptance: an investor completes a scenario and prints it with keyboard only.
17. **FR-17 Print Analysis.** Executive, Standard and Detailed modes composed from the registry for one snapshot, each print stored as a snapshot. Acceptance: printed figures equal the screen and the snapshot; R6 pages absent for investors.
18. **FR-18 R6 staff-only.** Valuation matrix and ownership and proceeds bridge as a separately tested module. Acceptance: available in the staff preview only.

### Other investor surfaces

19. **FR-19 Our Pitch.** The plan tiles and revenue chart render `network.annual-revenue` from the investor release; approved material can reference exhibit ids. Acceptance: Our Pitch and the lab default show identical series.
20. **FR-20 Business Plan.** The plan's revenue and funding tables are the detailed variant of the shared exhibits. Acceptance: reconciliation test in `test:plan`.

### Non-functional

- **NFR-01** No formulas in React, print layouts, routes or deck tooling; exhibits only select engine outputs.
- **NFR-02** No figures in git: values in private sets and releases; synthetic fixtures only.
- **NFR-03** Accessibility: axe clean at 375, 768, 1024 and 1440 px; every chart has a data table; keyboard through the Wizard.
- **NFR-04** Voice: no em dashes, US spelling, members never partners, margin expansion labeled a target, figures labeled illustrative unless released.
- **NFR-05** Existing guards stay green or are amended in the same task: import graph, private-value scan, dilution isolation, view ids.

## Technical constraints

- Next.js 16 App Router, React 19, TypeScript, Tailwind v4; Azure Static Web Apps; private blob storage and Table Storage.
- Engine contract: commercial-v2 C1 to C9; plan contract: BP-01 contracts; engagement contracts C1 to C6 as amended 2026-12-13.
- Browser print to PDF for Print Analysis (T9); server-side SVG and PNG rendering only for exhibit exports.

## Success criteria

1. [ ] An investor builds a scenario in the Wizard and prints a coherent Scenario Analysis. Verify by: UAT script.
2. [ ] The same snapshot and exhibit version give the same values on the lab, Our Pitch, plan, print and deck export. Verify by: L6 suite.
3. [ ] A release changes every investor consumer together and rolls back cleanly. Verify by: release tests and a staging rehearsal.
4. [ ] Medium and Standard reproduce today's approved case. Verify by: parity test on the private set.
5. [ ] Out-of-audience requests fail on the server. Verify by: `engagement:check`.
6. [ ] Lab and plan agree on revenue, gross contribution, EBITDA and requirement. Verify by: `test:plan` and private tests.

## Dependencies

- PR 316 (lab layout) merged first.
- Ralph approves a new set version carrying the profiles, scenarios and Premium values before investors see them (M2).
- Finance definitions (M8) as defaults until finance decides.

## Owner clarifications

| Topic | Question | Answer | Impact |
|---|---|---|---|
| Preset names | Conservative, Standard, Premium with Standard = today's case? | Accepted (M1) | Opening figures unchanged |
| Preset values | Design values into a new private set for review? | Accepted (M2) | New set version, approval gate |
| Firm profiles | Archetypes, one per scenario? | Accepted (M4) | Per-cohort providers, no mix yet |
| Pricing | Catalog with target VCP? | Accepted (M5) | Engine 05.03 |
| R6 | Staff-only first? | Accepted (M6) | Staff preview only |
| Statements | Lab figures now, plan later? | Accepted (M7) | "Not modeled" lines in R4 and R5 |
| Canonical reference | Which design governs? | v02 supersedes v01; shared library across all surfaces (2026-12-13) | Contracts L1 to L8, amendments in BP-01, BP-02 and Engagement Method |

## Assumptions

- **M16 scope:** release 1 covers the investor surfaces as listed.
- **M17 publication:** Ralph approves releases; approval of a set keeps publishing at once until the manifest lands.
- **M18 deck:** the deck places released exhibit exports; Python engine copies retire.
- **M19, M20:** member engine and public website follow in later phases.
- **M3, M8 to M15:** as recommended in [notes/decisions.md](notes/decisions.md).

## Unresolved questions

- [ ] M16 to M20 confirmed by Ralph. Blocks: plan phases 7 and the later phases' order.
- [ ] Finance definitions (M8). Blocks: removing the "management planning" and "not modeled" qualifiers.
- [ ] R6 terms and counsel review (M6). Blocks: R6 for investors.

---

*AI-optimized specification. Original design: design.md and design v02.*
