# Task 080: Lab wiring: v5 registry, staff-only until approved, premium default

**Phase:** 5C, Investor lab
**Status:** not-started
**Estimated:** 1 day
**Dependencies:** 077, 078, 079
**Tags:** nextjs, typescript

## Goal

The v5 lab is reachable by staff now and by investors once Ralph approves a v5 set, opening on the premium case (FR-75, FR-76).

## Steps

1. Register investor-v5 beside v4 in the engine registry and `engineForProgram`.
2. Staff: the v5 lab on `/admin/campaigns/[slug]/lab`; investors: v4 until an approved v5 set exists, then v5.
3. Open on the premium preset; illustrative labels when the set is not approved.
4. Workflow view stays v4-style, labeled illustrative, until release 2.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/store.ts`
- `src/app/admin/campaigns/[slug]/lab/page.tsx`
- investor workspace lab route

## Acceptance Criteria

- [ ] Investors never see v5 before approval.
- [ ] Staff can open both versions.
- [ ] The premium preset opens by default.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
