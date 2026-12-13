# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Branch** | `feat/report-library-foundations` (pushed), worktree `C:\code_files\spaarke-website-wt-business-planning` |
| **Mode** | Autonomous and parallel (see CLAUDE.md); stop only for an unresolvable error or an owner gate |
| **Done** | Every build task: 001 to 006, 010 to 015 (M1), 020 to 024, 030 to 035, 040 to 042, 050 to 052, 060 to 064, 070, 071. 025 draft built (upload awaits the owner). Checked live on localhost:3125: Wizard six steps, Use and print, stored print snapshot opens. |
| **Running** | Nothing |
| **Next action** | Owner gates only: answer the open questions in `notes/set-review.md`, approve the 025 upload, then 080 approval and UAT, 081 production (PR 316 first), then 090 wrap-up. |

## Owner gates

- PR 316 (lab layout) is still open. This branch now includes PR 316's commits (merged with task 034); merge PR 316 to main before this branch.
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
