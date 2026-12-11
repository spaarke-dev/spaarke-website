# Task 085: Commercial assumptions in the Lab

**Phase:** 5D, BP-01 commercial mode
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 083
**Tags:** react, tailwind, accessibility

## Goal

Staff edit the fee bridge, cost lines and billing terms in the Business Planning Lab (FR-78).

## Steps

1. Assumptions: an editable fee bridge (base, options, included and excess volume, dedicated capacity, credits), cost lines, billing terms; VCP shown as analysis.
2. Funding: the mode switch and the shared seed.
3. Validation beside each field; illustrative flags block approval until resolved.
4. Playwright and axe at four widths.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/plan/assumptions/`
- `src/components/plan/funding/`

## Acceptance Criteria

- [ ] Every input shows its source and change state.
- [ ] Axe clean at four widths.
- [ ] Approval is blocked while material inputs are flagged illustrative.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
