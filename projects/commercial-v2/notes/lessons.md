# Phase 5 lessons (BP-02 commercial-v2)

Written at wrap-up on 2026-12-11, after the Phase 5 build and before Ralph's end-to-end review.

## What worked

- **A new engine version beside the frozen one.** Keeping `investor-v4` untouched and building `investor-v5` beside it meant every v4 test and the private parity run stayed a fixed reference. Running v5 in its legacy configuration against v4 caught kernel drift early.
- **One contract, written first.** The calculation contract (C1 to C9) and the private fixtures came before any code. Each later task added its fixture assertions to the private runner, and the fixture 7 mapping test fails if the private list of controls changes, so no control goes unassigned.
- **Deriving release 2 from existing inputs.** Building the delivery service from the readiness and retirement lags kept every release 1 figure the same, while the gates, the capacity block and the ledger became visible and testable. Real service records can replace the derived one later without a schema change.
- **One source for screen and export.** The plan's assurance and ledger figures come from `src/lib/plan/assurance.ts`, which the Operating plan, the report tables and the workbook all read, so the exports cannot drift from the screen.

## What to do differently

- **Lock assumption set versions from the start.** Uploads could overwrite a version until task 087. Versions are now write-once, and approving a set needs a new version string.
- **Never run the engagement check beside a build.** Contention once made the market share check report "unavailable". Run the check alone, in the background, and log to the scratchpad.
- **Keep a private-value scan script in the toolkit.** The scan was rewritten at wrap-up. Round five-digit numbers, such as slider limits, match coincidentally, so a hit needs its masked context checked before it is called a leak.
- **Merge main in, never rebase.** A merge to main during the PR (PR 310) broke the branch's types. Merging main into the branch and fixing it there kept the PR history readable.

## Still open (Ralph's gates)

- Approve a v5 assumption set for investors, under a new version string, with the personnel cost confirmed and the illustrative flag cleared.
- Confirm that the investor lab may receive the set's per-Firm-MSO delivery cost lines.
- Approve the v5 walkthrough, the AI wording and the productivity ledger text.
- The BP-01 review gates, and Lighthouse on the signed-in lab pages.
