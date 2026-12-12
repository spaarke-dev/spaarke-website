# Task 087: Release 1 acceptance and isolation

**Phase:** 5D, BP-01 commercial mode
**Status:** completed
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

- [x] All suites pass.
- [x] Investors still see v4 on the preview (an unapproved v5 set is never served; engagement check).
- [x] Ralph can approve a v5 set and see it served (engagement check; the approval itself is Ralph's).

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Engagement check:** a commercial-mode plan in storage exports its fee, cost, billing, balance and fee-bridge tables and a workbook with CommercialFees through the routes. A legacy plan has none, and publishing stays locked. The v5 routes, the serving gate, conversion and the private-value scan over the commercial package were already covered (tasks 071, 077, 081, 082); 102 checks pass.
- **Private fixtures:**
  - Fixture 6's tied exports run in the plan suite on every private set and preset.
  - Fixture 7's seven approval controls are each assigned to a test, and the runner fails if the list changes.
  - The quality-breach control stays a todo for task 093.
- **Accessibility:** axe and layout are clean on the staff v5 lab (11 views) and the Business Planning Lab on a commercial plan, at four widths.
- **PR:** the release is on PR 311 (opened 2026-12-11) rather than a new draft PR.
- **Verification notes:** `notes/verification.md`, with three open points for Ralph:
  - assumption set versions could be replaced by re-uploading the same version (Ralph chose to lock them, 2026-12-11; done);
  - what the investor lab receives from the approved set;
  - Lighthouse performance on the preview.
