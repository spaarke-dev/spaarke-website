# Decisions

Prepared 2026-12-13. Management decisions are Ralph's (with finance or counsel where noted); each has a recommendation that the design assumes until he answers. Technical decisions are made here and can be changed in review. A blocking decision is one the spec cannot be finished without.

## Management decisions

| # | Decision | Recommendation | Blocking |
|---|---|---|---|
| M1 | **Scenario preset names and meaning.** The approved set calls its +10% price case "Premium" and opens on it; the design's "Standard" is close to that case, and its "Premium" adds a +15% price to the deck's Accelerated pace. | Business scenarios **Conservative, Standard, Premium**, with Standard carrying exactly today's approved case so investors see no change when the lab opens. Premium is the higher price and execution case. Premium stress stays a separate sensitivity. | Yes |
| M2 | **Values for Conservative and Premium.** Investors stopped seeing Conservative and Accelerated in v5. | Take the design's values as starting points into a new private set version for your review; nothing reaches investors until you approve that set. | Yes |
| M3 | **Opening view.** | The Executive Financial Summary, on Standard and the Medium profile. | No |
| M4 | **Firm profiles.** The design's Small and Large differ from the set's portfolio segments, and a weighted mix driving revenue conflicts with contract section 6. | Approve Small, Medium and Large as archetypes. Release 1: one profile per scenario for every cohort. A weighted mix of profiles in network revenue comes later, with a contract amendment. | Yes |
| M5 | **Pricing basis for investors.** The set uses one relative fee; the design uses catalog components, with the target VCP setting the base fee. | Catalog components for investors, the target VCP initializing the base fee, a direct quote allowed, the dedicated markup labeled a sensitivity. | Yes |
| M6 | **Enterprise & Investment Value (R6).** Valuation, ownership and returns are staff-only and go to Meet today (Engagement Method FR-27, FR-40); no SAFE terms, multiples or hold period are approved. | Build R6 as a separately tested module, **staff-only** first. Release it to investors only after you approve the terms and counsel reviews the return illustrations; leave it out of investor print until then. | Yes |
| M7 | **Source for Financial Performance and Capital Requirements.** The investor engine has no capex, tax or payables; full statements exist only in the Business Planning Lab. | Use the investor engine now, with capex, tax and payables shown as "not modeled". Switch R4 and R5 headline figures to the approved plan's statements once the plan is approved and its publication contract is unlocked. | Yes |
| M8 | **Finance definitions** for investor reports (finance). | EBITDA: the engine's figure, labeled "operating EBITDA, before capex and tax". Sustained positive cash: the contract's rule (all later monthly cash movements at or above zero to month 60). Auto-sized raise: the 24-month figure as the headline, 60-month beside it. Reserve: no policy until finance sets one; show the minimum-liquidity input. | No (defaults stand) |
| M9 | **Central cost source** for investors. | The approved capacity rule; the detailed budget stays in the Business Plan. | No |
| M10 | **Wizard and Walkthrough.** | The six-step Wizard replaces the Walkthrough and reuses its approved wording for the member and scale questions. Step 5 shows capital and funding; the investment part appears only once R6 is released. | No |
| M11 | **Print Analysis.** | A purpose-designed analysis built from the same report data, printed to PDF through the existing print pipeline; Executive (4 pages), Standard (12) and Detailed (12 plus assumptions and methodology). Each print stores an immutable snapshot. Recipient name optional. PowerPoint later, if wanted. | No |
| M12 | **Release order with the deck.** The deck's finance appendix is still on legacy pricing. | Investor prints may circulate once the new set is approved; refresh the deck appendix from the same snapshot in the same week. | No |
| M13 | **Intercompany elimination.** No internal charges exist, so the design's elimination test means nothing yet. | Drop the intercompany wording from investor reports until the parent and local diagnostic is in scope. | No |
| M14 | **New member-side inputs:** internal build, demand growth with fixed and variable shares, new service revenue and margin. | Approve as optional advanced inputs with defaults of zero shown as "not entered", so the Capability Dividend is never inflated by a default. | No |
| M15 | **Readiness and retirement lags** in the investor default. The approved set has both at zero; the design's values raise cost. | Keep zero in Standard; carry the design's lags in Conservative. | No |

## Technical decisions

| # | Decision | Choice |
|---|---|---|
| T1 | Reports and the eleven model ids | Reports are a layer above the existing views; ids stay, `?view=<id>` opens the owning report with that model expanded; `?report=<id>` is new. `views-v5.test.ts` keeps its id and key checks, and a new test maps every model to one report. |
| T2 | Where report logic lives | Pure report adapters in `src/lib/scenario/reports/`, one per report, reading one `calculate()` result. No formulas in React or print layouts (NFR-50). |
| T3 | Engine release | investor-v5 release 05.03: profiles, catalog pricing with target VCP, attrition, funnel feasibility, tornado ranking, member alternatives. `migrate` from 05.02; legacy and parity tests unchanged. |
| T4 | Investment module | New pure module beside the engine, reading R4 EBITDA and R5 cash; its inputs in the staff-only set until M6 releases them; import-graph rules extended. |
| T5 | Parameter catalog | Metadata in code (`src/lib/scenario/catalog.ts`), values in the private set; a test proves every input has one entry and one axis. |
| T6 | Axes in the set format | The set gains `profiles`, `scenarios` and `investmentCases`, each a partial patch over its own axis fields only; a validator rejects a patch that touches another axis. The existing `presets` list maps to scenarios. |
| T7 | Scenario state | One state: axis selections plus overrides. Saved and shared scenarios store both, so a revised set never silently changes a saved scenario. |
| T8 | Snapshot contract | Inputs, overrides, axis ids, outputs, engine and schema versions, model version, set id, input hash and output hash, as-of time. Shared snapshots and prints use it; old snapshots stay readable. |
| T9 | Print | The same adapters render print pages; totals checked against the snapshot in a test. Browser print to PDF; no server renderer in release 1. |
| T10 | Business Planning Lab reconciliation | Synthetic fixtures prove the lab and a plan seeded from the same set agree on revenue, gross contribution, EBITDA and requirement; the private tests keep doing it on the real set. |
