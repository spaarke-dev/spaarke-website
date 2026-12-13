# Spaarke Engagement Method: plan

From [spec.md](spec.md) (approved 2026-12-08). Four phases, each with an exit gate. Phase 0 changes nothing an investor sees; Phase 1 is the investor workspace and must pass UAT before any invitation goes out.

## Approach

**Extend, don't duplicate.** The engagement model is the investor raise's records, generalized:

| Spec concept | Built on |
|---|---|
| Engagement program | A campaign. `CAMPAIGN_KINDS` gains `member` and `corporate`; `raise` is the investor program type |
| Engagement | A new `MaEngagements` row per organization (or per person at a personal address) within a program. Members point to it with `engagementId` |
| Participant | A campaign member (contact plus member row), as today |
| Stage, disposition, diligence, MLO permission | Fields on the engagement row, every change also written to the activity log |
| Access | The existing `inv_s` session and personal key, with one `authorize()` in front of every resource |
| Content approval | `MaInvestorMaterial` rows gain status and audience |
| Assumption sets | Blobs in `private-investor`, `<program>/assumptions/<engine>/<version>.json` plus a current pointer, the same pattern as the slides |
| Scenarios | A new `MaScenarios` table: private working copy per participant, immutable shared snapshots per engagement |
| Assistant | The investor chat and connector, given the view and, in Phase 3, tools |

**Contracts first.** Task 001 writes `notes/contracts.md`: the types, functions, tables, routes and component props each track builds to. website-update-r3 starts porting only after it, and this track builds against the same interfaces with stubs until the engines land.

**One acceptance suite.** `investor:check` becomes `engagement:check` (task 009), and every task adds to it.

## Phases

### Phase 0: Foundations

| Deliverable | Tasks | Spec |
|---|---|---|
| Contracts for every track | 001 | all |
| Engagement records and participants | 002 | FR-01, FR-02 |
| One access check | 003 | FR-04 |
| QR transfer code and connector key | 004 | FR-05, FR-06, FR-07 |
| Sharing alert, key reset, UAT key rotated | 005 | FR-08, FR-09 |
| Content approval | 006 | FR-10 |
| Scenario engines and lab components (website-update-r3) | 007 | FR-11 |
| Assumption sets and scenario store | 008 | FR-11, FR-12 |
| `engagement:check` with isolation tests | 009 | FR-14 |
| Workspace shell with participant avatars | 010 | FR-03, FR-13 |

**Exit gate:** the investor page runs on the new records, access check and shell with no lost function; `engagement:check` passes, including isolation; preview deployed.

### Phase 1: Investor workspace

| Deliverable | Tasks | Spec |
|---|---|---|
| Navigation, Overview and Thesis | 011 | FR-20, FR-21, FR-22 |
| Fit questionnaire, six questions | 012 | FR-23 |
| Fit score and its admin rules | 013 | FR-24 |
| Diligence activation and dispositions | 014 | FR-25, FR-26 |
| Investor Lab v4 in the workspace | 015 | FR-27 |
| Assistant aware of the view | 016 | FR-28 |
| Privacy text, verification, UAT on the preview | 017 | NFR-02, FR-29 |
| Scenario Lab, UAT round 1 (Ralph's feedback, 2026-12-09) | 018 | FR-27 |

**Exit gate:** a complete investor flow on the preview (enter, explore, Lab, Fit with score, meet, diligence opened by Spaarke), owner UAT, privacy text approved. Only then may invitations go out.

### Phase 2: Prospects (detail after a spec revision)

| Deliverable | Tasks | Spec |
|---|---|---|
| Spec revision for Phase 2 (qualification fields, workspace content) | 020 | FR-30 to FR-35 |
| Qualification and activation | 021 | FR-30 |
| Member and corporate workspaces | 022 | FR-31 |
| MLO Lab v3 and the investor permission | 023 | FR-32, FR-35 |
| Transition planner | 024 | FR-33 |
| Business case versions | 025 | FR-34 |

**Exit gate:** a qualified prospect reaches a reviewed business case on the preview.

### Phase 3: Intelligence (detail after a spec revision)

| Deliverable | Tasks | Spec |
|---|---|---|
| Spec revision for Phase 3 | 030 | FR-40 to FR-44 |
| Assistant scenario answers | 031 | FR-40 |
| Reviewed investor scenarios | 032 | FR-41 |
| Internal dashboard | 033 | FR-42 |
| Agreement to project | 034 | FR-43 |
| Scenario Walkthrough | 035 | FR-44 |

Proposed order (2026-12-09, after Ralph put the investor parts first): the investor parts (030, 033, 035, 032, 031) go ahead of Phase 2; 034 waits for Phase 2. 035 builds the lever library that 031 reuses (`notes/what-if-catalog.md`).

**Exit gate:** an auditable end-to-end workflow.

**Status (2026-12-12):** Phase 2 is not built; tasks 020 to 025 have not started. Phase 3 is built and on main except task 034 (agreement to project), which waits for Phase 2: the spec revision (030), the assistant's what-ifs (031), named scenarios (032), the staff dashboard (033) and the Scenario Walkthrough (035). Ralph tests what is built before the remaining design.

### Phase 4: Business Planning Lab (BP-01)

Added by Ralph on 2026-12-10. An internal management mode of the Scenario Lab at `/admin/plan`, on the same engine. Plan, stages and tasks 040 to 069 in [projects/business-planning-lab/plan.md](../business-planning-lab/plan.md); spec FR-50 to FR-61. It depends on Phase 1 only. Task 041 changes `src/lib/scenario/investor.ts` and lands first, in its own PR.

**Exit gate:** Ralph approves a business plan in the Lab, with all integrity checks passing.

**Business Plan access (Ralph, 2026-12-12):** a per-contact grant, set on the contact page by an admin with the investor role and audited. Staff with the grant open the Lab without the investor role; investors with it read the most recently approved plan, read-only, at /investor/plan. Production setup on 2026-12-12: Ralph is the approver (PLAN_APPROVERS), the locked reference is uploaded, and a working plan is seeded from the approved v5 set. Engine and model labels show under the Scenario Lab title and each plan's name.

**Status (2026-12-12):** live in production (PR 304, then PR 314 for access and version labels). The working plan is seeded and Ralph has access. The exit gate waits for Ralph to set the opening balances, confirm the seed event and approve the plan.

### Phase 5: Commercial model v2 (BP-02)

Added by Ralph on 2026-12-10, from the revision 02 commercial package. The investor Scenario Lab and the Business Planning Lab move to the revised commercial model on a new `investor-v5` engine beside the frozen `investor-v4`: independent price and cost, no automatic fee decline, billing terms, a choice of fixed seed or auto-sized funding, then assurance and the productivity ledger. Plan, stages and tasks 070 to 099 in [projects/commercial-v2/plan.md](../commercial-v2/plan.md); spec FR-70 to FR-82. It builds on Phase 4, merged to main on 2026-12-10 (PR 304).

**Exit gate:** Ralph approves a v5 assumption set for investors, and the release 2 fixtures pass.

**State 2026-12-12:** exit gate met. Built and deployed (PR 311), the release 2 fixtures pass, and Ralph approved v5 for investors: inv-1 is served the approved v5 set, now Model v05.01 (set 2026-12-12). Tasks 070 to 099 are done; Lighthouse on the live labs stays with Ralph's signed-in review.

### Wrap-up

Task 090.

## Dependencies

- 001 before everything; 002 before 003; 003 before 004, 005, 006, 008, 010.
- 007 (website-update-r3) runs in parallel after 001; 008 can stub the engines and finishes once 007 lands; 015 needs both.
- 010 before 011; 012 before 013; 014 needs 003 and 006.
- Phase 2 starts after the Phase 1 exit gate and its spec revision (020).

## Milestones

| Milestone | Done when |
|---|---|
| M0 Contracts agreed | 001 done and acknowledged by website-update-r3 |
| M1 Foundations | Phase 0 exit gate |
| M2 Investor workspace in UAT | Phase 1 on the preview |
| M3 Invitations may go out | Phase 1 exit gate |
| M4 Prospects | Phase 2 exit gate |
| M5 Intelligence | Phase 3 exit gate |
| M6 Business plan | Phase 4 exit gate |
| M7 Commercial model v2 | Phase 5 exit gate |

## Risks

| Risk | Mitigation |
|---|---|
| Regressions in the live investor code while generalizing it | Phase 0 changes nothing visible; `engagement:check` keeps every investor-raise check; preview before merge |
| Isolation bug exposes one engagement's data to another | One `authorize()` used everywhere; direct URL and API tests per resource class in 009 |
| Lab figures shown as established before reconciliation | Unreconciled flag driven by the assumption set's status; reconciliation is a launch gate |
| Two tracks diverge on interfaces | `notes/contracts.md` first; changes to it are agreed by message before code |
| Actions minutes on the private repo | Batch pushes; preview deploys at task groups, not per commit |
| Slow local machine (seen 2026-12-08) | Long checks in the background; Azurite started once per session |

## Dependency: shared financial report library (2026-12-13)

BP-03 ([scenario-lab-reporting](../scenario-lab-reporting/README.md)) builds the shared report library, snapshot lifecycle and publication manifest as a shared foundation (design.md, item 7). Phase 2 (member business case, MLO Lab) and Phase 3 (shared and reviewed scenario versions) build on its contracts L1 to L8 rather than on member-specific reports; the member engine moves onto the commercial contract first (BP-03 decision M19).
