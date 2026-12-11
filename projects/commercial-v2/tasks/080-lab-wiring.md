# Task 080: Lab wiring: v5 registry, staff-only until approved, premium default

**Phase:** 5C, Investor lab
**Status:** done for staff (2026-12-11); investor switch with 081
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

- [x] Investors never see v5 before approval.
- [x] Staff can open both versions.
- [x] The premium preset opens by default.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Staff:** `/admin/campaigns/[slug]/lab` has a version switch. "Commercial v2 (investor-v5)" shows the v5 lab on the campaign's v5 set, approved or not, with every preset, opened on the set's `defaultPreset` (premium) and marked illustrative until approved. The page says whether investors are served the set and lists inputs still flagged illustrative. Nothing saves.
- **Investors:** every investor-facing route (workspace, lab page, chat, assistant tools) still reads only the investor-v4 set. A guard test in `import-graph.test.ts` fails if any of them reads the v5 set or the v5 lab.
- **Decision:** switching investors to v5 needs their saved scenarios converted first, so it lands with task 081 (conversion) and 082 (bindings), through `servedInvestorSet` (task 077) and `presetsFor(set, "investor")`. Until then the approval gate cannot be bypassed even by uploading an approved set.
- **Workflow view:** renders the v4 view unchanged in the v5 lab (it reads only kept inputs) until release 2.
- **Checks:** tsc clean; test:scenario 126 pass, 4 todo; test:plan 126; test:services 46; check-engagement 98; `npm run build` passes after merging main (#305, #306).
