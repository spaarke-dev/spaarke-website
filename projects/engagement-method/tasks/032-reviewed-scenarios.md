# Task 032: Reviewed investor scenarios

**Phase:** 3 - Intelligence
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 030
**Tags:** storage

## Goal

Named and Spaarke-published scenarios (FR-41, detailed 2026-12-09).

## Steps

1. Store: up to five named scenarios per investor beside the working copy, in the existing scenario store (FR-12); no second store.
2. Published cases: named, read-only scenarios on the approved assumption set (Base, Conservative, Aggressive, and others Ralph adds in admin), shown to every investor in the program.
3. Lab: a scenario menu (open, save as, rename, duplicate, delete, share), "Published by Spaarke" cases with "Save a copy", and a compare-with view of the headline figures.
4. Isolation tests: one investor never sees another's named scenarios; investors cannot change published cases.
5. Update the UAT script.

## Acceptance Criteria

- [ ] Five named scenarios save and reopen across devices.
- [ ] Published cases show for every investor, read-only, labeled as illustrative.
- [ ] Compare shows the working copy against one other scenario.
- [ ] Isolation tests pass in `engagement:check`.
