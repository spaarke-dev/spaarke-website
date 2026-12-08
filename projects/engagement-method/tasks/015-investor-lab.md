# Task 015: Investor Lab v4 in the workspace

**Phase:** 1 - Investor workspace
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 007, 008, 011
**Tags:** react, scenario

## Goal

The Scenario Lab view mounts InvestorLab with the approved set, autosave, share, disclosure and the unreconciled banner; dilution appears only in the staff preview (FR-27).

## Context

Builds on track B's components and the store.

## Steps

1. Mount with `value` from the working copy, `baseline` from the current set, `status`, `disclosure` (phased case), `onShareRequest`.
2. Staff preview in admin passes `extraViews` with the dilution view; the investor bundle never imports it.
3. Shared snapshots list for colleagues.
4. Checks: dilution 404 for investors by direct URL; parity with the engine; keyboard and 375 px.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/app/investor/lab/**`
- admin preview

## Acceptance Criteria

- [ ] FR-27 acceptance.

## Notes

Same views for every investor; no per-user view settings.
