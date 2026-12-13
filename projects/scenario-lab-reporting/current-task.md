# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Branch** | `feat/report-library-foundations` (pushed), worktree `C:\code_files\spaarke-website-wt-business-planning` |
| **Mode** | Autonomous and parallel (see CLAUDE.md); stop only for an unresolvable error or an owner gate |
| **Done** | 001 to 006, 010, 011, 013, 030, 060, 061 |
| **Running in worker worktrees** | 012 (Our Pitch), 014 (export route), 020 to 024 (engine 05.03), 034 (lab shell, merges PR 316's branch), 062 (release admin UI) |
| **Next action** | As each worker reports: merge its `worktree-agent-*` branch here, run `npm run test:reports`, `npm run test:scenario`, `npm run test:plan`, `npx tsc --noEmit`, mark TASK-INDEX, push. Then 015 (after 012, 014), 031 to 033 (after 020 to 024), 035, 063, 040 to 042, 050 to 052, 070, 071, 064. |

## Owner gates

- PR 316 (lab layout) is still open. Task 034 merges its branch into this one, so this branch now includes PR 316's commits once 034 lands; merge PR 316 first when the owner approves it.
- Task 025: uploading the 05.03 private set to production storage.
- Task 080: the owner approves the set and the first release.
- Task 081: merge to main and production deploy.

## Notes

- Workers start from `origin/feat/report-library-foundations`; push before launching one.
- Worker worktrees lack some optional modules; point them at this worktree's `node_modules` with a junction.
- The plan print report and the lab network model render `network.annual-revenue` through `ExhibitView`; parity is tested in `src/lib/plan/exhibit-sources.test.ts` and `src/components/scenario/investor/results-exhibit.test.tsx`.
