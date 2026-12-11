# Task 087: Release 1 acceptance and isolation

**Phase:** 5D, BP-01 commercial mode
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** all of 070 to 086
**Tags:** testing, accessibility

## Goal

Release 1 is verified and on a PR preview.

## Steps

1. Extend `engagement:check`: v5 routes and the serving gate, conversion, the private-value scan over the new package.
2. Run test:scenario, test:plan, engagement:check (with Azurite), the private fixtures and a webpack build.
3. Playwright and axe over the investor lab (staff) and the Business Planning Lab at four widths.
4. Open a draft PR to main; Lighthouse on the preview.
5. Update TASK-INDEX.md.

## Expected Outputs

- `scripts/check-engagement.mts`
- `projects/commercial-v2/notes/verification.md`

## Acceptance Criteria

- [ ] All suites pass.
- [ ] Investors still see v4 on the preview.
- [ ] Ralph can approve a v5 set and see it served.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
