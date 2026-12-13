# Task 014: Static exhibit export (SVG, PNG, JSON)

**Phase:** 1, Vertical slice
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 003, 006, 010
**Tags:** api, nextjs

## Goal

A staff route renders an exhibit from a snapshot to SVG and PNG with a JSON sidecar of data and identity.

## Context

Spec FR-05; decision M18 (deck uses exports).

## Steps

1. Route `/api/admin/reports/export?exhibit=&snapshot=&variant=` behind the audience policy.
2. Render with `react-dom/server`; PNG via the existing Sharp dependency.
3. Sidecar: metric values, series, identity, hashes.
4. Test sidecar equals snapshot.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/app/api/admin/reports/export/route.ts`
- test

## Acceptance Criteria

- [ ] Staff only (404 otherwise)
- [ ] Sidecar values equal the snapshot

## Notes

Fonts are bundled (PR fix/bundle-fonts).
