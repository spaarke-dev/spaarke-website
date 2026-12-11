# Task 077: v5 assumption set: schema, upload, approval, serving gate

**Phase:** 5C, Investor lab
**Status:** done (2026-12-11)
**Estimated:** 1.5 days
**Dependencies:** 076
**Tags:** typescript, storage

## Goal

A v5 assumption set uploads, validates and is served to investors only once Ralph approves it (FR-76).

## Steps

1. Extend `assumption-sets.ts` for investor-v5: fee components, cost lines, billing terms, funding mode, presets (discount, neutral, premium, premium stress).
2. Presets for investors: default premium and premium stress; staff see all four (spec default, replaceable by Ralph).
3. Approval: a v5 set is served to investors only when reconciled by Ralph; until then investors keep v4.
4. Admin upload path as for v4 sets; a synthetic set for tests.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/assumption-sets.ts`
- `src/lib/scenario/assumption-sets.test.ts`

## Acceptance Criteria

- [x] A v5 set uploads and validates.
- [x] An unapproved v5 set is never served to an investor.
- [x] v4 sets are unchanged.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Set engine** `investor-v5` in `assumption-sets.ts`, stored under `assumptions/investor-v5/`:
  - every v5 input must be present (no silent fallbacks, contract C1) and pass the v5 engine;
  - unknown fields refused;
  - `activationCase` refused (the ramp is an input).
- **Presets:**
  - each may carry `investors: true`;
  - `presetsFor(set, "investor")` returns only those, staff see all;
  - `defaultPreset` must name a preset (the lab opens on it, FR-75).
  - The spec default (investors see premium and premium stress) is a property of the uploaded set, so Ralph can change it without code.
- **Approval:**
  - `illustrative` lists material inputs still to be confirmed;
  - a `reconciled` set needs `approvedAt` and an empty `illustrative`;
  - `approvedAt` is refused on unreconciled sets.
- **Serving gate:** `servedInvestorSet(program)` returns the v5 set only when `isApprovedV5`, otherwise the investor-v4 set. Staff read either with `currentSet`.
- **v4 sets:**
  - parse as before;
  - the three v5 fields are refused on them;
  - `investors` on a v4 preset is refused.
- **Upload:** `npm run engagement:upload -- <program> assumptions <file>` accepts `"engine": "investor-v5"`, with `--check` as before.
- **Tests:**
  - `assumption-sets.test.ts`: 5 tests, synthetic set;
  - `check-engagement.mts`: on Azurite, an unapproved v5 set is never served, investors keep v4, an approved one is served with investor presets only, and the v4 set is unchanged. 98 checks pass.
- The lab and workspace switch to `servedInvestorSet` in task 080.
