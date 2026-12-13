# Task 025: Draft the 05.03 private set with profiles and scenarios

**Phase:** 2, Engine 05.03
**Status:** in-progress (draft built; upload awaits Ralph)
**Estimated:** 3 hours
**Dependencies:** 021, 022, 023, 024
**Tags:** azure, storage

## Goal

A new private set version with Small, Medium, Large, Conservative, Standard, Premium and Premium stress, saved unapproved for Ralph's review (M2).

## Context

Values from the design PDF as starting points; nothing reaches investors until approved.

## Steps

1. Build the set in `spaarke-research/2026-12-scenario-lab-reporting/sets/`.
2. Parity: Medium with Standard equals the approved 2026-12-12 case.
3. Upload unapproved to staging storage; staff preview shows it.
4. Write a review note for Ralph listing every value and its source.
5. Verify the acceptance criteria.
6. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- private set JSON
- `notes/set-review.md` (no figures)

## Acceptance Criteria

- [ ] Parity passes
- [ ] Set not served to investors

## Notes

Outward step: upload to production storage only on Ralph's go-ahead.
