# Task 071: Fixture runner, private and synthetic

**Phase:** 5A, Contract and fixtures
**Status:** done (2026-12-11)
**Estimated:** 1 day
**Dependencies:** 070
**Tags:** testing

## Goal

The acceptance fixtures run: privately against the package, and as synthetic equivalents in git (FR-82, NFR-52).

## Steps

1. Write a private fixture loader reading `COMMERCIAL_V2_PACKAGE` (the archived package folder); skip with a reason when unset.
2. Encode contract section 7 fixtures 1 to 7 as private expectations, reading values from the package, never from git.
3. Port the six sensitivity script cases to private expectations (60 months, the six numeric outputs per month) by running the script locally into a private JSON file; the repository holds the comparison code only.
4. Write synthetic equivalents (different numbers, same behaviors) in `src/lib/scenario/commercial/fixtures.ts`.
5. Extend the `engagement:check` private-value scan with `PLAN_PRIVATE_SOURCE` pointing at the new package; confirm a clean scan.
6. Add the commercial tests to `npm run test:scenario`.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/private-fixtures.test.ts`
- `src/lib/scenario/commercial/fixtures.ts`
- `scripts/check-engagement.mts`

## Acceptance Criteria

- [x] Without the package, the private tests skip and say why.
- [x] The private-value scan reports no package value in git.
- [x] Synthetic fixtures cover every section 7 behavior.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Private expectations** (outside git, in the BP-02 private folder under `fixtures/`):
  - `generate.py` runs the package's own sensitivity script for the six cases and the assurance proxy (60 months each), writing `script-cases.json`;
  - it also transcribes the calculation contract's section 7 fixtures into `contract-fixtures.json`;
  - it prints counts only.
  - The script output agrees with the contract's fixture 1 figures.
- **Runner** (`src/lib/scenario/commercial/private-fixtures.test.ts`): reads `COMMERCIAL_V2_PACKAGE` (the private BP-02 folder) and skips with a reason when it is unset. A failure names the case and measure, never a value.
  - Runs now: both legacy script cases reproduce on investor-v4 within 1e-7 K, every month and every measure, and contract fixture 1 reproduces.
  - The v5 script cases are wired to the investor-v5 module and report as a todo until task 076 creates it.
  - Contract fixtures 2 to 7 report as todos naming their tasks (072 to 093); each task adds its assertions there.
- **Synthetic fixtures** (`fixtures.ts`):
  - the v4 fixture as the conversion must produce it;
  - a v5-native premium scenario with a fixed seed, and a catalogue-priced variant;
  - one behavior fixture per contract fixture, with invented numbers, each naming its task.
  - `fixtures.test.ts` re-derives every expected value by hand arithmetic.
- **Scan:** `engagement:check` reads `COMMERCIAL_V2_PACKAGE` too (json, ts, js, md, py, csv). 1,763 distinctive values from 18 private files, none in git. Synthetic values that happened to equal round package figures were changed.
- **Results:**
  - `test:scenario` now globs `commercial/*.test.ts`: 61 pass, 12 skip without the package;
  - with the package: 2 pass, 7 todo;
  - `engagement:check`: 97 checks;
  - tsc clean.
