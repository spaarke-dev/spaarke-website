# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Branch** | `feat/report-library-foundations` (pushed), worktree `C:\code_files\spaarke-website-wt-business-planning` |
| **Mode** | Autonomous and parallel (see CLAUDE.md); stop only for an unresolvable error or an owner gate |
| **Done** | Every build task: 001 to 006, 010 to 015 (M1), 020 to 024, 030 to 035, 040 to 042, 050 to 052, 060 to 064, 070, 071. 025 draft built (upload awaits the owner). Checked live on localhost:3125: Wizard six steps, Use and print, stored print snapshot opens. |
| **Running** | Phase 10: 106 integration and docs, 107 verification |
| **Next action** | Owner gates only: answer the open questions in `notes/set-review.md`, approve the 025 upload, then 080 approval and UAT, 081 production, then 090 wrap-up. |

## UAT setup (2026-12-13)

- Test server: the preview of draft PR 318 (`feat/report-library-foundations`). It uses production storage and tables.
- Campaign `uat-bp03` ("UAT BP-03 (staff test, not for investors)") created in production, kind raise, **closed** so it takes no public access requests (they go to the newest open raise) and no one can sign in with a key. The staff preview `/admin/campaigns/uat-bp03/lab?edition=v5` on the preview shows the draft set.
- Set `2026-12-13-draft` (unapproved) uploaded to `uat-bp03` only. inv-1 unchanged (served 2026-12-12).
- Opened for investor-view UAT on Ralph's go-ahead (2026-12-13): Ralph (his spaarke.com contact) is a member, group UAT, with a code and personal link; set `2026-12-13-uat` (the draft's figures, marked approved, read only by `uat-bp03`; private file beside the draft) is current there. While open, public access requests on the live site go to `uat-bp03` (newest open raise) and "Email me a link" for Ralph opens the UAT workspace. **Close it (`closed: true`) when UAT ends.** This is not the task 080 approval.
- reCAPTCHA removed on preview environment 318 only (2026-12-13, Ralph: "captcha blocks it"): RECAPTCHA_SECRET_KEY, RECAPTCHA_SITE_KEY, NEXT_PUBLIC_RECAPTCHA_SITE_KEY. Production keeps all three. The key does not list preview addresses.
- UAT round 1 (2026-12-13): uat-bp03 lacked campaign material, so Our Pitch, the overview cards and the chat were missing. inv-1's 12 approved material rows, deck.pdf, photo.jpg and slides 2026-12-10b were copied to uat-bp03 (inv-1 unchanged). R0 Summary is now one table (measure, report link, value in a rounded cell); a link opens its report at the top.
- UAT round 2 (2026-12-13): Summary column order Measure, Value, Report; Ask Spaarke folded by default in the lab (own localStorage key). Ralph approved: (a) staff-only Update Pitch Deck (worker building: slide map per campaign, staged deck versions from a scenario snapshot, publish with canApprove, rollback); (b) firm mix replacing the single profile (Small-focused 70/25/5, Medium-focused 15/70/15, Large-focused 25/25/50, Custom, All Medium kept for pitch parity) and a bottom-up driver choice (launch plan or funnel) with a top-down market cross-check exhibit, as engine 05.04 (worker building). Needs from Ralph: target firm counts per size band and the serviceable spend for the cross-check.
- 2026-12-13 later: Update Pitch Deck (staff) and engine 05.04 (firm mix, launch driver, revenue-target top-down check) merged and on the PR 318 preview. uat-bp03 serves set `2026-12-13-uat2` (firm mixes All Medium / Small- / Medium- / Large-focused; Small and Large terms in `firmSizes`); private files `investor-v5-2026-12-13-draft2.json` and `-uat2.json`. A round-trip bug (stored set carried inputs.firmSizes) briefly made uat-bp03 fall back; fixed in 68a5f05, pointer restored by hand. Known limits: sensitivities and portfolio/capacity figures use Medium terms; firmSizes not in the dependency index.
- UAT round 3 (2026-12-13): toolbar is Segment + Method chips before Wizard, then Presets (business scenarios, and "Pitch deck basis (all Medium)"), Share, Reset, Saved, Save at the far right. Reports are chosen from the "Select report:" title menu (no button row). Sets gained a `segments` field (ramp + SMB/Mix/Large with profile, revenueTarget5 $K, firms5); uat-bp03 serves `2026-12-13-uat3` (private files `-uat3.json`, `-draft3.json`). Ramp 10/15/20/25/30.
- UAT round 4 (2026-12-13): Segment and Method buttons show the value alone at the row's size (the list carries the name); pitch-deck profile relabeled "Pitch deck (all Medium)" in set `2026-12-13-uat4` (served by uat-bp03); Share moved to the right of "Shared in your workspace"; Reset is an icon at the top right of the Presets menu.
- Phase 10 (2026-12-13, executive summary design v02): tasks 100 to 105 merged. R0 is the executive dashboard; every report has Analysis, Data and Assumptions views (`?tab=`, `&exhibit=`, `&table=`), breadcrumb and Back to Summary; Data carries CSV and Excel export (`/api/investor/lab/export`, audience-checked, recomputed on the server); Print analysis (Executive, Standard, Detailed) sits beside the views and prints the dashboard, key tables and, in Detailed, every data table. Assumptions and Reset share one baseline (presets plus the segment's launch plan). Open: 106 docs and UAT script, 107 verification.
- After UAT: delete or keep `uat-bp03` closed.

## Owner gates

- PR 316 (lab layout) merged to main 2026-12-13 (fd9972f) with the owner's go-ahead; this branch merges cleanly on top.
- Task 025: uploading the 05.03 private set to production storage.
- Task 080: the owner approves the set and the first release.
- Task 081: merge to main and production deploy.

## Notes

- R6 exhibits live in `src/lib/reports/staff-exhibits.ts`, not the shared registry; only staff routes import them (guarded by `import-graph.test.ts` and `check-engagement.mts`).
- Slide exports (`ExhibitSvg`) size tiles to the column, stop qualifications at the footer, drop a chart squeezed under 220 px (the table carries the figures) and thin crowded period labels.
- Prints are private to the investor who made them; they are not listed in the shared workspace.

- Workers start from `origin/feat/report-library-foundations`; push before launching one.
- Worker worktrees lack some optional modules; point them at this worktree's `node_modules` with a junction.
- The plan print report and the lab network model render `network.annual-revenue` through `ExhibitView`; parity is tested in `src/lib/plan/exhibit-sources.test.ts` and `src/components/scenario/investor/results-exhibit.test.tsx`.

## Phase 11, Scenario Builder (2026-12-13)

110 to 113 completed: catalogue Builder metadata (lib/scenario/builder.ts), the seven-stage Builder (components/scenario/builder) replacing the v5 Wizard (button 'Builder'; v4 keeps the walkthrough), stage 7 review with readiness, and report Assumptions grouped by Builder stage. The lab's v5 baseline is now the selection baseline (segment plus presets), so 'published scenario' means the chosen published segment. Running: 114 (verification, axe at four widths).

114 and 107 completed 2026-12-13: axe (WCAG 2.1 AA) found no violations on the seven Builder stages and the six investor reports' Analysis, Data and Assumptions views at 375, 768, 1024 and 1440, with no page overflow after constraining three grid tracks (lab column, LabShell, report section). Phases 10 and 11 are done; remaining: 080 (Ralph approves the set and first release), 081, 090.

## Released 2026-12-13

080 approved by Ralph; 081 done: PR 318 merged (6f04ab1) and deployed; inv-1 serves set 2026-12-13 (model 05.03). Remaining: 090 wrap-up; close uat-bp03 when Ralph ends UAT; PR 317 (docs) open.
