# Current task

## Quick recovery

| Field | Value |
|-------|-------|
| **Task** | 010 - Workspace shell with participant avatars |
| **Step** | 0: not started |
| **Status** | not-started |
| **Next action** | Begin task 010 (the 006 and 010 session cards were not started, so both run in this session). Then 004, 005, 008, 009. |

## Done in this session (2026-12-08)

- 001 contracts; 002 engagement records; 003 one access check; 006 content approval. `npm run engagement:check` (alias `investor:check`): 69 checks pass against Azurite with `MA_TABLE_SUFFIX=Em`; `tsc` clean.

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

- Track B (website-update-r3): contract acknowledgement and task 007 (branch feat/scenario-engines); its view on PR 281.
- For Phase 1 UAT: Ralph's diligence materials, the fit score texts review, the financial reconciliation of the lab figures.
