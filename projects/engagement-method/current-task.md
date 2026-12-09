# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Task** | none active |
| **Step** | 031, 032, 033 and 035 built |
| **Status** | Ralph's investor-site feedback (2026-12-09) built and verified locally; 94 checks and 43 scenario tests pass |
| **Next action** | Ralph: enter and approve the new material (Thesis TL;DR, Career highlights, The Investment Opportunity) and upload the photo; decide the open feedback points below; review the Walkthrough text (035), the assistant's redirect wording (031), the dashboard (033) and the scenarios shelf (032). Next build task: 034 agreement to project. |

## Done 2026-12-09

- Ralph's investor-site feedback: navigation Our Pitch, Investment Fit, Let's Meet; the progress card "Your engagement with Spaarke" (phases Explore, Establish fit, Discuss, Next steps); four Overview cards; Our Pitch rebuilt (Thesis TL;DR, Our Pitch Deck, A Word from Ralph with photo and highlights, The Investment Opportunity with a use-of-funds donut), from new material `thesis_brief`, `founder_highlights`, `opportunity` and the private file kind `photo` (`investor-upload.mjs <campaign> photo <file.jpg>`); the chat privacy line; lab models renamed and grouped (ids unchanged; Central budget kept as "Central budget detail" under Enterprise scale); Investment Fit's interests question replaces thesis (the fit answer is derived: any aspect yes, still exploring possibly, not a focus no), the outcome in words from `fit-outcome.ts`, the score kept on the server and in admin only; stored rules without interests load with its default weights.
- Open from the feedback: "Enterprise value and investor returns" and expanded operating sensitivities need Ralph's approved valuation, returns and sensitivity assumptions (Risk and sensitivities is the funding sensitivities, renamed); "Stay connected" goes to Let's Meet (confirmed by Ralph); Central budget kept as a detail view rather than merged.

- 032 named and published scenarios: five named per investor in the scenario store (`named:` rows), `/api/engagement/scenarios/named`, `ScenarioShelf.tsx` under the lab (save, open, save changes, rename, duplicate, share with the name, delete; Published by Spaarke; compare on headline figures). See the task's Outcome.
- 033 staff dashboard at `/admin/engagements` (pipeline, activity counts and topics, to-dos, fit and interest, AI summary from counts only); chat exchanges now carry topic ids; the lab's model menu restyled as a listbox. See the task's Outcome.
- 031 assistant what-ifs: `what-if.ts` (21 levers, cards from the engine), `scenario-tools.ts` (four tools, limits, rules), `what-if-server.ts`, held changes in the store and Keep / Discard in the lab, the connector's tools, `notes/what-if-questions.md` (86). See the task's Outcome.

- 016 assistant aware of the view: `view-context.ts`, the chat route's allowance, slide and lab citations, per-view questions ("lab: ..." lines in the approved Suggested questions).
- Production storage has no raise campaign yet (only tltf-2026, outreach), so nothing could be uploaded for the lab and no investor can sign in on the preview. Ralph creates the raise campaign in the admin area first.
- Preview: draft PR 296, main merged in (ad52919), reCAPTCHA empty on environment 296 only.
- 015 Scenario Lab: `/investor/lab` (`InvestorLabWorkspace.tsx`, autosave with the etag, confirmed sharing, the shared list); the set is read in the workspace load after authorize (`shown.lab`, nav and overview action); phased disclosure in the diligence area; staff preview `/admin/campaigns/[slug]/lab` with the dilution view; the dilution engine is a 404 on every scenario route. `engagement-upload.mts` fixed (dynamic import). The v07 package for parity is at `spaarke-research/2026-12-engagement-method/source/v07-extracted`.

## Done in this session (2026-12-08)

- 001 contracts; 002 engagement records; 003 one access check; 006 content approval; 004 transfer code and connector key. `npm run engagement:check` (alias `investor:check`): 71 checks pass against Azurite with `MA_TABLE_SUFFIX=Em`; `tsc` clean.
- 005 sharing alert and key reset (`src/lib/engagement/sharing.ts`, device cookie `inv_d` recorded by the session renewal, `sharing` alert, New key on the campaign member row). No session generation: the cookie carries the key, so replacing the key and deleting its row ends old sessions.
- Merged origin/main (PR 283, task 007) and feat/em-010-workspace-shell (task 010) into this branch; the connector card kept the connector key through the merge.
- 008 assumption sets (`src/lib/scenario/assumption-sets.ts`, upload script `scripts/engagement-upload.mts`) and the scenario store (`src/lib/scenario/store.ts`, routes under `/api/engagement/scenarios`).
- 009 acceptance suite: isolation by resource class through `investorRequest` and the real scenario routes, the authorize search over `src/`, `engagement:check` also runs `test:scenario`. 79 checks plus the scenario tests pass.
- 011 investor views: `/investor` (Overview), `/thesis`, `/fit`, `/diligence` (explanation until 014), `/meet`, and the secondary `/share` and `/ai`. Sections in `src/components/engagement/investor-sections.tsx`, sign-in gate and page note in `investor-gate.tsx`, navigation in `Nav.tsx`. The progress strip is the investor's stage card (Shell `stageCard`), in the layout, so Not right now and the next step are on every view. Old `/investor#fit` style links redirect (`LEGACY_HASHES`); `#round`, `#terms` and `#ask` stay on the overview. The Scenario Lab joins the nav and the overview actions in task 015 (`investorNav(shown, { lab: true })`).
- 012 fit questionnaire: `FitQuestions.tsx` (one question at a time, saved on each answer, resumes at the first unanswered), `MoreInfoCard.tsx` (the old card's "what would help"), the old `FitCard.tsx` removed. `POST /api/investor/fit` takes `{ question, value }` or `{ comments }` and still takes `{ answer, note }`. Thesis alignment is the old fit answer (yes, possibly, no) and timing the old timing answer, so the log, stages and pipeline read them unchanged; comments are the fit note. Stage, range, comfort and objectives are JSON in the member row's `fitDetail`, never logged. Question and option texts: material `fit_questions` (`key: text` lines over `DEFAULT_FIT_TEXT`); the range bands are fixed. 81 checks pass.
- 013 fit score: `src/lib/engagement/fit-score.ts` (`scoreFit`, pure; `parseFitRules`, errors name the field; rules at `<program>/fit/rules.json` in the private container, a dated copy per save, audited by part changed). Score 0 to 100: each scored question's weight against its best, goals take the best chosen; caps (thesis "no", comfort "not for us" cap at 40); a timing of "later" at 50 or more is Timing mismatch; bands Aligned (80+), Potentially aligned (50+), Not aligned. The range weighs 0 by default (informational). Computed on the server in `loadInvestorView` and the fit route, shown by `FitResult.tsx` with Edit answers; on the admin pipeline as a badge plus folded answers; rules editor at `/admin/campaigns/[slug]/fit-rules` (investor role). Read by nothing that decides access (a check lists every file that mentions it). Defaults are a draft for Ralph's review at UAT. 83 checks pass.
- Track B acknowledged C4 with three amendments (see notes/contracts.md); task 007 is PR 283, unmerged.

## Decisions made

- Member and corporate programs take the visibility asked for (client prospects, not investors); raise stays investor-only.
- Grouping is by the person's own organization or domain only. An approved person at another domain gets their own engagement; moving people between engagements is a staff action for later (`setMemberEngagement` is the hook).
- `active` participant = opened the workspace (log shows engaged, replied or meeting, or done) and not "Not right now".
- Engagement creation writes an audit entry (`engagement.create`, system); stage, disposition and diligence changes log in task 014.
- `investorRequest` requires `action` and `resource`, and authorizes before the handler; a member from before engagements gets one from `actorFor` on first use and from the daily backfill.
- Material: Save keeps a draft; pages keep the last approved text until Approve. Undo brings the earlier text back as a draft. Rows from before approval count as approved, introductory, investor. Only the admin editor reads `getMaterial`; every other reader uses `approvedMaterial`.

## Worktree setup notes

- `node_modules` is a junction to the investor-raise worktree's (same package.json). `next-env.d.ts` copied from there; `src/generated/corpus.json` from `node scripts/build-corpus-manifest.mjs --quiet`. All are git-ignored.

## Waiting on

- Ralph: merging PR 283 (task 007) and deciding PR 281 (standalone build; conflicts with main).
- For Phase 1 UAT: Ralph's diligence materials, the fit score texts review, the financial reconciliation of the lab figures.
