# Task 077: v5 assumption set: schema, upload, approval, serving gate

**Phase:** 5C, Investor lab
**Status:** not-started
**Estimated:** 1.5 days
**Dependencies:** 076
**Tags:** typescript, storage

## Goal

A v5 assumption set uploads, validates and is served to investors only once Ralph approves it (FR-76).

## Steps

1. Extend `assumption-sets.ts` for investor-v5: fee components, cost lines, billing terms, funding mode, presets (discount, neutral, premium, premium stress).
2. Presets for investors: default premium and premium stress; staff see all four (spec default, replaceable by Ralph).
3. Approval: a v5 set is served to investors only when reconciled by Ralph; until then investors keep v4.
4. Admin upload path as for v4 sets; a synthetic set for tests.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/assumption-sets.ts`
- `src/lib/scenario/assumption-sets.test.ts`

## Acceptance Criteria

- [ ] A v5 set uploads and validates.
- [ ] An unapproved v5 set is never served to an investor.
- [ ] v4 sets are unchanged.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
