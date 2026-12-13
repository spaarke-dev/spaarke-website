# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Branch** | `feat/report-library-foundations` (pushed), worktree `C:\code_files\spaarke-website-wt-business-planning` |
| **Mode** | Autonomous and parallel (see CLAUDE.md); stop only for an unresolvable error or an owner gate |
| **Done** | Phases 0 to 3 (001 to 006, 010 to 015 with milestone M1, 020 to 024, 030 to 035), 060 to 063, 070; 025 draft built (upload awaits the owner) |
| **Running in worker worktrees** | 040 to 042 (Wizard), 050 to 052 (Print Analysis), 071 (R6 staff exhibits); 064 (deck exports, private project only, no worktree) |
| **Next action** | As each worker reports: merge its `worktree-agent-*` branch here, run `npm run test:reports`, `npm run test:scenario`, `npm run test:plan`, `npx tsc --noEmit`, mark TASK-INDEX, push. Then the owner gates: 025 upload, 080 approval and UAT, 081 production, then 090 wrap-up. |

## Owner gates

- PR 316 (lab layout) is still open. This branch now includes PR 316's commits (merged with task 034); merge PR 316 to main before this branch.
- Task 025: uploading the 05.03 private set to production storage.
- Task 080: the owner approves the set and the first release.
- Task 081: merge to main and production deploy.

## Notes

- Workers start from `origin/feat/report-library-foundations`; push before launching one.
- Worker worktrees lack some optional modules; point them at this worktree's `node_modules` with a junction.
- The plan print report and the lab network model render `network.annual-revenue` through `ExhibitView`; parity is tested in `src/lib/plan/exhibit-sources.test.ts` and `src/components/scenario/investor/results-exhibit.test.tsx`.
