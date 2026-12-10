# Task 050: Pipeline

**Phase:** 5 (What Ralph sees)
**Status:** done
**Estimated:** 3 hours
**Dependencies:** 011, 022
**Tags:** nextjs, react, api

## Goal

On a raise campaign's page Ralph sees how many investors are at each stage and who, and can mark stages.

## Context

FR-24. The view Ralph runs the raise from.

## Steps

1. Counts by stage across members, from `stageProgress`.
2. The member list: current stage, last activity, fit answer, referred by, "not right now"; filters by stage, group, fit answer and "not right now". Reuse `DataTable` and `FilterBar`.
3. "Mark stage" on each member for the `marked` stages and stage 4, and "Mark answered" for more-info requests, with undo. Each logs `stage.marked`.
4. Investor role only, per phase 1 FR-02.
5. Checks: counts match per-member progress; marks and undo; role restriction. Browser: 375 px and axe.
6. Update TASK-INDEX.md.

## Expected outputs

- A pipeline component on the campaign page
- `src/app/api/admin/campaigns/[slug]/stages/mark/route.ts`
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [x] Counts match the members' timelines.
- [x] Marking stage 7 shows on the investor's timeline.
- [x] Hidden from admins without the investor role. (The section needs the role; the mark route answers 404 without it.)

## Notes

Spec references: FR-24, NFR-02.

## As built

- `src/lib/market/pipeline.ts`: `campaignPipeline` reads each member's activity (8 at a time) and runs `stageProgress`, the same function as the investor's page. A member is at the first enabled stage not done yet, or Done. `filterPipeline` filters by stage, fit answer (or not answered), not right now, and an open more-information request.
- Campaign page, raise campaigns, investor role only: a Pipeline section with a count per stage (each links to the filtered list) and the fit, not-right-now and more-information counts; the member list gains a Stage column (current stage, fit, not right now, more info asked, referred by) and the four filters in the existing FilterBar.
- `StageMarks`: one to three buttons per member: Undo for each hand mark, the intro call while open, "Mark answered" only when a request is open, and the next closing stage in order. The existing stages route now uses `raiseRequest`, so an admin without the investor role gets a 404.
- Checks: `investor:check` (42) covers counts against the timelines, the filters, the stage 7 mark through the route for the investor role only, the investor's own timeline showing it, and the undo. Browser: desktop and 375 px (no page overflow; the table scrolls in its box), a mark and its undo from the list.
- Not done here: an axe pass; it goes in task 090 with the Lighthouse run.
