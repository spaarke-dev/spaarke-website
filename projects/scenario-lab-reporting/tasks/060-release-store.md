# Task 060: Release store and manifest

**Phase:** 6, Publication
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 015
**Tags:** storage, typescript

## Goal

Immutable releases with manifests and a per-audience `current` pointer in private blob (L4, T11).

## Context

Pattern of assumption sets and deck slides.

## Steps

1. Types and store.
2. Atomic pointer move; rollback.
3. Tests.
4. Verify the acceptance criteria.
5. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/reports/releases.ts`

## Acceptance Criteria

- [ ] Released manifests never rewritten
- [ ] Rollback restores prior pointer

## Notes

See spec.md and notes/contracts.md.
