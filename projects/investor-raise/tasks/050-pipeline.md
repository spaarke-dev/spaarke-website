# Task 050: Pipeline

**Phase:** 5 (What Ralph sees)
**Status:** not-started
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

- [ ] Counts match the members' timelines.
- [ ] Marking stage 7 shows on the investor's timeline.
- [ ] Hidden from admins without the investor role.

## Notes

Spec references: FR-24, NFR-02.
