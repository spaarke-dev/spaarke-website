# Task 061: Plan acceptance suite and isolation

**Phase:** 4E - Reports and governance
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** all of 040 to 060
**Tags:** testing

## Goal

Plan checks join `engagement:check` (NFR-42, success criteria 6 and 7).

## Steps

1. Add a plan section to the check script: every plan route returns 401 or 403 to investor and signed-out sessions; approval refused to non-Ralph admins and with failing checks; stale writes rejected.
2. Grep check: no plan figures, salaries or reference values in git.
3. Run `test:scenario`, `test:plan`, `engagement:check` and a webpack build.
4. Update TASK-INDEX.md.

## Expected Outputs

- `scripts/check-engagement.mts` (plan section)

## Acceptance Criteria

- [ ] All suites pass.
- [ ] Existing investor and MLO checks unchanged.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.
