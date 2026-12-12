# Task 093: Release 2 acceptance

**Phase:** 5E, Release 2
**Status:** completed
**Estimated:** 1 day
**Dependencies:** 092
**Tags:** testing

## Goal

Release 2 is verified and on a PR preview.

## Steps

1. Contract fixtures 4, 5 and 7, synthetic and private.
2. engagement:check, all suites and a webpack build.
3. Draft PR to main; preview checks.
4. Update TASK-INDEX.md.

## Expected Outputs

- `projects/commercial-v2/notes/verification.md`

## Acceptance Criteria

- [x] All suites pass.
- [x] Fixture 7 approval blocks verified.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Quality gate:** the last fixture 7 control is built. A service quality or attorney-burden breach withholds any positive savings claim (`claimableSavings`). In the Business Planning Lab it is a flag in "Readiness and capacity", and a plan that projects savings under a breach cannot be approved. The plan's ledger table says when a claim is withheld.
- **Fixtures:** 4, 5 and 7 pass in the private runner with no todo left.
- **Checks:** test:plan 151, test:scenario 161, test:services 46, the engagement check 103, and the webpack build.
- **Preview:** step 3's draft PR already exists as PR 311, which carries release 1 and 2 to the preview. Merging waits for Ralph.
- **Records:** `notes/verification.md` has the release 2 table.
