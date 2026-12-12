# Business Planning Lab (BP-01)

**Status:** Live in production. Built and verified 2026-12-10 (tasks 040 to 069; see [notes/verification.md](notes/verification.md)), merged in PR 304, with Business Plan access and version labels added in PR 314 (2026-12-12). Production setup is done: Ralph is the approver (`PLAN_APPROVERS`), the locked reference is uploaded, and the working plan "Spaarke business plan, v5 baseline" is seeded from the approved inv-1 v5 set. Waiting on Ralph: set the opening balances, confirm the seed financing event, and approve the plan in the Lab. Lighthouse on `/admin/plan` is still to run.
**Master plan:** Phase 4 of the [Engagement Method](../engagement-method/README.md).
**Branch:** merged to main; the worktree `C:\code_files\spaarke-website-wt-business-planning` is reused for follow-up branches.

An internal management mode of the Scenario Lab at `/admin/plan`. Spaarke's staff build, review, approve and export the five-year business plan and the 24-month operating budget there, on the same engine as the investor lab:

- five-year consolidated plan and 24-month operating budget;
- representative Firm-MSO cohort projections;
- central workforce and expense planning;
- integrated projected P&L, balance sheet and cash flow;
- capitalization and financing requirements;
- reports, CSV, Excel (values only) and a printable PDF.

Out of this phase: individual Firm-MSO financials, legal-entity consolidation, accounting integrations, budget versus actual.

## Documents

- [spec.md](spec.md): requirements FR-50 to FR-61, NFR-40 to NFR-44, Ralph's answers.
- [plan.md](plan.md): stages, order, milestones, risks.
- [tasks/TASK-INDEX.md](tasks/TASK-INDEX.md): tasks 040 to 061 and the wrap-up, 069.
- [current-task.md](current-task.md): the active task, for picking work up after a break.
- [notes/coordination.md](notes/coordination.md): how this branch and `feat/engagement-method` share `src/lib/scenario/*`.

The design and the UI reference hold salaries and financial figures, so they stay private: `C:\code_files\spaarke-research\2026-12-business-planning-lab\source\`. No plan figure, salary or reference value goes into git, logs or telemetry.

## Local development

- node_modules is a junction to `spaarke-website-wt-investor-raise\node_modules`: no `npm install` here. Adding `exceljs` (task 057) is the one dependency change; install it in the junction's target and commit `package.json` and the lockfile.
- Engine tests: `npm run test:scenario` and, from task 040, `npm run test:plan`.
- Acceptance: `STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=Ck npm run -s engagement:check` with Azurite running.
- Parity with the private references: set `SCENARIO_PARITY_PACKAGE` to the extracted v07 package (and, from task 042, `PLAN_REFERENCE_PACKAGE` to the v06 reference) before the tests.
- A local `npm run build` fails on the junction; compile with `npx next build --webpack`, and let the PR preview build the standalone output.
- Admin pages run locally with `MA_DEV_PRINCIPAL=admin` in `.env.development.local` (never committed) and `npx next dev --webpack -p 3123`.

## Deployment

PR to `main`, checked on the Azure SWA preview, merged on Ralph's say-so. `/admin/plan` sits under the existing `admin` route rule in `staticwebapp.config.json`.
