# Task 069: Phase 4 wrap-up

**Phase:** 4E - Reports and governance
**Status:** completed (2026-12-10); Ralph's gates open
**Estimated:** 1 day
**Dependencies:** all
**Tags:** testing, accessibility

## Goal

Phase 4 verified against the spec and handed to Ralph.

## Steps

1. Verify every FR-50 to FR-61 acceptance and the seven success criteria.
2. Lighthouse (performance, accessibility, best practices) on `/admin/plan` on the PR preview.
3. Check every view at 1440, 1024, 768 and 390 px.
4. Update README status, plan milestones and the master plan's Phase 4 entry.
5. Write lessons in notes/.
6. Update TASK-INDEX.md.

## Expected Outputs

- `projects/business-planning-lab/notes/lessons.md`

## Acceptance Criteria

- [x] All acceptance criteria met or listed as Ralph's gates.
- [ ] Ralph has approved a plan in the Lab. (Ralph's gate: a synthetic plan was approved by the dev approver; production needs `PLAN_APPROVERS`.)

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **FR-50 to FR-61 and the seven success criteria:** mapped to their evidence in [notes/verification.md](../notes/verification.md). One gap was found and closed. A refused stale save now offers "Compare with version N" (Compare opens on that version) and "Save my changes as a new plan" (clones the version the edits were made on, saves the edits to it, and opens it). Both were tried in the Lab.
- **Widths:** the list, every view and sub-view, the Compare panel and the printable report at 1440, 1024, 768 and 390 px, run with Playwright (borrowed from `spaarke/node_modules`). No page overflow; only financial tables scroll sideways.
- **Accessibility:** axe-core (WCAG 2.1 AA and best practice) on the same 64 runs. Fixed:
  - heading order: each view gets a hidden H2, and shared lab blocks take their level from `BlockHeadingLevel` (3 in the plan, 4 in the investor lab as before);
  - empty table headers: "Remove" and "Measure";
  - read-only tables that scroll sideways are keyboard focusable regions.
  The final run has no violations.
- **Also fixed:** the Compare note says "includes your unsaved changes" only when there are some.
- **Lighthouse** (performance, best practices) needs the PR preview and is Ralph's gate. axe-core is the engine behind Lighthouse's accessibility score.
- **Open:** the development-only hydration warning (`useId` differs between server and browser on chart titles), already open before 069. Charts stay labeled.
- **Notes:** [notes/verification.md](../notes/verification.md) and [notes/lessons.md](../notes/lessons.md).
