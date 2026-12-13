# Spaarke Engagement Method: design

Design notes from 2026-12-08. Ralph wants the private investor page (`projects/investor-raise/`, live on main since 2026-12-08) to grow into the **Spaarke Engagement Method**: one consistent way of working with investors, prospective member firms and corporate legal departments, on one shared technical and content architecture. This note sets out what exists, the shared foundations to build first, the three phases, how the work splits across sessions, and the owner's decisions, before `spec.md` is written.

**Repository.** Private since 2026-12-08; everything pushed before then was public. The source documents are marked confidential. They, the financial assumptions, qualification rules, round terms, firm names and any engagement content live in `C:\code_files\spaarke-research\2026-12-engagement-method\` or in private storage, never in git. This note and the spec describe mechanisms only.

## Source documents

In `spaarke-research\2026-12-engagement-method\source\` (private):

- `Spaarke_Engagement_Strategy_Team.pdf` / `.pptx`: the team discussion deck (13 slides).
- `Spaarke_Engagement_Strategy_Implementation_Guide.pdf`: the implementation guide with UI mockups (13 pages).
- `Spaarke_Scenario_Labs_v07.zip`: the current reference components, Investor Scenario Lab v4 (twelve views) and MLO Scenario Lab v3, with a shared snapshot helper, tests and `V07_UPGRADE.md`. All test suites pass (checked 2026-12-08). It supersedes `Spaarke_Engagement_Scenario_Labs.zip` (Lab v3 and MLO Lab v2; `scenario-labs-README.md`).
- `investor-lab-v2-README.md`: the Investor Lab v2 methodology that later versions inherit.

The reference components are not deployable: no storage, authorization, telemetry or network calls. They are ported, not copied: real Spaarke components and design tokens, the site's test conventions.

## Why

Three relationships run the same arc: someone learns about Spaarke, both sides test whether there is a fit, they work through the numbers together, and the relationship moves to a decision. Today only the investor arc has a workspace, and it is a long single page under the public site header. The guide asks for one engagement platform with three types, so the investor work is not rebuilt for members and corporate clients, and so the experience itself shows how Spaarke operates: permission-aware, stage-aware, with deterministic models and an assistant that explains rather than invents.

## The three engagement types

| Type | Who | Unit of engagement | Stages (guide) |
|---|---|---|---|
| Investor | An individual investor or an investment organization | One person (several for a fund) | Explore, establish fit, evaluate and decide |
| Member | A prospective member law firm | The organization, with its own participants | Explore and assess, design and agree, transition |
| Corporate | A corporate legal department considering Managed Legal Operations | The organization, with its own participants | Explore and assess, design and agree, transition (an agreed service arrangement, no Firm-MSO) |

Terminology follows the guide and the voice rules: law firms in the network are **members**; "partner" means a law firm's own partners. The member type is "Member Engagement"; the corporate type is "Corporate Legal Engagement".

## What already exists

| Guide asks for | What the site has (investor raise, market access) | Where |
|---|---|---|
| Organization, contact, engagement, participant | Organizations, contacts, campaigns with a `kind` (a raise is one kind), members per campaign | `src/lib/market/organizations.ts`, `contacts.ts`, `campaigns.ts` |
| Stage history, interactions | Stages with templates and marks, one activity log, pipeline | `stages.ts`, `activity.ts`, `pipeline.ts` |
| Individual invitations, return and cross-device | `/i/<key>` personal link, sealed 90-day `inv_s` session, "Email me a link", QR and "Email me my link" | `investor-access.ts`, `investor-session.ts`, `investor-signin.ts` |
| Colleague joins only after approval | Referred members, same-organization join with a cap, access requests and the approval queue | `share.ts`, `access-requests.ts`, `shared-inbox.ts` |
| Approved materials | Material editor with undo, private deck, video and slides with signed links | `investor-material.ts`, `investor-files.ts` |
| Fit | A three-step fit card and answers | `FitCard.tsx`, `investor-answers.ts` |
| Ask Spaarke AI with citations | Investor chat on approved material, chat log, the personal connector | `src/lib/insights/`, `investor-chat-log.ts`, `src/app/mcp/i/` |
| Deck viewer, booking, alerts, morning report | Deck viewer, Graph booking, alerts, daily report | `DeckViewer.tsx`, `src/app/meet/`, `alerts.ts`, `reports/` |
| Scenario labs | Investor Lab v2 and an earlier member lab, on unlisted public routes, held | PR 277 (`src/components/scenario-lab/`, `member-lab/`), website-update-r3 |
| Public entry for prospects | Design Partner Program lead form, `/meet`, contact form | `projects/overview-landing-page/`, `src/app/meet/` |

So most of investor Phase 1 exists. The new work is the generalization (engagement types beyond a raise, organization-level engagements), the private workspace shell, review and dispositions, the scenario store and server-side models, the AI tools, and content approval.

## Owner decisions (2026-12-08)

| # | Topic | Decision |
|---|---|---|
| 1 | Access and security | Ease of entry beats high security: visitors will not do much work to get in. The personal key stays, and sharing it must not be possible in practice. Other hardening is welcome only if it does not make getting in harder. |
| 2 | Fit asks for an investment range | Yes. It is informational, not an offer of securities. (Replaces the 2026-12-05 "no amount" rule for the fit card.) |
| 3 | Lab assumptions | Every default figure in both labs is flagged as not yet reconciled with the approved financial model, and reconciling them is a launch gate. |
| 4 | Labs in the public repo | The calculation code may be public; figures load from private storage; labs open only inside the signed-in workspace. |
| 5 | Where engagement records live | In the website's own storage. Not Dataverse, not commingled with the Spaarke core application. |
| 6 | Reference package | Received: `Spaarke_Engagement_Scenario_Labs.zip`. |
| 7 | Investor raise PRs | Merged to main on 2026-12-08 (PR 261 and the privacy PR 260). The Engagement Method builds on main. |

What decision 1 means in practice (to confirm in the spec):

- Keep: the durable `/i/<key>` link, the 90-day session, "Email me a link", the QR code on a computer.
- Change without adding steps:
  - The QR code carries a one-use transfer code that expires in minutes, not the personal key. Scanning works the same.
  - The AI connector gets its own key, which the investor can turn off. Copying the URL works the same.
  - A key opened from many devices or places raises an alert for Ralph, who can issue a new key in one click. No extra check for the visitor.
- Rotate the UAT test member's key (it appeared in screenshots).

## Shared foundations (build first)

The guide's own rule: "establish shared contracts before building overlapping features". These six are what every phase and every type depends on. Each gets an interface in the spec before any phase work starts.

1. **Engagement records (C1).** A campaign becomes an engagement program of a type (investor raise, member program, corporate program). An engagement is one investor (today's member) or one organization with participants. Each engagement has a stage, an owner, a disposition with review history, and interactions from the existing activity log. Existing raise rows keep working; no copy of the data.
2. **Access (C2).** One authorization check, `authorize(principal, action, resource)`, used by every page, file link, API route and AI tool. Resources are classed public, introductory, diligence, organization-specific and private draft. Covers invitation redemption, the transfer code, connector keys, revocation, the sharing alert, and an audit entry for each grant and refusal. Stage never grants access by itself.
3. **Workspace shell (C3).** A private layout for `/investor` and the future member and corporate routes: no public header, audience toggle or announcement banner. The engagement type, account and privacy controls; navigation per type; a stage card; the AI companion (foldable, resizable, a full-screen sheet on phones). Built from the site's existing components and tokens.
4. **Scenario engine and store (C4).** The lab calculations as pure modules in `src/lib/scenario/` (investor, member), used by the browser for exploration and by the server for anything saved. Assumption sets (the defaults) load from private storage with a version and an approval status. Saved scenarios are versioned, immutable snapshots with engine version, inputs, outputs, author, engagement, visibility and review state, written with optimistic concurrency. Private drafts stay private.
5. **AI tools (C5).** Get context, preview a change, run the model, go to a view. Added to the existing investor chat and connector, every call through C2, with field and range checks, a before/after diff, and changes applied only after the user confirms. The model does no arithmetic.
6. **Content approval (C6).** Material gets a status (draft, approved) and an audience (engagement type, stage class). Only approved material reaches pages, the chat and the connector.

7. **Financial report library (added 2026-12-13, BP-03).** Reports, exhibits and metric definitions defined once and rendered from pinned snapshots on every engagement surface, in card, exhibit, interactive, detailed and performance variants. Snapshots carry lineage and a lifecycle (approved canonical, exploratory, validated business case, approved operating plan, actual); publication runs through approved releases with a manifest; each exhibit's audiences are enforced on the server. The member and corporate business case and performance tracking build on it rather than on their own reports. Contracts L1 to L8 in [scenario-lab-reporting/notes/contracts.md](../scenario-lab-reporting/notes/contracts.md).
Plus one **shared acceptance suite**: `investor:check` grows into `engagement:check`, with isolation tests (one engagement cannot reach another's records, files or scenarios), revocation, transfer-code replay, and AI tool authorization.

## Phases

| Phase | Scope | Exit gate |
|---|---|---|
| 0 Foundations | C1 to C6 interfaces and their first implementation, with the acceptance suite, under the existing investor page | The investor page runs on the new records and access check with no visible change |
| 1 Investor | The shell and navigation (Overview, Thesis, Scenario Lab, Fit, Diligence, Meet; Share and Use your own AI as secondary actions), Fit with six questions and reviewed dispositions, Investor Lab v4 in the workspace, a diligence area with approved materials | A complete investor flow on the preview, owner UAT |
| 2 Prospects | Qualification and activation from the existing public entry, organization workspaces and participants, member and corporate variants, MLO Lab v3, the transition planner | A qualified prospect reaches a reviewed business case |
| 3 Intelligence | AI model tools, shared and reviewed scenario versions, the internal dashboard, agreement-to-project conversion | An auditable end-to-end workflow |

## How the work splits

Following the worktree convention, once the foundation interfaces are in the spec:

| Track | Session | Branch |
|---|---|---|
| Foundations C1, C2, C3, C5, C6; investor Phase 1 | This session (investor campaign manager) | `feat/engagement-method` |
| Scenario engines and labs (C4 engines, Investor Lab v4, MLO Lab v3) | website-update-r3, which built PR 277 | its own branch, built on the C4 interface |
| Approved figures, deck, content | The investor deck session | private storage, no git |

PR 277 does not merge as it stands: its labs sit on unlisted public routes, and their figures would be public. Its components move onto the C4 interface and into the workspace.

## Out of scope

- Dataverse, the Spaarke core application, or any shared store with it (decision 5).
- Legal eligibility to invest (a separate, counsel-approved workflow), transaction documents, valuation or cap tables.
- Quotes, approved forecasts, staffing or schedule commitments.
- Automated adverse decisions: dispositions are recorded by a person.

## Questions for the spec

- **Engagement unit for investors from a fund:** one engagement per person, or one per fund with several participants?
- **Dispositions:** who besides Ralph may review and decide, and what each state changes on the page.
- **Prospect entry:** which public entry points feed qualification (the Design Partner lead form, `/meet`, the contact form), and the qualification fields (kept private).
- **Diligence:** which materials, and whether diligence access is a separate grant after a reviewed fit.
- **Scenario sharing:** in Phase 1, are investor scenarios ever saved on the server, or download only?
- **Sharing alert:** the threshold for "too many devices or places" and what Ralph sees.
- **Naming of routes:** `/investor` stays; member and corporate routes (for example `/member`, `/legal`) and whether they share one `/engage` shell.
