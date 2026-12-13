# Task 006: Renderer base for card, exhibit, interactive and detailed

**Phase:** 0, Library foundations
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 001
**Tags:** react, tailwind, accessibility

## Goal

`src/components/reports/` renders any exhibit definition in four variants on the existing chart parts, with identity footer and data table.

## Context

Contract L3; spec FR-03, FR-04. Reuse `scenario/parts.tsx`, `format.ts`, `chrome.tsx`.

## Steps

1. Write `ExhibitView({ exhibit, result, variant, identity })` dispatching to `ExhibitCard`, `ExhibitSlide`, `ExhibitInteractive`, `ExhibitDetailed`.
2. Draw charts as plain SVG from props so they render on the server.
3. Identity footer: scenario label, exhibit id and version, as-of, version line.
4. Every chart has a data table; axe check in a test page.
5. Extend import-graph rules to `src/components/reports`.
6. Verify the acceptance criteria.
7. Update TASK-INDEX.md and current-task.md.

## Expected Outputs

- `src/components/reports/*.tsx`
- a staff test page under `/admin/reports/preview`

## Acceptance Criteria

- [ ] All four variants render a synthetic exhibit
- [ ] Same values in every variant
- [ ] axe clean at 375 and 1440 px

## Notes

Performance variant is defined in types but not rendered yet.
