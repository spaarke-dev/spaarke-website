# Shared financial report library: contracts (L1 to L8)

Canonical architecture for how Spaarke's financial reports and exhibits are defined, calculated, rendered and published, on every surface: the investor Scenario Lab, Our Pitch and the investor overview, pitch and customer decks, the Business Planning Lab, member and corporate engagement, the public website and, later, performance tracking. Source: "Investment Economics: Reporting & Scenario Design v02" (sections 01A to 01F), which supersedes v01; Ralph made v02 the canonical reference on 2026-12-13.

The rule these contracts serve: a financial exhibit is defined once, calculated by the shared engine, and rendered from a pinned snapshot wherever it appears. No surface recomputes a figure, copies an exported number into its own template, or keeps its own copy of the engine. Consistent numbers are the result, not the goal; the goal is that every surface shows the same exhibit.

```
Approved assumptions (private sets) ──> shared engine (kernel, investor-v5, plan engine, later mlo)
                                            │
                       snapshot service (L2): pinned, hashed, lifecycle-tracked results
                                            │
                       report library (L1): reports, exhibits, metric definitions, methodology
                                            │
                       renderers (L3): card · exhibit · interactive · detailed · performance
                                            │
       Scenario Lab · Our Pitch · decks · Business Plan · member and corporate labs · website
                                            │
                       publication manifest (L4) and audience policy (L5) govern what is released where
```

## L1. Report and exhibit registry

- **Location:** `src/lib/reports/` (new, pure, no figures, no React). Owned by BP-03; additions by any project through a reviewed change to the registry.
- **Report:** `{ reportId, version, title, question, exhibits: exhibitId[], evidence: modelId[], methodology, disclosures }`. Report ids: `summary`, `member-value`, `mso-profitability`, `enterprise-scale`, `financial-performance`, `capital-requirements`, `investment-value`. Hosts may add an audience-specific introduction; they may not change the title, the computed conclusion or the qualifications.
- **Exhibit:** `{ exhibitId, version, title, conclusion(result), metrics: metricId[], series: SeriesSpec[], table: TableSpec, units, periods, scope, dependsOn: { outputs, parameters }, methodology, qualifications, variants, audiences, status }`. Ids follow `<domain>.<name>`, for example `network.annual-revenue`, `mso.unit-economics`, `member.comparative-investment`, `group.five-year-summary`, `funding.monthly-cash`, `investment.valuation-matrix`.
- **Metric:** `{ metricId, label, unit, period, read(result), format }`. Grows out of `FIGURES_V5` (`what-if-v5.ts`) and `MEASURES` (`plan/overview.ts`); `publication.ts` `ALLOWED_METRICS` ids map onto metric ids.
- **Exhibit functions are pure selections** of engine outputs: they read a result, never call a provider or compute a financial quantity the engine does not output (commercial-v2 NFR-50). A missing output is an engine change, not an exhibit formula.
- **Conclusions are computed** from the result and change with it, unfavorable outcomes included.
- **Versioning:** a change to meaning (metric, series, scope, methodology) is a new exhibit version; a layout change is a renderer version (L3). Old versions stay resolvable so old snapshots and releases re-render identically.
- **Existing ids keep working.** The eleven lab model ids (`INVESTOR_VIEW_IDS`) become evidence ids under reports; the plan's report and table ids (`plan/reports.ts`) become the detailed variant of the matching exhibits; `investor-sources.ts` citation slugs gain exhibit slugs.

## L2. Scenario snapshots and lifecycle

- **Snapshot:** immutable record `{ snapshotId, parentId, owner, tenant (program and engagement), lifecycle, label, engine, engineVersion, schema, modelVersion, setId, axes: { profile, scenario, investment } with their versions, inputs, overrides, outputs (or output reference), inputHash, outputHash, asOf, effectiveDate, approval, disclosures }`. Hashes use the existing `stamp()` and `inputHash` (`commercial/stamp.ts`) and the plan's `hash.ts`; outputs are stored by hash the way plan results are (`plan/results.ts`).
- **Lifecycle states:**

| State | Who creates it | Rule |
|---|---|---|
| Approved canonical | Spaarke, through a release (L4) | the publication baseline; decks, website, investor overview and the lab's default bind to a pinned one; changes only through a new release |
| Exploratory | investor, prospect, member or staff | a private fork with `parentId` and overrides; saved and shared explicitly; can never change a canonical snapshot or another person's |
| Validated business case | Spaarke with a member or corporate client | reviewed scope, price, capacity, quality and feasibility; records approvals and open conditions |
| Approved operating plan | Spaarke | from a validated case or the Business Planning Lab; records effective date and contractual differences; never promoted automatically |
| Actual | imported | authorized actuals with period, source and as-of; compared with a pinned approved baseline; revisions kept |

- **Existing records map in:** the served assumption set plus its default preset is today's approved canonical scenario; lab work copies, named and shared scenarios are exploratory; BP-01 plan versions in `approved` status are approved operating plans. Business cases and actuals are new (actuals use the reserved `actualsRef`).
- **Reproducibility:** the same snapshot, engine and model versions and exhibit version yield identical metrics and series on every surface. A snapshot is never recalculated on a newer engine silently (commercial-v2 C1); re-running it is a new snapshot with the old one as parent.

## L3. Variants and renderers

| Variant | Use | Constraints |
|---|---|---|
| Card | headline metric or compact chart (Our Pitch tiles, investor overview, website) | keeps period, unit and scenario label |
| Exhibit | slide-sized chart and table (decks, Print Analysis) | full definitions and visible qualifications |
| Interactive | the Scenario Lab and member labs | shared data plus editable parameters; an edit changes the scenario, never a chart's local state |
| Detailed | schedules and methodology (Business Plan, diligence) | permission-scoped; reconciles to the summaries |
| Performance | approved baseline against actuals, with variance | separate actual source and as-of date (later phase) |

- **One React renderer set** in `src/components/reports/`, built on the existing chart and table parts (`scenario/parts.tsx`, `format.ts`, `chrome.tsx`), renders every variant on the site and in print.
- **Static artifacts** (deck slides, PDF pages) come from the same renderer, rendered by the site from a pinned snapshot, exported as SVG or PNG with a JSON sidecar of the exhibit data and its identity. Deck generators place the exported exhibit; they do not compute or retype its figures.
- Every rendered exhibit carries its identity: snapshot id and label, exhibit id and version, renderer version, as-of date, and the version line ("Engine vXX | Model vXX").
- Rendering may round for presentation; the reconciliation suite (L6) checks the unrounded values.

## L4. Publication manifest and controlled release

- **Release:** `{ releaseId, audience, snapshotId, outputHash, exhibits: [{ exhibitId, version, variant, rendererVersion, artifactHash, consumer }], approvedBy, approvedAt, publishedAt, supersedes }`, stored privately with a `current` pointer per audience, the pattern the assumption sets and deck slides already use.
- **Stages:** propose (a revision from the approved baseline, with rationale and changed assumptions) → calculate and reconcile → review and approve (Ralph; finance where the change touches finance policy) → generate and stage (all affected artifacts from the pinned versions; cross-surface comparison) → release (move the pointer; one pointer per audience so surfaces never mix versions) → audit and roll back (prior releases and artifacts kept; never rewrite a released investor export).
- **Dependency index:** from parameter and output ids to exhibits to consumers, generated from the registry and a consumer list, so a changed assumption lists every affected surface before release.
- **Publishing is explicit.** An approved assumption set no longer reaches investors only by being approved; the release that pins it does. Until L4 is built, today's rule stands (`servedInvestorSet` serves an approved set at once), and decisions record which consumers moved.

## L5. Audience and access policy

- **Audiences:** `public`, `investor`, `investor-plan` (per-contact Business Plan grant), `member` and `corporate` (per engagement), `staff`.
- Each exhibit and variant declares its audiences; the server refuses data, renders and exports outside them. Hiding on the client is not security.
- Enforcement sits at the data boundary: exhibit data routes, export routes, cached renders, comparisons and shared links all check the audience; the existing resource classes (`authorize.ts`), material audience classes (`investor-material.ts`), preset visibility (`presetsFor`), publication allowlists (`publication.ts`) and plan grants (`plan/access.ts`) become inputs to one policy function.
- Investor exhibits use approved aggregate data only; budgets by position, member records and staff-only modules (dilution, investment until released) never reach investor bundles, caches or exports. Import-graph and private-value guards extend to the library.

## L6. Reconciliation suite

- For each released exhibit: the metric ids, raw values, periods, units and series on every consumer equal the snapshot's, with tolerance only for presentation rounding.
- Lab against plan: a plan seeded from a set agrees with the lab on the shared exhibits (revenue, gross contribution, EBITDA, requirement), on synthetic fixtures in CI and on private sets in the private tests.
- Print against screen: a Print Analysis page equals the interactive exhibit for the same snapshot.
- Release: a manifest's artifact hashes match the artifacts served.

## L7. Ownership and change process

| Piece | Owner | Others |
|---|---|---|
| Engine, providers, kernel | commercial-v2 contract (C1 to C9) | BP-01 shares the kernel; changes reviewed by both |
| Registry, renderers, snapshot shape, manifest, audience policy | BP-03 | consumers request exhibits through a registry change |
| Plan engine and plan records | BP-01 | plan reports become detailed variants (L3) |
| Scenario store and workspace shell | Engagement Method (C3, C4) | snapshot fields added by BP-03 under this contract |
| Deck and customer-deck generators (private) | deck projects | consume released exhibit exports only |

Changes to L1 to L6 need a note here and in the affected project's contracts. New exhibits are additive and need no amendment.

## L8. Migration order

1. **Vertical slice:** `network.annual-revenue` through the registry, snapshot and renderers on the lab (R3), Our Pitch (today's `plan:revenue` tile and chart in `plan-series.ts`), the Business Plan revenue schedule, Print Analysis and a deck export.
2. The remaining investor exhibits (R0 to R5), then R6 for staff.
3. Release manifest and dependency index; investor decks move to released exports and their Python engine ports (`engine.py`, `cashmodel.py`) are retired.
4. Member and corporate exhibits once the member engine is on the commercial contract (decision M19); customer decks move to released exports.
5. Public website exhibits from a public-audience release (decision M20).
6. Performance variant once actuals are imported.
