# Task 007: Scenario engines and lab components (website-update-r3)

**Phase:** 0 - Foundations
**Status:** not-started
**Estimated:** 8 hours
**Dependencies:** 001
**Tags:** typescript, react, testing

## Goal

Pure engines `investor-v4` and `mlo-v3` in `src/lib/scenario/`, the dilution engine apart, and controlled lab components in `src/components/scenario/`, per contract C4 (FR-11).

## Context

Owned by website-update-r3 on `feat/scenario-engines`. Ported from the v07 package, not from PR 277.

## Steps

1. Port the engines with `ENGINE_VERSION`, `validate`, the view calculations and `migrate`; no default figures in code.
2. Synthetic test fixtures in git; the optional parity test against the private package.
3. InvestorLab (views allow-list, extraViews, disclosure, status banner) and MemberLab (fixed audience), shared chart and table parts, no investor import in the member graph (with its test).
4. Remove the public `/investor/scenarios` and `/member/scenarios` routes and the modal pieces.
5. Open a PR against main; this track mounts the components in tasks 015 and 023.

## Expected Outputs

- `src/lib/scenario/investor.ts`, `investor-dilution.ts`, `member.ts`
- `src/components/scenario/**`

## Acceptance Criteria

- [ ] The package's tests pass against the ports (parity test locally).
- [ ] No figures in git.
- [ ] Member import graph test passes.

## Notes

Track B. This project tracks its status here; the work and its PR belong to website-update-r3.
