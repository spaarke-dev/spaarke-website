# Task 015: Investor Lab v4 in the workspace

**Phase:** 1 - Investor workspace
**Status:** completed (2026-12-09)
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

- [x] FR-27 acceptance: parity with the v07 package (`test:scenario` with `SCENARIO_PARITY_PACKAGE`); the dilution engine is a 404 on every scenario route, has no investor address, and is outside the lab's browser bundle; keyboard and 375 px checked in a local preview.

## Done

- `/investor/lab` (`src/app/investor/lab/page.tsx`) with `InvestorLabWorkspace.tsx`: the approved set as the baseline, the set's status and disclosure, presets and reference tables; the working copy loads from and autosaves to `/api/engagement/scenarios/work` (800 ms after the last change, with the etag; another device's change asks for a reload); Review sharing opens a confirmation, then `/share`; "Shared in your workspace" lists `/shared` with Open in the lab.
- The set is read once in the workspace load, after authorize for the introductory material; `shown.lab` adds the nav item and the overview action, for every investor, the informational view included. Before a set is uploaded the view says the lab is not open yet and the nav leaves it out.
- The diligence area discloses a phased activation case.
- Staff preview: `/admin/campaigns/[slug]/lab` (investor role, raise only) with `AdminLabPreview.tsx`, which adds the dilution view from the staff-only set. Nothing saves there.
- `scripts/engagement-upload.mts` imports the set module dynamically: the static named import failed under tsx, so the upload had never run.

## Notes

Same views for every investor; no per-user view settings.
