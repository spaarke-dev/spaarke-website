# Task index

Engagement Method tasks. Status: not-started, in-progress, done. Task 007 belongs to website-update-r3 (track B).

## Phase 0: Foundations

| Task | Title | Depends on | Status |
|---|---|---|---|
| [001](001-contracts.md) | Contracts between tracks | none | done |
| [002](002-engagement-records.md) | Engagement records and participants | 001 | done |
| [003](003-access-check.md) | One access check | 002 | done |
| [004](004-transfer-code-and-connector-key.md) | QR transfer code and connector key | 003 | done |
| [005](005-sharing-alert-and-key-reset.md) | Sharing alert, key reset, UAT key rotated | 003 | done (UAT key rotation: Ralph clicks New key on the UAT member after deploy) |
| [006](006-content-approval.md) | Content approval | 003 | done |
| [007](007-scenario-engines.md) | Scenario engines and lab components (website-update-r3) | 001 | done (PR 283, merged to main and into this branch) |
| [008](008-assumption-sets-and-scenario-store.md) | Assumption sets and the scenario store | 003, 007 | done |
| [009](009-engagement-check.md) | The engagement acceptance suite | 003 | done |
| [010](010-workspace-shell.md) | Workspace shell with participant avatars | 003 | done (feat/em-010-workspace-shell, merged in, with the later sticky top bar fix 13a58c2) |

## Phase 1: Investor workspace

| Task | Title | Depends on | Status |
|---|---|---|---|
| [011](011-investor-navigation.md) | Investor navigation, Overview and Thesis | 010, 006 | done |
| [012](012-fit-questionnaire.md) | Fit questionnaire, six questions | 011 | done |
| [013](013-fit-score.md) | Fit score and its rules | 012 | done |
| [014](014-diligence-and-dispositions.md) | Diligence activation and dispositions | 003, 006 | done (claude/em-014-diligence-bf9aca, merged in) |
| [015](015-investor-lab.md) | Investor Lab v4 in the workspace | 007, 008, 011 | done |
| [016](016-assistant-view-context.md) | Assistant aware of the view | 011 | done |
| [017](017-phase-1-verification.md) | Privacy text, verification and UAT | 011, 012, 013, 014, 015, 016 | done except Ralph's UAT (launch gates in notes/launch-gates.md) |
| [018](018-scenario-lab-uat-1.md) | Scenario Lab, UAT round 1 | 015, 017 | done |
| [019](019-scenario-lab-uat-2.md) | Scenario Lab, UAT round 2 | 018 | done (awaiting Ralph's UAT) |

## Phase 2: Prospects (outline)

| Task | Title | Depends on | Status |
|---|---|---|---|
| [020](020-phase-2-spec.md) | Spec revision for Phase 2 | 017 | not-started |
| [021](021-qualification.md) | Qualification and activation | 020 | not-started |
| [022](022-member-corporate-workspaces.md) | Member and corporate workspaces | 020, 010 | not-started |
| [023](023-mlo-lab.md) | MLO Lab v3 and the investor permission | 007, 008, 022 | not-started |
| [024](024-transition-planner.md) | Transition planner | 023 | not-started |
| [025](025-business-case-versions.md) | Business case versions | 023 | not-started |

## Phase 3: Intelligence (outline)

| Task | Title | Depends on | Status |
|---|---|---|---|
| [030](030-phase-3-spec.md) | Spec revision for Phase 3 | 017 for the investor parts; Phase 2 exit gate for 034 | done |
| [031](031-assistant-model-tools.md) | Assistant scenario answers | 030 | built; Ralph reviews redirects |
| [032](032-reviewed-scenarios.md) | Reviewed investor scenarios | 030 | built (2026-12-09) |
| [033](033-internal-dashboard.md) | Internal dashboard | 030 | built (2026-12-09) |
| [034](034-agreement-to-project.md) | Agreement to project | 030 | not-started |
| [035](035-scenario-walkthrough.md) | Scenario Walkthrough | 030, 019 | built (awaiting Ralph's text approval and presets) |

## Phase 4: Business Planning Lab (BP-01)

Tasks 040 to 061 and the Phase 4 wrap-up, 069, live in [projects/business-planning-lab/tasks/TASK-INDEX.md](../../business-planning-lab/tasks/TASK-INDEX.md), on branch `feat/business-planning-lab` (added 2026-12-10).

## Wrap-up

| Task | Title | Depends on | Status |
|---|---|---|---|
| [090](090-project-wrap-up.md) | Project wrap-up | all | not-started |
