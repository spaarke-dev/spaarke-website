# Task 012: Slice on Our Pitch: card and exhibit

**Phase:** 1, Vertical slice
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 006, 010
**Tags:** react, nextjs

## Goal

Our Pitch's `plan:revenue` tile and five-year chart render `network.annual-revenue` (card and exhibit variants); material can reference `exhibit:<id>`.

## Context

Spec FR-19; today `plan-series.ts` computes at render.

## Steps

1. Build the snapshot from the served set (until 063 moves it to the release pointer).
2. Render the tile and chart through `ExhibitView`.
3. Parse `exhibit:<id>` in `pitch.ts` beside `plan:revenue` (kept as an alias).
4. Retire the inline chart in `investor-sections.tsx`.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/lib/engagement/pitch.ts`
- `src/lib/engagement/plan-series.ts`
- `src/components/engagement/investor-sections.tsx`

## Acceptance Criteria

- [ ] Our Pitch and the lab default show identical series
- [ ] Existing material still renders

## Notes

See spec.md and notes/contracts.md.
