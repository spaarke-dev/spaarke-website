# Task 003: Server-side audience policy

**Phase:** 0, Library foundations
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 001
**Tags:** api, security, testing

## Goal

One function `canSee(principal, exhibit, variant)` decides every exhibit, export and share request (contract L5).

## Context

Access is spread over `authorize.ts`, `investor-material.ts`, `presetsFor`, `publication.ts` and `plan/access.ts`. Spec FR-10.

## Steps

1. Map the five existing mechanisms to the audiences public, investor, investor-plan, member, corporate, staff.
2. Write `src/lib/reports/audience.ts` using `authorize` resource classes and plan grants as inputs.
3. Extend `import-graph.test.ts`: investor bundles import no staff-only exhibit module.
4. Add `engagement:check` cases: out-of-audience requests 404.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/reports/audience.ts`
- `src/lib/reports/audience.test.ts`
- `scripts/check-engagement.mts` (append-only section)

## Acceptance Criteria

- [ ] Investor principal refused staff-only exhibits
- [ ] Plan-grant contact allowed `investor-plan` exhibits only
- [ ] No client-side-only checks

## Notes

Server-only module; never imported by client components.
