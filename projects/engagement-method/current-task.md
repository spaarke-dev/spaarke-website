# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Task** | 011 - Investor navigation, Overview and Thesis |
| **Step** | 0: not started |
| **Status** | not-started (Phase 0 is done) |
| **Next action** | Phase 1 from 011; 014 can run beside it. Ralph: click New key on the UAT member after deploy (task 005 step 4); upload the approved investor set with `npm run engagement:upload` when it is reconciled. |

## Done in this session (2026-12-08)

- 001 contracts; 002 engagement records; 003 one access check; 006 content approval; 004 transfer code and connector key. `npm run engagement:check` (alias `investor:check`): 71 checks pass against Azurite with `MA_TABLE_SUFFIX=Em`; `tsc` clean.
- 005 sharing alert and key reset (`src/lib/engagement/sharing.ts`, device cookie `inv_d` recorded by the session renewal, `sharing` alert, New key on the campaign member row). No session generation: the cookie carries the key, so replacing the key and deleting its row ends old sessions.
- Merged origin/main (PR 283, task 007) and feat/em-010-workspace-shell (task 010) into this branch; the connector card kept the connector key through the merge.
- 008 assumption sets (`src/lib/scenario/assumption-sets.ts`, upload script `scripts/engagement-upload.mts`) and the scenario store (`src/lib/scenario/store.ts`, routes under `/api/engagement/scenarios`).
- 009 acceptance suite: isolation by resource class through `investorRequest` and the real scenario routes, the authorize search over `src/`, `engagement:check` also runs `test:scenario`. 79 checks plus the scenario tests pass.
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
