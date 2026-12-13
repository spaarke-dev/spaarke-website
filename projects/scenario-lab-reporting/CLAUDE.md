# BP-03 session rules

Read [current-task.md](current-task.md) first, then [spec.md](spec.md), [notes/contracts.md](notes/contracts.md) and the active task file.

## How to work (Ralph, 2026-12-13)

- **Autonomous.** Run tasks back to back. Do not stop between steps, tasks or phases, and do not ask "start the next one?". Stop only for an error you cannot resolve.
- **Parallel.** Run independent tasks at the same time (subagents in their own worktrees, merged back into the phase branch), following the dependencies in [tasks/TASK-INDEX.md](tasks/TASK-INDEX.md) and the shared-file rules in `../business-planning-lab/notes/coordination.md`.
- **Gates that still need Ralph:** uploading or approving an assumption set in production storage (task 025 upload, 080), the first release (080), merging code to main and production deploys (081), Azure security changes. Keep working on everything else while a gate waits.
- After each task: update the task file status, TASK-INDEX.md and current-task.md, commit, push.

## Rules of the build

- No formulas outside the engine: exhibits select engine outputs; React, print, routes and deck tooling compute nothing (commercial-v2 NFR-50).
- No figures in git: values live in private sets in `C:\code_files\spaarke-research`; tests use synthetic fixtures. Run the private-value scan (`engagement:check`).
- Keep the eleven lab view ids, the import-graph guards and dilution isolation green.
- Voice in user-facing text: no em dashes, US spelling, members never partners.
- Branches from `origin/main` or the phase branch; commit prefixes `feat:`, `fix:`, `docs:`; messages end with the Co-Authored-By line; no force pushes, no skipped hooks.
