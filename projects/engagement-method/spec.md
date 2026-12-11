# Spaarke Engagement Method: AI Implementation Specification

> **Status**: Approved by Ralph, 2026-12-08
> **Created**: 2026-12-08
> **Source**: `design.md` (this folder); private source documents in `C:\code_files\spaarke-research\2026-12-engagement-method\source\`

## Executive Summary

Grow the private investor page into one engagement platform for three relationship types: investors, prospective member law firms and corporate legal departments. They share records, access, a private workspace shell, deterministic scenario models, an assistant and approved content, with distinct content and permissions per type. Phase 0 builds the shared foundations under today's investor page; Phase 1 delivers the investor workspace before any invitation goes out; Phases 2 and 3 add prospects and the intelligence layer.

**Repository hygiene.** The repository has been private since 2026-12-08, but everything pushed before then was public. Round terms, investor and firm names, keys, codes, lab figures, qualification rules and engagement content still live in private storage or in `spaarke-research`, never in git.

## Scope

### In Scope

- Phase 0, foundations:
  - engagement records by organization;
  - one access check;
  - easier-to-keep-personal access (transfer code, connector key, sharing alert);
  - the workspace shell;
  - the scenario engine and store;
  - content approval;
  - a shared acceptance suite.
- Phase 1, investor:
  - navigation and overview;
  - participants shown as initials;
  - Thesis;
  - Fit with six questions and a score;
  - Spaarke-activated diligence;
  - reviewed dispositions;
  - Investor Scenario Lab v4;
  - the assistant aware of the current view.
- Phase 2, prospects:
  - qualification and activation;
  - member (`/member`) and corporate (`/legal`) workspaces;
  - MLO Scenario Lab v3;
  - the transition planner;
  - business case versions;
  - the MLO lab for investors, by separate permission.
- Phase 3, intelligence:
  - assistant model tools;
  - reviewed scenario versions;
  - the internal dashboard;
  - agreement-to-project conversion.

Phases 2 and 3 are specified here at the level needed for the foundations to serve them. Their detail is settled in a spec revision before their tasks start.

### Out of Scope

- Dataverse, the Spaarke core application, or any store shared with it.
- Legal eligibility to invest, transaction documents, valuation, cap tables.
- Quotes, approved forecasts, staffing or schedule commitments.
- Automated decisions: the fit score informs; people decide.
- Profile pages (initials only for now; see FR-03).
- Changes to the public site's Sign in menu (owner decision, 2026-12-06).

### Affected Areas

- `src/lib/market/`: campaigns become typed engagement programs, with new engagement and participant records (an extension, not a copy).
- `src/lib/engagement/` (new): the access check, transfer codes, connector keys, the sharing alert, content approval, the fit score.
- `src/lib/scenario/` (new): the investor and member engines and the scenario store.
- `src/app/investor/`, `src/app/member/`, `src/app/legal/`, `src/app/i/`, `src/app/mcp/i/`, `src/app/api/investor/**`, and new `src/app/api/engagement/**`.
- `src/components/engagement/` (new): the shell, navigation, stage card, avatars, the assistant companion.
- `src/components/investor/`: Fit, Diligence and the Lab mount.
- `src/app/admin/`: dispositions, diligence activation, key reset, scoring rules, assistant and content status.
- `scripts/check-investor.mts`, which becomes `scripts/check-engagement.mts`.
- PR 277 (website-update-r3): its labs are replaced by the v07 package (Investor Lab v4, MLO Lab v3), ported onto `src/lib/scenario/` and into the workspace.

## Requirements

### Functional Requirements: Phase 0, foundations

1. **FR-01 Engagement programs.** A campaign has a program type: `investor` (today's `raise`), `member` or `corporate`. Existing raise campaigns keep working unchanged.
   - Acceptance: the UAT raise campaign loads as an investor program; `investor:check` passes untouched.
2. **FR-02 One engagement per organization.** Within a program, an engagement is one organization, identified by its organization record or by email domain. The people with access are its participants.
   - An address at a personal email service is an engagement of one.
   - Today's raise members are grouped into engagements by organization; the existing rules for colleagues still apply (same-organization join with a cap, approval otherwise).
   - Acceptance: two people at one fund share one engagement; a Gmail investor has their own; a person at another domain is never added without approval.
3. **FR-03 Participants shown as initials.** The workspace shows, at the top left, a small row of circular avatars with the initials of each participant who has access. Hover or focus shows the full name.
   - There is no profile page yet.
   - Initials come from the contact's name, falling back to the email's first letter.
   - Acceptance: with three participants, three circles; screen readers hear "People with access: …"; more than five shows four and "+N".
4. **FR-04 One access check.** `authorize(principal, action, resource)` decides every page section, file link, API route, assistant tool and connector call.
   - Resources are classed: public, introductory, diligence, organization-specific and private draft.
   - A stage never grants access by itself.
   - Refusals and grants of diligence access are audited.
   - Acceptance: an investor of engagement A gets 404 for B's files, scenarios and API routes, by direct URL as well as through the UI.
5. **FR-05 Entry stays easy.** No added steps:
   - the personal link `/i/<key>`;
   - the 90-day session;
   - "Email me a link";
   - the email-and-code form.
6. **FR-06 QR transfer code.** "Open this page on your phone" encodes a transfer code that works once and expires after 10 minutes, not the personal key. Scanning works as today.
   - Acceptance: a second scan of the same code shows the sign-in page; an expired code likewise; the personal key never appears in the QR.
7. **FR-07 Connector key.** The personal AI connector uses its own key per participant, separate from the personal link. The investor can turn it off and get a new one from the connector card.
   - Acceptance: turning it off stops the connector at once; the personal link keeps working.
8. **FR-08 Sharing alert and key reset.** When one personal key is used on more than three devices, or from two countries, within seven days, Ralph gets an alert naming the person.
   - Ralph can issue a new key in one click from the admin area. The old link and its sessions stop; the person gets their new link by email.
   - Acceptance: in the checks, the fourth device triggers one alert; a reset key's old sessions fail.
9. **FR-09 Rotate the UAT test key.** The test investor's key, which appeared in screenshots, is replaced.
10. **FR-10 Content approval.** Each piece of material has a status (draft, approved) and an audience (program type, resource class). Only approved material reaches pages, the assistant and the connector.
    - Acceptance: a draft overview never appears on the page or in an assistant answer.
11. **FR-11 Scenario engines.** The investor (`investor-v4`) and member (`mlo-v3`) calculations live as pure modules in `src/lib/scenario/`, ported from the v07 reference package (`Spaarke_Scenario_Labs_v07.zip`). They are used by the browser for exploration and by the server for anything saved.
    - Default assumption sets load from private storage, each with an engine version, a version, a status and, for the investor set, the activation case (immediate, as in v06, or phased).
    - Until a set is approved as reconciled with the financial model, the lab shows "Illustrative figures, not yet reconciled".
    - The tests in git use synthetic fixtures. The package's acceptance figures stay private: an optional parity test runs them only where the private package is present.
    - Acceptance: the package's tests pass against the ported engines; no default or acceptance figure is in git; the flag shows while the set is unreconciled.
12. **FR-12 Scenario store.** Each participant's working scenario is saved automatically to the server, private to them, so it is there when they come back on any device.
    - "Share with my colleagues" makes a snapshot visible to the other participants of the same engagement, and only by that explicit action.
    - Snapshots are immutable, with:
      - engine version and inputs;
      - outputs recomputed on the server;
      - author, engagement and visibility;
      - time.
    - A snapshot from an older engine version (for example `investor-v3`) opens by merging its inputs with the current approved set, validating, and saving as a new version under the new engine. Stored snapshots, and approved ones above all, are never changed.
    - Acceptance: a scenario saved on a computer opens on a phone; a colleague sees it only after sharing; outputs in the store match a server recompute; an older-version snapshot opens through the migration and the original is unchanged.
13. **FR-13 Workspace shell.** `/investor` (and later `/member`, `/legal`) use a private layout:
    - without the public header, audience toggle or announcement banner;
    - the Spaarke mark, the engagement type, the participant avatars, account and privacy controls;
    - navigation per program type and a stage card;
    - a small footer (privacy, terms);
    - the assistant as a companion: foldable and resizable on a computer, a full-screen sheet on a phone.
    - Acceptance: no public navigation on private routes; works at 375 px and with a keyboard.
14. **FR-14 Shared acceptance suite.** `engagement:check` grows from `investor:check` and adds:
    - isolation (cross-engagement access to records, files, scenarios and tools);
    - revocation;
    - transfer-code replay;
    - connector key off;
    - the sharing alert;
    - assistant tool authorization.

### Functional Requirements: Phase 1, investor

20. **FR-20 Investor navigation.** Overview, Thesis, Scenario Lab, Fit, Diligence, Meet. Share and "Use your own AI" are secondary actions. Overview scrolls; the other views are routes or workspace tabs, and the assistant keeps its context across them.
21. **FR-21 Overview.** A compact greeting, the stage card with the next step, and primary actions (explore the thesis, open the Scenario Lab).
    - Only approved raise information is shown. A placeholder term is never shown as established.
    - Fit is never forced before the introductory material.
22. **FR-22 Thesis.** The deck viewer (as shipped in investor raise task 055), the overview text and the founder section.
23. **FR-23 Fit questionnaire.** Six questions plus optional comments:
    1. thesis alignment;
    2. stage;
    3. typical initial investment range: under $50K, $50K to $100K, $100K to $250K, over $250K, prefer not to say;
    4. comfort with technology-led managed operations;
    5. timing;
    6. relationship objectives.
    - Each participant answers for themselves. Partial answers save privately and the person can return.
    - The range is informational and is not an offer of securities; the card says so.
    - Acceptance: answers persist across devices; the range question shows the informational note.
24. **FR-24 Fit score.** When the questionnaire is complete, the card shows the result:
    - a score (0 to 100);
    - a fit name (Aligned, Potentially aligned, Timing mismatch, Not aligned);
    - a short description and the suggested next step.
    - A small "Edit answers" button reopens the questions. The score is never definitive and never blocks anything: it is a more formal measure of whether to move forward.
    - The scoring rules (weights per answer, band thresholds, texts) are kept in private storage and edited in the admin area. The score is computed on the server.
    - Ralph sees each participant's score and answers in the pipeline.
    - Acceptance: same answers, same score; editing answers recomputes; no access changes with the score.
25. **FR-25 Diligence, activated by Spaarke.** Diligence is a formal phase that Spaarke opens for an engagement in the admin area. The record keeps who opened it, when and why.
    - Before that, the Diligence view explains what it contains and that it opens after a conversation.
    - After it opens, it lists the approved diligence materials (signed links, as for the deck).
    - Acceptance: diligence files return 404 before activation, also by direct URL; activation is audited; closing it removes access again.
26. **FR-26 Reviewed disposition.** Ralph can record a disposition for an engagement, with a rationale and next action: aligned, potentially aligned, deferred or not aligned.
    - Deferred and not aligned switch the page to an informational view without funding prompts. They never silently remove access.
    - The fit score suggests; the disposition is Ralph's.
27. **FR-27 Investor Scenario Lab v4.** Twelve views, in the workspace, on the FR-11 engine and FR-12 store:
    - the eight from v2 (member economics, workflow productivity, individual MSO, member portfolio, lean operator, central budget, five-year network, 24-month funding);
    - four new in v4: acquisition economics, capacity-based scale, funding sensitivities, and the equity dilution illustration;
    - built with Spaarke components and tokens, with charts with data tables;
    - CSV and JSON downloads;
    - the unreconciled flag (FR-11);
    - no member-specific information.
    - **The dilution view is internal.** It is a separate resource under FR-04, shown only to Spaarke staff (for example in the admin area's preview of an engagement). Investors never see it, and the server does not render or return it to them.
    - **Activation case disclosed.** When the approved set uses phased activation rather than the immediate activation of v06, the lab and the diligence area say so.
    - Every investor sees the same views; there are no per-person or per-engagement view settings (owner decision, 2026-12-08).
    - Acceptance: matches the package's results for the same inputs; the dilution view and its data return 404 to investors, also by direct URL; keyboard and 375 px.
28. **FR-28 Assistant knows the view.** The assistant receives the current view and slide or lab view, suggests questions for that view, and its citations link to the slide, section or lab view they come from.
29. **FR-29 Invitations held.** No investor invitation is sent until Phase 1 is on the preview and Ralph has done UAT. This is a launch gate, not a code requirement.

### Functional Requirements: Phase 2, prospects (outline)

30. **FR-30 Qualification and activation.**
    - Leads from the existing public entries (the Design Partner lead form, `/meet`, the contact form) create a qualification record.
    - A person reviews it: qualified, clarify, deferred or declined, with a rationale.
    - Activation creates the organization engagement, names an owner and invites participants with roles.
    - The qualification fields stay in private storage.
31. **FR-31 Member and corporate workspaces.**
    - `/member`: Overview, MLO proposition, Assessment, Scenario Lab, Service design, Transition, Business case, Meet.
    - `/legal`: the same skeleton with corporate content and no Firm-MSO.
    - Stages run Explore, Assess, Design, Agree, Transition.
32. **FR-32 MLO Scenario Lab v3.**
    - The member engine (law or corporate), with the five service categories, per-service transition and retirement schedules, and the self-directed alternative.
    - New in v3: selected full-scope and activated annualized fees at exit, a year-one transition and overlap figure, and the monthly CSV.
    - The selected full scope is hypothetical, not signed. Member-paid transition and overlap costs are not shown as Spaarke revenue.
    - Member data is confidential to its engagement. Separate route bundles: no investor module, investor-only inputs or internal unit economics on member routes or APIs.
    - v2 assumptions remain compatible.
    - **Law firm or corporate is set by the engagement.** A member engagement sees the law firm version and a corporate engagement the corporate version, fixed when Spaarke sets up the engagement. Participants cannot switch it, and everyone in a program sees the same views.
33. **FR-33 Transition planner.** Service-by-service start, ramp, retirement lag and implementation and overlap costs, using the playbooks; an approved plan becomes an implementation project.
34. **FR-34 Business case versions.** Shared draft, then Spaarke reviewed, then proposed business case, then agreed baseline, which is immutable. Only designated people change review or approval status.

35. **FR-35 MLO lab for investors, by separate permission.** Spaarke can give an investor engagement access to the MLO lab: the law firm version, the corporate version, or both. It is a separate permission with its own link from the investor workspace.
    - It shows the approved illustrative assumption sets only, never another engagement's data or scenarios, and it is served from the member lab's own route bundle.
    - The permission is recorded and can be withdrawn; withdrawing it stops the link at once.
    - Acceptance: without the permission the link and its data return 404; with it, the investor sees the granted version only.

### Functional Requirements: Phase 3, intelligence (outline)

40. **FR-40 Assistant scenario answers, within a catalog.** Detail in `notes/what-if-catalog.md` (revised 2026-12-09).
    - The assistant answers the what-if questions in the catalog, and only those: about 25 named levers (network size and pace, pricing, delivery economics, central costs and funding, portfolio, workflow, acquisition) plus the approach presets, current figures, the funding sensitivities and plain explanations. For example "What if we had 100 member firms?" or "What if the average service fee were $1.2M?".
    - A lever maps one plain input to named assumptions by a tested rule (for example network size by Year N scales the launch schedule). One lever library serves the assistant, the connector and the Walkthrough (FR-44).
    - The server applies at most two levers to a copy of the investor's scenario and runs the engine. The answer card, drawn from the engine's result, shows what changed and the headline figures before and after; the model writes only a short explanation, the illustrative line and the links. The model does no arithmetic.
    - It never moves the lab's controls, saves, or navigates. "Open this in the Scenario Lab" opens the lab with the change as unsaved changes.
    - Ambiguous questions get one clarifying question with a default. Out-of-range values say the range. Everything outside the catalog gets an approved redirect to the Scenario Lab (and the view that holds the assumption), the Walkthrough, the materials or Meet. Valuation, returns, ownership and terms always go to Meet.
    - Every call goes through FR-04, is limited per investor, and logs counts and lever ids only.
    - A question bank of about 80 questions (in-catalog, ambiguous, out of range, out of scope, adversarial) must pass in full before release; new questions are added from testing and feedback, and new levers only with their tests (Ralph, 2026-12-09: "we need guardrails and answers that direct the user back to the scenario tool and materials").
    - Outside AI (ChatGPT, Claude) gets the same `what_if` tool only through the Spaarke connector (MCP), under the same levers, checks and limits. Nothing is built into those products otherwise (Ralph, 2026-12-09).
41. **FR-41 Named and Spaarke-published scenarios** (detailed 2026-12-09).
    - An investor keeps up to five named scenarios (for example "Our base", "Fast growth") besides the autosaved working copy, and can open, rename, duplicate, delete and share each with colleagues of the same engagement (FR-12).
    - Spaarke publishes a few named cases (the approved Base, Conservative and Accelerated, and others Ralph adds), shown to every investor in the program, read-only, labeled "Published by Spaarke". An investor can open one in the lab and save a copy as their own.
    - Compare is dropped (Ralph, 2026-12-09): the lab's Presets menu lists Spaarke's cases (Standard, Conservative, Accelerated) and the investor's own, each opened in the lab; Save takes a name only.
    - Spaarke does not review individual investors' scenarios in this release. A published case is illustrative, not a forecast or commitment, and says so.
    - Acceptance: five named scenarios save and reopen across devices; published cases show for every investor and cannot be changed by them; isolation tests cover both.
42. **FR-42 Internal dashboard** (detailed 2026-12-09). Staff only, in admin.
    - **Pipeline:** every engagement by stage (invited, active, fit, diligence, meeting) and type (investor, member, corporate), with counts.
    - **Recent activity:** visits, views opened, lab use, and Ask Spaarke questions as counts and topics (catalog lever or redirect kind), never transcripts or scenario figures.
    - **To-dos:** follow-ups due, material awaiting approval, open investor questions, upcoming meetings.
    - **Fit and interest:** fit scores and signals of interest (return visits, diligence opened, scenarios shared), to choose follow-ups.
    - **Summary:** a short "what changed since you last looked" at the top, written by the assistant from these records only. No email digest in this release.
43. **FR-43 Agreement to project.** An approved transition plan becomes an implementation project record.
44. **FR-44 Scenario Walkthrough.** Detail in `notes/walkthrough-design.md` (revised 2026-12-09).
    - It starts with one question: Conservative, Base or Accelerated. Base is the approved baseline; the other two are presets in the approved assumption set, the investor deck's appendix cases (launch pace, starting margin, cost reduction, launch expense, collection lag, reserve and, for Accelerated, the central budget), loaded with the set (Ralph, 2026-12-09). Every later default comes from that choice.
    - It then asks only the assumptions with a core effect on the model: five about one member firm (the firm's revenue and partners, transferable spend, initial discount, annual fee reduction, starting margin), then four about the business (member firms by Year 5, activation ramp, central budget against plan, launch cost). About 40 assumptions are not asked and stay at the approach's values; they remain in the lab.
    - Each question explains the assumption and why it matters, shows its default and range, and shows the effect on one headline figure. The investor can keep the default, go back, or skip to the result.
    - Its explanations are approved text (FR-10). It has no AI of its own and uses the FR-40 lever library, so it does no arithmetic of its own.
    - It works on a draft; finishing, or leaving and choosing to keep, writes the investor's working copy (FR-12) after a confirmation if that replaces earlier changes.
    - Acceptance: an investor builds a complete scenario in ten questions without opening the lab's views, at 375 px and by keyboard.

### Functional Requirements: Phase 4, Business Planning Lab (BP-01)

Added 2026-12-10 at Ralph's request. Detail in `projects/business-planning-lab/spec.md` (FR-50 to FR-61, NFR-40 to NFR-44), on branch `feat/business-planning-lab`. An internal management mode of the Scenario Lab at `/admin/plan`: the five-year consolidated plan, the 24-month operating budget, cohort projections, central workforce and expense planning, integrated projected statements, financing requirements, reports and Excel exports, on the same engine as the investor lab. Individual Firm-MSO financials, legal-entity consolidation, accounting integrations and budget-versus-actual stay out of this phase. It depends on Phase 1 only, not on Phase 2.

### Non-Functional Requirements

- **NFR-01 Server-side authorization** for every resource. The UI is never the boundary.
- **NFR-02 Privacy.**
  - Private drafts stay private.
  - No raw assumptions, answers or keys in logs or telemetry.
  - No scenario details to an external AI without explicit, scope-specific consent.
  - Analytics are disclosed in the privacy policy, which is updated with this project.
- **NFR-03 Ease of entry.** No change adds a step to getting in (owner decision 1).
- **NFR-04 Accessibility.** WCAG 2.1 AA on the workspace, the labs and the admin views; charts carry data tables.
- **NFR-05 Mobile.** 375 px without overflow; the assistant as a sheet.
- **NFR-06 Determinism.** Model outputs come from the engines, never from the model. The server recompute is authoritative.
- **NFR-07 Voice.** No em dashes; US spelling; "members", never "partners", for network firms; no "moat".
- **NFR-08 Reuse.**
  - No second store, session system, chat stack or chart library.
  - The website's Table and Blob storage, the existing session, the existing Foundry chat, the site components and tokens.
- **NFR-09 Build budget.** The repository is private on GitHub Free (2,000 Actions minutes a month). Preview deploys are batched rather than pushed per small change.

## Technical Constraints

### Tech Stack

- Next.js 16 App Router, TypeScript, Tailwind v4, the site's primitives and tokens.
- Azure Static Web Apps (hybrid), Azure Table and Blob Storage (`Ma*` tables with `MA_TABLE_SUFFIX`, the `private-investor` container), SendGrid, Microsoft Graph booking, Claude in Microsoft Foundry.

### Key Decisions

- Generalize campaigns and members rather than add an engagement system beside them.
- Engines are pure TypeScript shared by browser and server. Figures are data in private storage.
- The labs are built from the reference package, not embedded as-is.
- Website storage only, never Dataverse (owner decision 5).

## Success Criteria

1. [ ] The investor page runs on the Phase 0 foundations with no visible regression. Verify by: `engagement:check` and the preview.
2. [ ] Isolation holds. Verify by: cross-engagement tests by direct URL and API.
3. [ ] A complete investor flow (enter, explore, Lab, Fit with score, meet, diligence opened by Spaarke). Verify by: owner UAT on the preview.
4. [ ] No unapproved figures, terms or traction are shown as established. Verify by: content status checks and owner review.
5. [ ] Accessibility and mobile. Verify by: axe and 375 px checks.
6. [ ] Phase 2 and 3 gates as in `design.md`. Verify by: their spec revision.

## Dependencies

### Prerequisites

- Investor raise merged to main (done, 2026-12-08).
- The reference package (in `spaarke-research`).
- website-update-r3's agreement to port the labs onto `src/lib/scenario/`.

### External Dependencies

- No new Azure resources. New tables are added with the `Ma` prefix and the suffix convention.
- The financial model reconciliation (deck session and Ralph) before the lab figures are approved.

## Owner Clarifications

| Topic | Question | Answer | Impact |
|---|---|---|---|
| Access | How strict should access be? | Ease of entry beats high security; keep the personal key and prevent sharing; other hardening only if it does not make getting in harder (2026-12-08) | FR-05 to FR-08, NFR-03 |
| Investment range | Ask for a range in Fit? | Yes, informational, not an offer; bands start at under $50K (2026-12-08) | FR-23 |
| Lab figures | Use the package defaults? | Flag them for reconciliation with the approved model (2026-12-08) | FR-11, launch gate |
| Labs in git | Public code and figures? | Code may be in git; figures in private storage; labs only in the workspace (2026-12-08) | FR-11, FR-27 |
| Records | Dataverse or Spaarke core? | Neither; the website's own storage (2026-12-08) | NFR-08 |
| Repository | Public or private? | Made private by Ralph (2026-12-08) | NFR-09, hygiene note |
| Invitations | Send now or after Phase 1? | Hold until Phase 1 (2026-12-08) | FR-29 |
| Engagement unit | Per person or per fund? | One engagement per fund, organization or domain, with participants shown as initials at the top left; no profile page yet (2026-12-08) | FR-02, FR-03 |
| Fit | How does fit end? | A score at the end with fit name, description and next step, and a small edit button; never definitive or blocking (2026-12-08) | FR-24 |
| Diligence | How does it open? | A formal phase that Spaarke activates (2026-12-08) | FR-25 |
| Sharing alert | Wanted? | Yes (2026-12-08) | FR-08 |
| Scenario Labs version | Which package? | v07 (Investor Lab v4, MLO Lab v3) replaces the earlier package (2026-12-08) | FR-11, FR-27, FR-32 |
| Lab views | Turn views on or off per person? | No: same views for everyone in a program; dilution is Spaarke-only; law firm or corporate is set by the engagement; investors may get the MLO lab by a separate permission and link (2026-12-08) | FR-27, FR-32, FR-35 |
| Navigation and addresses | As proposed? | Yes: Thesis is deck, overview and founder; `/investor`, `/member`, `/legal`; small footer instead of the site header (2026-12-08) | FR-13, FR-20, FR-22, FR-31 |
| Assistant scope | How smart should Ask Spaarke be? | Defined what-if scenarios and anticipated questions only, never an AI front end to the whole model; guardrails and answers that point back to the lab and materials; the catalog grows from testing and feedback (2026-12-09) | FR-40 |
| Member firms | Is one member firm one Firm-MSO? | Yes (2026-12-09) | FR-40 |
| Network size | How large can a scenario grow? | Up to 500 member firms by Year 5; the lab's yearly launch ranges widen to 25, 50, 100, 150 and 250 (the engine runs 500 firms in about 3 ms) (2026-12-09) | FR-11, FR-40 |
| Firm mix | Should the small, mid-sized and larger mix drive the network? | No: no change to the underlying model; the mix stays in the Member portfolio view and leaves the Walkthrough (2026-12-09) | FR-44 |
| Approaches | What differs between Conservative, Base and Accelerated? | The deck's appendix presets, loaded with the assumption set; "Aggressive" renamed Accelerated to match the deck (Ralph, 2026-12-09) | FR-44 |
| Reviewed scenarios | What is a Spaarke-reviewed scenario? | Published cases: a few named scenarios Spaarke publishes for every investor; no review of individual scenarios (2026-12-09) | FR-41 |
| Saved scenarios | How many per investor? | A few named ones (up to five) plus the working copy (2026-12-09) | FR-41 |
| Dashboard | What comes first? | Pipeline by stage, recent activity, to-dos, and fit and interest (2026-12-09) | FR-42 |
| Dashboard summary | How should the AI summary arrive? | On the dashboard only (2026-12-09) | FR-42 |
| Walkthrough questions | What should it ask? | Explain each parameter and ask only those with a core effect, always with defaults; start with conservative, middle or accelerated; never ask for every assumption (2026-12-09) | FR-44 |

## Assumptions

- **Scenario saving (FR-12):** Ralph's answer was about the deck and access. This spec takes "saving" to mean the Scenario Lab: a person's own scenario autosaves privately to the server from Phase 1, and sharing with colleagues of the same engagement is one explicit button. Spaarke review of scenarios waits for Phase 3. To confirm at spec review.
- **Fit score rules:** default weights and bands are drafted by Claude, stored privately, reviewed by Ralph at UAT, and editable in the admin area.
- **Transfer code lifetime:** 10 minutes, one use.
- **Sharing alert threshold:** more than three devices, or two countries, within seven days.
- **Avatars:** more than five participants show four circles and "+N".
- **Deck figures:** the deck uses only figures from an approved assumption set (the v07 package's rule), so the financial reconciliation covers the deck and the labs together.
- **Participants answer Fit individually;** the engagement shows each person's result, not a combined score.

## Unresolved Questions

- [ ] Who owns reconciling the lab figures with the financial model, and by when. Blocks: removing the unreconciled flag (not Phase 1 delivery).
- [ ] The qualification fields and rules for prospects. Blocks: Phase 2 tasks.
- [ ] Which diligence materials, and their approval. Blocks: Phase 1 UAT content, not code.
- [ ] Which activation case (immediate, as in v06, or phased) the approved investor set uses. Blocks: the diligence disclosure text and the deck's figures, not code.
- [x] The Conservative and Accelerated presets: the deck's appendix cases, loaded with the assumption set (2026-12-09).

---

*AI-optimized specification. Original design: `design.md`.*
