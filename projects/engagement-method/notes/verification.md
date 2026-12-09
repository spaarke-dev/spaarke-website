# Engagement Method: Phase 0 and Phase 1 verification

Task 017, 2026-12-09. For each requirement: what the automated checks prove,
and what is left for Ralph's UAT on the preview. The checks are
`npm run engagement:check` (91 checks against Azurite, then the scenario
tests) and, for parity, `test:scenario` with `SCENARIO_PARITY_PACKAGE`
pointing at the private v07 package
(`spaarke-research/2026-12-engagement-method/source/v07-extracted`).

Status on 2026-12-09: 91 checks pass; 32 scenario tests pass with parity
(29 without the package, 3 skipped). Local browser runs as the synthetic
investor on a production build (`next start`, Azurite) covered the views
named below.

Preview (PR 296), 2026-12-09, on the raise campaign `inv-1` with Ralph as
its only member and no material written yet:
- signed in as an investor; Overview, Scenario Lab, Diligence (not open)
  and Meet (booking times) render; Thesis, Fit and the assistant are absent
  as designed while the material is blank;
- the lab shows eleven views and the unreconciled banner; a changed
  assumption survives a reload (server autosave) and Reset all restores the
  published value; both dilution scenario addresses return 404;
- the staff preview shows all twelve views, the dilution view last;
- 375 px: no page overflow on the lab (the data tables scroll in place);
- no new console errors. Six 500s and a `//admin` replaceState error were
  logged by page loads before the check and could not be traced.

## Phase 0: shared platform

| Requirement | The checks prove | UAT checks |
|---|---|---|
| FR-01 Programs | The raise campaign loads as an investor program; the earlier investor checks pass unchanged inside the suite. | The new raise campaign opens as an investor workspace. |
| FR-02 One engagement per organization | Two people at one domain share an engagement; a personal-domain address gets its own; another domain is never joined without approval; the backfill groups existing members. | Add a colleague at the same firm: they appear in the same workspace. |
| FR-03 Initials | Avatars from names, email fallback, "People with access:" label, four circles and "+N" past five. | Hover and focus show full names. |
| FR-04 One access check | Every resource class refuses another engagement with a 404 through the real request path; the authorize search finds no unguarded reader of material, files, figures or scenarios; diligence grants and refusals are audited. | None beyond the flow. |
| FR-05 Entry stays easy | Personal link, 90-day session, Email me a link and the code form all still sign in; no new step. | Sign in by link, by email link and by code. |
| FR-06 QR transfer code | One use, ten minutes, a second scan and an expired code show sign-in, the key never in the QR. | Scan the QR on a phone, then scan it again. |
| FR-07 Connector key | Separate key; turning it off stops the connector at once while the link keeps working; a new key replaces the old. | Turn the connector off and on from the card. |
| FR-08 Sharing alert and key reset | The fourth device in a week raises one alert; a reset ends the old link and its sessions and emails the new link. | One New key on the UAT member (FR-09). |
| FR-09 UAT key rotated | The New key action and its email. | Ralph clicks New key on the UAT member after deploy. |
| FR-10 Content approval | A draft never reaches a page, the assistant or the connector; Approve publishes; Undo restores a draft. | Edit, approve and undo one text. |
| FR-11 Scenario engines | Engine tests on synthetic fixtures; parity with the v07 package on its own tests and random scenarios; no default figure in git; the unreconciled banner shows. | The banner shows until the reconciled set is uploaded. |
| FR-12 Scenario store | Saved on one device, read on another; private to its owner; shared only by the explicit action; snapshots immutable with server-computed outputs; an older engine's snapshot opens through migration. Locally: autosave survives a reload; sharing works by keyboard. | Change an assumption on a computer and open the lab on a phone. |
| FR-13 Workspace shell | No public header on private routes; navigation, stage card, avatars, footer; assistant in the layout keeps its conversation across views (checked locally). | Desktop and phone pass. |
| FR-14 Acceptance suite | `engagement:check` itself: isolation, revocation, transfer-code replay, connector off, sharing alert, chat route authorization. | None. |

## Phase 1: investor workspace

| Requirement | The checks prove | UAT checks |
|---|---|---|
| FR-20 Navigation | Overview, Thesis, Scenario Lab (once a set is published), Fit, Diligence, Meet; Share and own AI secondary; old single-page links redirect. | Every view opens from the nav. |
| FR-21 Overview | Approved material only; placeholder terms never shown as established; Fit never forced; primary actions include the lab. | The overview reads right with the real material. |
| FR-22 Thesis | Deck viewer, overview, founder; approved material only. | The deck pages through on desktop and phone. |
| FR-23 Fit questionnaire | Six questions, saved per answer, resumed at the first unanswered, the range note shown, answers private to the person. | Answer, stop, resume on another device. |
| FR-24 Fit score | Same answers, same score; editing recomputes; the score is read by nothing that decides access; rules parsed strictly and audited. | Ralph reviews the drafted rules and texts. |
| FR-25 Diligence | Files 404 before activation, also by direct URL; activation and closing audited; closing removes access. | Open and close diligence for the UAT engagement. |
| FR-26 Disposition | Deferred and not aligned switch to the informational view, never removing access; aligned returns the full view. | Record one disposition and look at the page. |
| FR-27 Scenario Lab | Parity with the package; the dilution engine 404 on every scenario route and by direct URL; no dilution code in the lab's browser bundle (checked locally: 0 of 32 scripts); the same views for everyone; disclosure of a phased case in the lab and diligence; keyboard and 375 px checked locally. | Ralph opens the staff preview with the dilution view. |
| FR-28 Assistant knows the view | Context kept only for views the participant may see; slide and lab citations; per-view questions; the view never changes the cached prompt; only the lab view's name is sent (checked locally). | Ask a question on a slide and on a lab view; follow the source link. |
| FR-29 Invitations held | Not code. | Launch gate. |

## Non-functional

| Requirement | The checks prove | Still open |
|---|---|---|
| NFR-01 Server-side authorization | The authorize search and isolation checks. | None. |
| NFR-02 Privacy | No keys, answers or assumptions in logs (route code reviewed by the checks); scenarios never reach the model; privacy policy updated 2026-12-09 for device records, fit answers and score, scenarios, diligence records and the assistant's view context. | Ralph reads the privacy text. |
| NFR-03 Ease of entry | FR-05 checks. | None. |
| NFR-04 Accessibility | Labels, roles and keyboard paths asserted in the checks and walked locally (lab, sharing dialog, assistant). | An axe scan was not run: axe is not installed, and adding it would change the node_modules this worktree shares. Run it on the preview at UAT, or add `@axe-core/playwright` in its own change. |
| NFR-05 Mobile | 375 px with no horizontal overflow on the lab (local). | The full flow at 375 px on the preview. |
| NFR-06 Determinism | Outputs from the engines; shared snapshots computed on the server; the assistant does no arithmetic and gets no figures. | None. |
| NFR-07 Voice | New page text written without em dashes, in US spelling, "members" for network firms. | None. |
| NFR-08 Reuse | Same storage, session, chat stack and components; no new store or library. | None. |
| NFR-09 Build budget | Preview deploys batched on PR 296. | None. |
