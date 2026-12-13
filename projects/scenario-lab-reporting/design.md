# Investor Scenario Lab: reporting, Wizard and financial presentation (BP-03)

> **Status:** design, awaiting owner decisions ([notes/decisions.md](notes/decisions.md))
> **Created:** 2026-12-13
> **Source:** owner brief of 2026-12-13 and "Investment economics: reporting & scenario design, Revision 01" (private: `spaarke-research/2026-12-scenario-lab-reporting/source/`)
> **Builds on:** commercial-v2 (BP-02, Engine v05.02), Business Planning Lab (BP-01), Engagement Method, PR 316 (lab action row and About panel)

## Purpose

Turn the investor Scenario Lab from eleven separate models into one investment analysis: an investor picks or builds a scenario, reads six reports and an Executive Financial Summary that all come from that one scenario, and prints a standalone presentation of it. The defining test: an investor builds a scenario without help and produces a coherent presentation from it.

This is a reorganization and extension of the current lab, not a rebuild. The calculation contract the design states is already implemented in investor-v5; see [notes/assessment.md](notes/assessment.md).

## Principles

1. **One engine.** Every figure comes from investor-v5 and, for R6, one new pure module. Report screens and print pages select and arrange outputs; they hold no formulas.
2. **One scenario state.** Axis selections plus overrides. All reports, the summary, the Wizard strip and print read it.
3. **Independent axes.** Firm profile, business scenario and investment assumptions each own their own inputs and combine freely.
4. **Honest results.** Headlines are computed and change with results, unfavorable ones included. Negative cash, shortfalls and unmodeled lines are shown, never hidden or plugged.
5. **Boundaries hold.** Investors see approved aggregate inputs and their own what-ifs. Budgets by position, member data, statements beyond the publication contract and staff-only valuation stay where they are.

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

Every report has the same anatomy: business question, computed headline and conclusions, key metrics, one or two charts each with a data table, the relevant editable assumptions (opening that family in place), methodology, and expandable evidence (the current models).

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

Built from the same report adapters as the screens, in the deck's visual language (Inter Tight and Inter, blue with amber emphasis, a data table with each chart, no nested cards). Every page carries the scenario label, page number and the version line. Each print stores an immutable snapshot (T8) and prints its id, so the figures can be reproduced. Browser print to PDF in release 1 (T9).

## Access

| Surface | Investor | Staff |
|---|---|---|
| R0 to R5, Wizard, print | yes, on the approved set | yes, all presets |
| R6 and investment inputs | no until M6 | yes |
| Full approved plan | only with the per-contact Business Plan grant | yes |
| Detailed budget, member data | no | Business Plan |

The assistant keeps its Meet rule for valuation and terms until M6 releases R6 (FR-40).

## Delivery phases

1. **Foundations:** parameter catalog, axis lists in the set format, scenario state, snapshot contract, report registry. No visible change.
2. **Engine 05.03:** profiles per cohort, catalog pricing with target VCP, attrition, funnel feasibility, ranked tornado, member alternatives; parity and legacy tests unchanged.
3. **Reports:** adapters and screens for R0 to R5 over the current models; report selector and scenario bar.
4. **Wizard:** six steps and the outcome strip, replacing the Walkthrough.
5. **Print Analysis:** three modes, stored snapshot, reconciliation tests.
6. **R6, staff-only:** investment module and report.
7. **Release:** Ralph approves the new set version; deck appendix refreshed from the same snapshot.

## Test strategy

- **Engine:** the design's fixtures on synthetic inputs (quote sum and VCP, released hours and FTE, planned launches, readiness and retirement timing, price never changes cost, no silent funding plug, advance receipts and arrears reconcile), plus the existing parity, legacy and private tests.
- **Axes:** every combination of profile, scenario and investment case validates; a patch touching another axis is rejected; changing a scenario leaves profile fields untouched.
- **Reports:** every model maps to one report; each adapter is pure; headlines change sign with results; a change to one input updates every report that lists it.
- **Business Planning Lab:** a plan seeded from the same set agrees with the lab on revenue, gross contribution, EBITDA and requirement.
- **Print:** print totals equal the snapshot; a snapshot reprints identically; the output hash is stable.
- **Access:** investor routes never import the investment module before release; R6 returns 404 to investors; the private-value scan stays clean.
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
9. Access boundaries hold, R6 included.
10. Nothing in the report layer is investor-specific that would stop member, corporate or performance-tracking reports reusing it.

## Coordination

- **Business Planning Lab:** shares the kernel and providers; profiles and attrition land in the shared kernel; seeding maps the new axes to plan scenarios. R4 and R5 move to plan statements when M7 allows.
- **Commercial v2:** contract amendments for the axis lists, catalog pricing for investors and profile mix (contract section 6).
- **Engagement Method:** C4 (scenario store and snapshot), C5 (view context gains reports), FR-27 and FR-40 if R6 is released.
- **Investor deck:** appendix figures refreshed from an approved snapshot (M12).
