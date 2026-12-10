# Task 043: Plans, versions and storage

**Phase:** 4A - Foundations and reference
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 040
**Tags:** typescript, storage, api

## Goal

Plans are cloned, saved and versioned in website storage with optimistic concurrency (FR-51, FR-59 storage part).

## Steps

1. Add the `MaPlans` table (with `MA_TABLE_SUFFIX`) for plan versions and status, and private blobs for inputs and results, following the assumption-set pattern.
2. Seed: clone from the reference, from the current approved investor assumption set (default; its presets become the plan's downside and accelerated scenarios; its reference roles and indirect lists seed the workforce), or from another plan.
3. Save: the server validates and recomputes; an ETag check rejects a stale write with the current version, so the UI can offer compare or clone.
4. Changing an approved plan creates a new draft version with the approved one as parent; the reference is never written.
5. Routes under `/api/admin/plan` through `requireAdminApi`: list, get, clone, save. No figures in logs or audit text, only ids, hashes and counts.
6. Tests against Azurite: clone, save, stale write, approved immutability, reference immutability.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/store.ts`
- `src/app/api/admin/plan/**`
- `src/lib/plan/store.test.ts`

## Acceptance Criteria

- [ ] A plan clones from each of the three sources.
- [ ] A stale save returns 409 with the live version.
- [ ] Approved plans and the reference cannot be overwritten.
- [ ] Non-admin requests get 401 or 403.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
