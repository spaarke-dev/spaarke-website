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
STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=Em npm run -s engagement:check
```

### The acceptance suite (task 009)

`npm run engagement:check` (`scripts/check-engagement.mts`, then `npm run test:scenario`) is the one suite every track runs before a push. `investor:check` still runs the same script, without the scenario tests. Without storage it runs the pure checks only. It covers:

- every investor raise check (sessions, sign-in, sharing, material, connector, reports);
- engagements: grouping, the backfill, the access matrix for every resource class (`authorize`);
- isolation: real requests as a participant of another engagement for each resource class (introductory of another program, diligence, organization, private draft, internal, public writes) get a 404, and the scenario routes return nothing across engagements;
- entry: transfer codes (once, ten minutes, races), connector keys (off, new), key reset (old link, sessions, codes and connector stop), the sharing alert;
- content approval, assumption sets and the scenario store;
- a search that fails when a route or file reads private material, signs a file link, builds the page or reads figures without `authorize` (or the admin area), and when a participant route skips `investorRequest`;
- the scenario engines (Track B's synthetic fixtures, import graph, and parity when `SCENARIO_PARITY_PACKAGE` points at the private package).

Each check names the requirement it proves. All figures in it are synthetic.

## Deployment

Push the branch; the pull request's Azure preview environment builds (about 10 minutes). Batch pushes: the repository is private on GitHub Free (2,000 Actions minutes a month). `main` deploys to production; nothing merges to main without Ralph.

## Rules that apply to every task

- No round terms, investor or firm names, keys, codes, lab figures, qualification rules or engagement content in git, logs or telemetry.
- Every resource goes through the access check (task 003) once it exists; the UI is never the boundary.
- Voice: no em dashes, US spelling, "members" for network firms, never "moat".
- Invitations stay held until Phase 1 passes UAT (FR-29).
