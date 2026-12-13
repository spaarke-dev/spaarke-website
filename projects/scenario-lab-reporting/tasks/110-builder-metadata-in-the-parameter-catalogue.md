# Task 110: Builder metadata in the parameter catalogue

**Phase:** 11, Scenario Builder
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** none
**Tags:** nextjs, react, typescript, testing

## Goal

extend CatalogEntry with builder metadata (stage 1-7, tier, scope, control, group, visibleWhen, choice labels); BUILDER_STAGES with question, understand text and impact exhibit ids; reportReadiness and builderWarnings as pure functions; tests that every input has one placement.

## Context

design.md, "Scenario Builder (revision of 2026-12-13)"; private reference scenario-builder-design-addendum-v01.pdf. No figures in git; no calculation outside the engine; one scenario state.

## Acceptance Criteria

- [ ] Meets the goal and the design section's rules
- [ ] test:reports, test:scenario and test:plan pass; tsc and eslint clean
