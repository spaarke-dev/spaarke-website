# Spaarke Engagement Method

**Status:** In progress (spec approved 2026-12-08; Phase 0 next)

One engagement platform for investors, prospective member law firms and corporate legal departments: shared records, access, a private workspace shell, deterministic scenario models, an assistant and approved content, with distinct content and permissions per type. It grows out of the investor raise (`projects/investor-raise/`, on main since 2026-12-08).

- Design: [design.md](design.md)
- Spec: [spec.md](spec.md) (approved 2026-12-08)
- Plan: [plan.md](plan.md)
- Tasks: [tasks/TASK-INDEX.md](tasks/TASK-INDEX.md)
- Contracts between tracks: [notes/contracts.md](notes/contracts.md) (task 001)
- Private source documents and the Scenario Labs v07 package: `C:\code_files\spaarke-research\2026-12-engagement-method\source\` (never in git)

## Tracks

| Track | Session | Branch / worktree |
|---|---|---|
| Foundations, workspace, investor Phase 1 | Investor campaign manager (this project's owner session) | `feat/engagement-method`, `spaarke-website-wt-engagement-method` |
| Scenario engines and lab components | website-update-r3 | `feat/scenario-engines` (its own worktree) |
| Approved figures, deck, content | Updated investor deck session | private storage only |

## Tech stack

Next.js 16 App Router, TypeScript, Tailwind v4 and the site's primitives; Azure Static Web Apps (hybrid); Azure Table and Blob Storage (`Ma*` tables, `MA_TABLE_SUFFIX`, the `private-investor` container); SendGrid; Graph booking; Claude in Microsoft Foundry. No new Azure resources.

## Local development

```
npm install
npm run dev
```

Checks run against Azurite (`npx azurite --silent --location <scratch folder>`):

```
STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=Inv npm run -s investor:check
```

`investor:check` becomes `engagement:check` in task 009.

## Deployment

Push the branch; the pull request's Azure preview environment builds (about 10 minutes). Batch pushes: the repository is private on GitHub Free (2,000 Actions minutes a month). `main` deploys to production; nothing merges to main without Ralph.

## Rules that apply to every task

- No round terms, investor or firm names, keys, codes, lab figures, qualification rules or engagement content in git, logs or telemetry.
- Every resource goes through the access check (task 003) once it exists; the UI is never the boundary.
- Voice: no em dashes, US spelling, "members" for network firms, never "moat".
- Invitations stay held until Phase 1 passes UAT (FR-29).
