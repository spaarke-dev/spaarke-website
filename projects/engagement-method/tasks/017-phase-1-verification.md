# Task 017: Privacy text, verification and UAT

**Phase:** 1 - Investor workspace
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 011, 012, 013, 014, 015, 016
**Tags:** testing, content, deploy

## Goal

The privacy policy covers the new records (device record, scenarios, fit score), the full investor flow is verified on the preview, and Ralph has a UAT script (FR-29, NFR-02).

## Context

Phase 1 exit gate: invitations stay held until this passes.

## Steps

1. Privacy section update (its own small PR, merged with the Phase 1 merge).
2. `notes/verification.md`: per requirement, what the checks prove and what UAT checks.
3. Preview deploy; run the flow at desktop and 375 px; axe.
4. UAT script for Ralph; launch gates file (figures reconciled, diligence materials, fit texts, privacy).
5. Update TASK-INDEX.md.

## Expected Outputs

- `notes/verification.md`, `notes/launch-gates.md`
- privacy page

## Acceptance Criteria

- [ ] Phase 1 exit gate met except Ralph's UAT.
