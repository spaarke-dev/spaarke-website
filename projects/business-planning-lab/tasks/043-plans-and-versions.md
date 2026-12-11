# Task 043: Plans, versions and storage

**Phase:** 4A - Foundations and reference
**Status:** done (2026-12-10)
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

- [x] A plan clones from each of the three sources.
- [x] A stale save returns 409 with the live version.
- [x] Approved plans and the reference cannot be overwritten.
- [x] Non-admin requests get 401 or 403.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Store** (`src/lib/plan/store.ts`): the `MaPlans` table, partition `plan:<planId>`.
  - A `head` row holds the name, the latest and approved version, the latest status and the locked flag. Its ETag guards every save.
  - Each version has a `v:<000001>` row: status, seed, engine versions, input hash, scenarios, and the inputs packed as JSON.
  - Create and save each write the version row and the head in one table transaction, so a save from an older version, or with an old ETag, fails with 409 and the latest version number. Nothing is overwritten.
  - Saving over an approved version leaves it unchanged and starts a new draft whose parent it is.
  - The `reference` plan is locked: saves get 403, and a second upload gets 409.
- **Seeding** (`seed.ts` pure, `seeding.ts` server): from the approved investor set (the default), from the reference, or from a version of another plan.
  - From the set:
    - the drivers are kept as they are;
    - the delivery split comes from the labor and technology shares;
    - positions become roles (Year 2 additions start in month 13);
    - the marketing row becomes an expense line;
    - the payroll row becomes the burden rate, never an expense line;
    - the other indirect rows become expense lines with Year 1 and Year 2 amounts;
    - an explicit adjustment line makes Years 1 and 2 equal the legacy central budget exactly;
    - the presets become Standard, Conservative (downside) and Accelerated.
  - Tax, financing and opening balances are left for finance, with warnings.
- **Validation** (`validate.ts`): every group is checked and cleaned, and errors name the field, never a figure. Opening balances must tie, debt repayments can't exceed the draw, and scenarios need exactly one base.
- **Routes:**
  - `GET` and `POST /api/admin/plan` (list; create `{ name, source }`);
  - `GET` and `PUT /api/admin/plan/[planId]` (read `?version=`; save `{ baseVersion, inputs, scenarios, name? }` with the head ETag in `If-Match`).
- **Audit:** `plan.create` and `plan.save` entries in `MaAudit`, holding versions, status, seed kind and hashes only.
- **Tests:** `validate.test.ts` and `seed.test.ts` (12, pure); `store.test.ts` (5, on Azurite with its own table suffix, skipped without storage). `test:plan` and `test:scenario` pass, eslint is clean, and there are no new tsc errors.
- **Contract changes:** `ExpenseLine` now carries `amounts` by year or by month instead of one amount, so the reference's Year 1 and Year 2 figures seed exactly. Inputs live in the version row rather than a blob, so they save in the same transaction as the head. Results go to blobs by hash (task 048).
- **Access decision, for Ralph to confirm:** plan routes need the admin role and also the investor role, because a plan holds the raise and salaries. Without the investor role they answer 404. Ralph has both.
- **Shared-file change:** `packJson` and `unpackJson` in `src/lib/scenario/store.ts` are now exported, a two-word diff. `MaPlans` is added to `src/lib/market/tables.ts`.
- **Not yet:** results (task 048), statuses beyond draft (task 059), route isolation checks in `engagement:check` (task 061).
