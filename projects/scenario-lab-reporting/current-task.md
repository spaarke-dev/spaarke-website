# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Branch** | `feat/report-library-foundations` (pushed), worktree `C:\code_files\spaarke-website-wt-business-planning` |
| **Mode** | Autonomous and parallel (see CLAUDE.md); stop only for an unresolvable error or an owner gate |
| **Done** | 001 to 006, phase 1 (010 to 015, milestone M1), 020 to 024, 030, 034, 060 to 062 |
| **Running in worker worktrees** | 025 (draft private set, local only), 031 (R1 and R2 exhibits), 032 (R3 to R5 exhibits), 063 (surfaces on the release pointer) |
| **Next action** | As each worker reports: merge its `worktree-agent-*` branch here, run `npm run test:reports`, `npm run test:scenario`, `npm run test:plan`, `npx tsc --noEmit`, mark TASK-INDEX, push. Then 033 (after 031, 032), 035, 070, then 040 to 042, 050 to 052, 071, 064. |

## Owner gates

- PR 316 (lab layout) is still open. This branch now includes PR 316's commits (merged with task 034); merge PR 316 to main before this branch.
- Task 025: uploading the 05.03 private set to production storage.
- Task 080: the owner approves the set and the first release.
- Task 081: merge to main and production deploy.

## Notes

- Workers start from `origin/feat/report-library-foundations`; push before launching one.
- Worker worktrees lack some optional modules; point them at this worktree's `node_modules` with a junction.
- The plan print report and the lab network model render `network.annual-revenue` through `ExhibitView`; parity is tested in `src/lib/plan/exhibit-sources.test.ts` and `src/components/scenario/investor/results-exhibit.test.tsx`.
