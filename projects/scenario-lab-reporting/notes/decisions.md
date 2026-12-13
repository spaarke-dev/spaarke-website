# Decisions

Prepared 2026-12-13. Management decisions are Ralph's (with finance or counsel where noted); each has a recommendation that the design assumes until he answers. **Ralph accepted the recommendations for M1, M2, M4 to M7 and M16 to M20 on 2026-12-13;** the others stand as recommended until he changes them. Technical decisions are made here and can be changed in review. A blocking decision is one the spec cannot be finished without.

## Management decisions

| # | Decision | Recommendation | Status |
|---|---|---|---|
| M1 | **Scenario preset names and meaning.** The approved set calls its +10% price case "Premium" and opens on it; the design's "Standard" is close to that case, and its "Premium" adds a +15% price to the deck's Accelerated pace. | Business scenarios **Conservative, Standard, Premium**, with Standard carrying exactly today's approved case so investors see no change when the lab opens. Premium is the higher price and execution case. Premium stress stays a separate sensitivity. | Accepted 2026-12-13 |
| M2 | **Values for Conservative and Premium.** Investors stopped seeing Conservative and Accelerated in v5. | Take the design's values as starting points into a new private set version for your review; nothing reaches investors until you approve that set. | Accepted 2026-12-13 |
| M3 | **Opening view.** | The Executive Financial Summary, on Standard and the Medium profile. | Default |
| M4 | **Firm profiles.** The design's Small and Large differ from the set's portfolio segments, and a weighted mix driving revenue conflicts with contract section 6. | Approve Small, Medium and Large as archetypes. Release 1: one profile per scenario for every cohort. A weighted mix of profiles in network revenue comes later, with a contract amendment. | Accepted 2026-12-13 |
| M5 | **Pricing basis for investors.** The set uses one relative fee; the design uses catalog components, with the target VCP setting the base fee. | Catalog components for investors, the target VCP initializing the base fee, a direct quote allowed, the dedicated markup labeled a sensitivity. | Accepted 2026-12-13 |
| M6 | **Enterprise & Investment Value (R6).** Valuation, ownership and returns are staff-only and go to Meet today (Engagement Method FR-27, FR-40); no SAFE terms, multiples or hold period are approved. | Build R6 as a separately tested module, **staff-only** first. Release it to investors only after you approve the terms and counsel reviews the return illustrations; leave it out of investor print until then. | Accepted 2026-12-13 |
| M7 | **Source for Financial Performance and Capital Requirements.** The investor engine has no capex, tax or payables; full statements exist only in the Business Planning Lab. | Use the investor engine now, with capex, tax and payables shown as "not modeled". Switch R4 and R5 headline figures to the approved plan's statements once the plan is approved and its publication contract is unlocked. | Accepted 2026-12-13 |
| M8 | **Finance definitions** for investor reports (finance). | EBITDA: the engine's figure, labeled "operating EBITDA, before capex and tax". Sustained positive cash: the contract's rule (all later monthly cash movements at or above zero to month 60). Auto-sized raise: the 24-month figure as the headline, 60-month beside it. Reserve: no policy until finance sets one; show the minimum-liquidity input. | Default |
| M9 | **Central cost source** for investors. | The approved capacity rule; the detailed budget stays in the Business Plan. | Default |
| M10 | **Wizard and Walkthrough.** | The six-step Wizard replaces the Walkthrough and reuses its approved wording for the member and scale questions. Step 5 shows capital and funding; the investment part appears only once R6 is released. | Default |
| M11 | **Print Analysis.** | A purpose-designed analysis built from the same report data, printed to PDF through the existing print pipeline; Executive (4 pages), Standard (12) and Detailed (12 plus assumptions and methodology). Each print stores an immutable snapshot. Recipient name optional. PowerPoint later, if wanted. | Default |
| M12 | **Release order with the deck.** The deck's finance appendix is still on legacy pricing. | Investor prints may circulate once the new set is approved; refresh the deck appendix from the same snapshot in the same week. | Default |
| M13 | **Intercompany elimination.** No internal charges exist, so the design's elimination test means nothing yet. | Drop the intercompany wording from investor reports until the parent and local diagnostic is in scope. | Default |
| M14 | **New member-side inputs:** internal build, demand growth with fixed and variable shares, new service revenue and margin. | Approve as optional advanced inputs with defaults of zero shown as "not entered", so the Capability Dividend is never inflated by a default. | Default |
| M15 | **Readiness and retirement lags** in the investor default. The approved set has both at zero; the design's values raise cost. | Keep zero in Standard; carry the design's lags in Conservative. | Default |

### Added for design v02 (2026-12-13)

Design v02 makes the report library, snapshots, presentation variants and controlled publication shared capabilities ([contracts.md](contracts.md) L1 to L8). These decisions follow from that.

| # | Decision | Recommendation | Status |
|---|---|---|---|
| M16 | **First release scope.** v02 names six surfaces. | Release 1 builds the shared library and moves the investor surfaces onto it: the Scenario Lab, Our Pitch, the Business Plan's matching schedules, Print Analysis and exports for the investor deck. Member, corporate, public website and performance follow in that order, built on the same contracts. | Accepted 2026-12-13 |
| M17 | **Who approves a release, and does approval of a set still publish at once?** Today an approved set reaches investors immediately. | Ralph approves releases (finance co-approves changes to finance policy). Once the manifest exists, publishing is a separate, explicit release step; until then the current rule stands. | Accepted 2026-12-13 |
| M18 | **Investor deck figures.** The deck is a claude.ai Slides artifact whose figures come from Python copies of the older engine. | The deck places exhibit exports (image plus data) rendered by the site from a released snapshot; the Python engine copies are retired; slide text that quotes a figure reads it from the export's data. | Accepted 2026-12-13 |
| M19 | **Member engine.** The member lab (mlo-v3) still uses fee-decline logic and sits outside the commercial contract (C8). Member exhibits cannot be canonical until it changes. | Bring the member engine onto the commercial contract before member and corporate exhibits; plan it as its own phase after release 1. | Accepted 2026-12-13 |
| M20 | **Public website estimate.** `/services/estimate`, the financial card and home visuals run a separate public model with constants in git. | Keep it as a labeled illustrative calculator for now; replace it with exhibits from a public-audience release once M19 is done. | Accepted 2026-12-13 |

## Technical decisions

| # | Decision | Choice |
|---|---|---|
| T1 | Reports, exhibits and the eleven model ids | Reports and exhibits live in the shared registry (L1). The eleven model ids stay as evidence ids; `?view=<id>` opens the owning report with that model expanded; `?report=<id>` and `?exhibit=<id>` are new. `views-v5.test.ts` keeps its checks; a new test maps every model to one report. |
| T2 | Where report logic lives | The registry in `src/lib/reports/` (pure, no figures) and renderers in `src/components/reports/`, shared by every surface (L1, L3). Exhibit functions select engine outputs; no formulas in React, print or deck tooling (NFR-50). |
| T3 | Engine release | investor-v5 release 05.03: profiles, catalog pricing with target VCP, attrition, funnel feasibility, tornado ranking, member alternatives. `migrate` from 05.02; legacy and parity tests unchanged. |
| T4 | Investment module | New pure module beside the engine, reading R4 EBITDA and R5 cash; its inputs in the staff-only set until M6 releases them; import-graph rules extended. |
| T5 | Parameter catalog | Metadata in code (`src/lib/scenario/catalog.ts`), values in the private set; a test proves every input has one entry and one axis. |
| T6 | Axes in the set format | The set gains `profiles`, `scenarios` and `investmentCases`, each a partial patch over its own axis fields only; a validator rejects a patch that touches another axis. The existing `presets` list maps to scenarios. |
| T7 | Scenario state | One state: axis selections plus overrides. Saved and shared scenarios store both, so a revised set never silently changes a saved scenario. |
| T8 | Snapshot contract | L2: id, parent, owner, tenant, lifecycle, axis versions, inputs, overrides, outputs by hash, engine, schema and model versions, set id, input and output hashes, as-of, approval, disclosures. Lab shares, prints, releases and plan versions all produce or reference one. Old snapshots stay readable. |
| T9 | Print and static artifacts | Print Analysis composes the registry's exhibits in the exhibit variant from one snapshot, through browser print to PDF. Static exports (SVG or PNG plus a JSON sidecar) are rendered on the server from the same React renderers for decks. |
| T10 | Business Planning Lab reconciliation | Synthetic fixtures prove the lab and a plan seeded from the same set agree on revenue, gross contribution, EBITDA and requirement; the private tests keep doing it on the real set. |
| T11 | Release storage | Releases and their manifests in private blob with a `current` pointer per audience, the pattern of the assumption sets and deck slides; a release is immutable. |
| T12 | Audience enforcement | One server-side policy function (L5) used by exhibit data, export and share routes; import-graph and private-value guards extended to `src/lib/reports` and `src/components/reports`. |
| T13 | Vertical slice first | `network.annual-revenue` end to end (L8 step 1) before the other exhibits, to prove the registry, snapshot, renderer, export and reconciliation contracts. |
