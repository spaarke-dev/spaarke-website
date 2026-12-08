# Task 006: Content approval

**Phase:** 0 - Foundations
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 003
**Tags:** content, admin

## Goal

Material has a status (draft, approved) and an audience; only approved material reaches pages, the chat and the connector (FR-10).

## Context

The guide's rule that only approved information is shown, and the deck's placeholders until reconciliation.

## Steps

1. Add `status` and `audience` (program type, resource class) to material rows; existing texts become approved, introductory, investor.
2. Admin material editor: status toggle and audience select; Save keeps draft until approved.
3. Filter in `loadInvestorView`, `materialBrief` (chat) and the connector.
4. Checks: a draft never appears on the page or in the chat prompt.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/market/investor-material.ts`
- `src/app/admin/investor-material/**`
- `src/lib/market/investor-page.ts`, chat and connector code

## Acceptance Criteria

- [ ] FR-10 acceptance.
- [ ] Undo keeps working.

## Notes

Diligence materials (task 014) use the same status and the `diligence` resource class.
