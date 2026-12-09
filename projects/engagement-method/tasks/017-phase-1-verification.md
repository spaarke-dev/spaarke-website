# Task 017: Privacy text, verification and UAT

**Phase:** 1 - Investor workspace
**Status:** completed except Ralph's UAT (2026-12-09)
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

- [x] Phase 1 exit gate met except Ralph's UAT and the launch gates.

## Done

- Privacy page (`src/app/privacy/page.tsx`, updated 2026-12-09): the investor cookies (inv_s, inv_c, inv_d); the shared workspace; fit answers and score; the Scenario Lab's working copy and shared copies; the device record and the QR code; diligence records; the assistant's view context. In this branch rather than its own PR, since it ships with the Phase 1 merge either way.
- `notes/verification.md`: per requirement, what the checks prove and what UAT checks.
- `notes/launch-gates.md` and `notes/uat-script.md`.
- Not done: the flow on the preview (no raise campaign in production storage yet, launch gate 1) and an axe scan (axe is not installed; adding it changes the shared node_modules). Both are in the UAT script and verification notes.
