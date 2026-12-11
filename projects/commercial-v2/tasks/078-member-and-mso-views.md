# Task 078: Member economics and Firm-MSO views

**Phase:** 5C, Investor lab
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 076
**Tags:** react, tailwind, accessibility

## Goal

The member view shows the fee bridge and the Capability Dividend; the Firm-MSO view shows a flat fee, independent cost and derived margin (FR-75).

## Steps

1. Member economics: fee bridge against the comparable baseline, Capability Dividend first; VCP as a labeled analytical line, never revenue (spec default).
2. Firm-MSO economics: contracted fee flat unless escalated, independent cost lines, derived margin.
3. No automatic fee decline narrative; "members", never "partners"; "independent" not the default descriptor.
4. Every chart with its table; illustrative labels when not from an approved set.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/components/scenario/investor/` (views and results)

## Acceptance Criteria

- [ ] Views render at 1440, 1024, 768 and 390 px, axe clean.
- [ ] No fee decline appears in v5 views.
- [ ] VCP is never shown as revenue.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
