# Task 081: Saved scenario conversion

**Phase:** 5C, Investor lab
**Status:** done (2026-12-11), production converted
**Estimated:** 1 day
**Dependencies:** 080
**Tags:** typescript, storage

## Goal

Saved v4 scenarios (work, shared, named) convert to v5 through an explicit mapping; originals stay readable (FR-77).

## Steps

1. Write the v4 to v5 input mapping from the task 070 field map; document each mapped and dropped field.
2. A conversion script over work copies, shared snapshots and named scenarios; reports counts only; repeatable with no further change.
3. Keep the v4 rows; write v5 rows beside them.
4. Run on Azurite with synthetic rows; production run on Ralph's go-ahead.
5. Update TASK-INDEX.md.

## Expected Outputs

- `scripts/convert-scenarios-v5.mts`
- `src/lib/scenario/commercial/convert.ts`
- `src/lib/scenario/commercial/convert.test.ts`

## Acceptance Criteria

- [x] A converted scenario opens on v5.
- [x] Rerunning changes nothing.
- [x] v4 originals still open.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Mapping** (`src/lib/scenario/commercial/convert.ts`): `convertV4Inputs` follows contract C4 exactly.
  - Kept keys are copied; `transferable` and `discount` become the comparable baseline and a negative price adjustment; the margin and shares become explicit cost lines; the portfolio margin becomes segment costs.
  - The fee decline is dropped and returned as `droppedFeeDecline`; new keys take their C4 values, with funding auto-sized as the v4 scenario showed.
- **Store:** `investor-v5` joins the engine ids. Its rows sit beside the investor-v4 rows (`work:<contact>:investor-v5`, `named:<contact>:investor-v5:<id>`, shared scenarios under `convertedSnapId`, the same date order with a suffix fixed by the original id).
- **Script** (`npm run scenarios:convert-v5`, `scripts/convert-scenarios-v5.mts`):
  - a dry run by default; `--write` writes; `--program` limits it to one program;
  - opens each v4 row through the v4 engine over the program's v4 set, converts it, checks it with the v5 engine and writes the v5 row with `convertedFrom`, `convertedFromVersion`, `convertedAt` and `droppedFeeDecline`; shared scenarios get recalculated v5 outputs;
  - never changes a v4 row; skips a row whose v5 copy exists, so a rerun writes nothing;
  - prints counts only.
- **Tests:**
  - `convert.test.ts`: every key set; the C4 arithmetic; with no decline, 500 random scenarios reproduce their v4 network and funding within 1e-6 K; a decline is dropped, never turned into an escalation; the shared id is fixed and keeps the order;
  - `check-engagement.mts` on Azurite: a dry run writes nothing; `--write` converts the working copy, five named and the shared scenarios; they open on v5; the v4 originals still open unchanged; a rerun converts nothing; output shows no values, ids or names. 99 checks pass.
- **Production dry run** (read only, 2026-12-11): 1 working copy, 1 named and 2 shared scenarios would convert, each with a fee decline dropped; none skipped. On Ralph's go-ahead the `--write` run converted all four (2026-12-11); a dry rerun found all four already converted. All four v5 rows open on the v5 set, and all four v4 originals still open on v4.
