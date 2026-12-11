# Task 061: Plan acceptance suite and isolation

**Phase:** 4E - Reports and governance
**Status:** completed
**Estimated:** 1 day
**Dependencies:** all of 040 to 060
**Tags:** testing

## Goal

Plan checks join `engagement:check` (NFR-42, success criteria 6 and 7).

## Steps

1. Add a plan section to the check script: every plan route returns 401 or 403 to investor and signed-out sessions; approval refused to non-Ralph admins and with failing checks; stale writes rejected.
2. Grep check: no plan figures, salaries or reference values in git.
3. Run `test:scenario`, `test:plan`, `engagement:check` and a webpack build.
4. Update TASK-INDEX.md.

## Expected Outputs

- `scripts/check-engagement.mts` (plan section)

## Acceptance Criteria

- [x] All suites pass.
- [x] Existing investor and MLO checks unchanged.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- `scripts/check-engagement.mts`, plan section (pure, always runs): every plan route handler, discovered from the folder so new routes are covered, returns 401 signed out and 403 to investor, member and no-role sessions (10 handlers). Every handler starts with `planRequest`; every plan page checks admin and the investor role before it reads.
- Plan section (storage): on a synthetic plan, an admin without the investor role gets 404 on every route; a stale save is 409 naming the latest version; another admin's approve or return is 403; the approver's approve is 409 with the reasons while blocked; publishing is 423.
- Private-value scan: with `PLAN_REFERENCE_PACKAGE` and `PLAN_PRIVATE_SOURCE` set (the private reference package and the v07 source, both outside the repo), every distinctive number in them (five or more digits with at least three significant, or three or more decimals) is searched for in every tracked text file, plain and comma-grouped. It reports file names and counts only. 51 values, 1,789 files: none found. A planted synthetic value made it fail, as it should. Limit: round figures (one or two leading digits, then zeros) are not scanned, because they are too common to tell apart.
- Existing checks unchanged. The scenario-store check flagged the plan store (task 043) for importing two pure helpers from the scenario store; the helpers moved to `src/lib/scenario/pack.ts`, the scenario store re-exports them with its own 413, and the plan store imports from `pack.ts`.
- Results: `engagement:check` 96 checks with storage on Azurite (27 pure without); `test:scenario` 53 pass, 3 skipped; `test:plan` 123 pass, 9 skipped; the private parity test 5 pass; `next build --webpack` passes.
- Run locally:
  `STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=<fresh> PLAN_REFERENCE_PACKAGE=<private>/reference PLAN_PRIVATE_SOURCE=<private v07 source> npm run engagement:check`
