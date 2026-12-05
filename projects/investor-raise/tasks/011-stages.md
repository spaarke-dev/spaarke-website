# Task 011: Stages

**Phase:** 1 (Foundations)
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 010
**Tags:** typescript, storage, api, react

## Goal

Raise campaigns have stages stored as data, seeded from the investor template, with completion derived from the log and a stage editor in admin.

## Context

FR-13 and owner decision 1. Named stages because phase 2 already has follow-up steps (`MaSteps`).

## Steps

1. `MaStages` (partition campaign slug, row key a 12-character hex ID) and `src/lib/market/stages.ts`. A stage has name, investor text, audience (`spaarke` or `investor`), trigger, order, enabled, created and updated times.
2. The fixed triggers: `added`, `coded`, `invited`, `first_visit`, `content_viewed`, `call_booked`, `call_held`, `fit_answered`, `more_info_answered`, `marked`. Map each to the activity types that complete it (`content_viewed`: video, overview, deck, chat or connector; `call_held`: `calendar.held` or a mark).
3. The investor template: the three Spaarke stages and nine investor stages in `design.md`, applied once when a campaign becomes a raise campaign, never twice.
4. `stageProgress(member, activities, stages)`: for each enabled stage, done or not and the date, and the current stage (the first enabled investor stage not done). Out-of-order completion is allowed.
5. `stage.marked` with the stage ID, and an undo that logs a reversing entry; the latest entry for a stage wins.
6. Routes under `/api/admin/campaigns/[slug]/stages` to edit name and text, reorder and switch. No route adds triggers.
7. A "Stages" section on a raise campaign's page: the list in order, edit, up, down, on or off.
8. Checks: the template applied once; every trigger completes its stage; out-of-order completion; mark and undo; a switched-off stage is skipped; edits audited.
9. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/stages.ts`
- `src/app/api/admin/campaigns/[slug]/stages/**/route.ts`
- A stages component on the campaign page
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [ ] Each trigger completes its stage in the checks.
- [ ] Renaming a stage changes its text without a deploy.
- [ ] Turning a stage off removes it from progress.
- [ ] The section works at 375 px and passes axe.

## Notes

Spec references: FR-10, FR-13. Completion is computed, never stored (plan decision).
