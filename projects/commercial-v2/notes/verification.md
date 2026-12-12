# Commercial v2: release 1 verification

Task 087, 2026-12-11. For each release 1 requirement: what the automated
checks and the local runs prove, and what is left for Ralph. Every figure in
the local runs comes from the synthetic fixtures or the synthetic plans and
sets on Azurite. No price, cost, seed amount or plan figure appears here.

Release 1 is FR-70 to FR-78, FR-81 and FR-82. The Managed Capability
Assurance engine (FR-79) and the productivity ledger (FR-80) are release 2,
tasks 090 to 093.

**Checks used**

| Check | Result on 2026-12-11 |
|---|---|
| `scripts/check-engagement.mts`, storage on Azurite, private packages set | 103 checks pass |
| `npm run test:plan`, private package set | 149 pass, 6 skipped (store tests skip without storage) |
| `src/lib/plan/store.test.ts` on Azurite | 6 pass |
| `npm run test:scenario`, private packages set | 142 pass, 3 todo (tasks 090, 091, 093) |
| `npm run test:services` | 46 pass |
| Private fixtures (`COMMERCIAL_V2_PACKAGE`) | 8 pass; 3 todo for tasks 090, 091 and 093 |
| Private-value scan over the reference, the plan sources and the commercial package | 1,764 values, 1,898 tracked files, none found |
| `next build --webpack` | passes |
| Playwright with axe-core, staff v5 lab: 11 views at 1440, 1024, 768 and 390 px | 44 runs, no violations, no overflow, no alerts |
| Playwright with axe-core, Business Planning Lab on a commercial plan: list, every view and sub-view, Compare panel and printable report at four widths | 64 runs, no violations, no page overflow |

Playwright is borrowed from `C:\code_files\spaarke\node_modules\playwright`
and axe-core is in this repository's `node_modules`; no package was added.
The audit scripts stayed in a scratch folder. Lighthouse is not installed;
axe-core is the engine of its accessibility audit, so the runs above stand in
for that part. Lighthouse performance on the PR preview is left for Ralph.

## Requirements

| Requirement | Proven by | Left for Ralph |
|---|---|---|
| FR-70 Versioned engine | investor-v4 is unchanged, with legacy parity over 5,000 scenarios (074). v5 results carry their engine stamp (076). | |
| FR-71 Fee provider | Fee bridge, VCP and catalog components against private contract fixture 2 (072). VCP is never revenue (fixture 3). | |
| FR-72 Delivery cost | Cost by line never reads price; dedicated cost is added once (073, fixture 2). | |
| FR-73 Cohort kernel | One kernel for v4 and v5 (074). Billing by component with contract assets and liabilities matches private fixture 6 (075). | |
| FR-74 Funding modes | Fixed seed and auto-sized, sensitivities and sustainability (076). The v5 script cases reproduce within 1e-7 K. | |
| FR-75 Investor lab views | 11 v5 views, axe clean at four widths (078, 079, 087). | Review the v5 walkthrough and AI wording. |
| FR-76 v5 assumption set | An unapproved set is never served, a crafted request never reaches it, and an approved set is served; a newer unapproved set withdraws v5 again (077, 082, engagement check). | Approve inv-1's v5 set: reconciled, approvedAt, illustrative inputs cleared. |
| FR-77 Scenario conversion | Saved v4 scenarios convert beside the originals and a rerun writes nothing (081, engagement check). Production converted on Ralph's go-ahead. | |
| FR-78 BP-01 commercial mode | Only an approved v5 set seeds a commercial plan (083). Statements balance with contract balances every month, for 1,000 variations and every private set and preset (084). Commercial assumptions, illustrative flags and the funding choice (085). Exports carry the commercial tables, tie to the result, and the publication allowlist carries v5 ratios only, still locked (086, engagement check). | Approve a commercial plan in the Lab once the set is approved. |
| FR-81 Downstream bindings | The assistant runs v5 levers on a copy and holds changes for v5 only; the routes take the served engine (082). The investor thesis tiles read the served lab (PR 311). | |
| FR-82 Fixtures | Synthetic fixtures in git; private fixtures only through `COMMERCIAL_V2_PACKAGE`; failures name the case, never a value (071). | |

## Contract fixture 7, approval controls

| Control | Proven by |
|---|---|
| A quality or attorney-burden breach blocks claimed savings | A breach withholds a positive savings claim (`productivity.test.ts`, private runner), and a plan that projects savings under a breach cannot be approved (`commercial-ui.test.ts`). |
| Negative cash flags review | A commercial plan without funding in cash shows a shortfall and the liquidity item blocks approval (`plan/commercial.test.ts`). Since PR 311 a gap to the minimum cash balance does too. |
| Missing approved service or cost assumptions flag review | Illustrative inputs block approval (`commercial-ui.test.ts`, `commercial.test.ts`); an unapproved v5 set seeds no plan and is never served (engagement check). |
| Historical snapshots immutable | Plan saves add versions; approved versions and the reference cannot be overwritten (`store.test.ts`). An assumption set version cannot change once uploaded (engagement check). |
| Investor cannot retrieve private costs or records | No investor route or component reads plans (`publication.test.ts`); the publication allowlist carries ratios only. |
| Approval only by an authorized principal | Another admin's approval is 403; a blocked approval is 409 with reasons (engagement check). |
| Reproducible output hash | The same inputs give the same result and hash; a change gives another (`commercial.test.ts`). |

The private runner fails if fixture 7's list changes, so a new control
cannot go unassigned.

## Release 2 (tasks 090 to 093, 2026-12-11)

| Check | Result |
|---|---|
| Contract fixture 4, assurance | Passes in the private runner and in `assurance.test.ts` (synthetic). |
| Contract fixture 5, productivity ledger | Passes in the private runner and in `productivity.test.ts`. |
| Contract fixture 7, approval controls | All seven assigned and proven; no todo remains. |
| test:plan / test:scenario / test:services | 151 / 161 / 46 pass, no todo. |
| Engagement check | 103 checks pass. |
| Axe, four widths | v5 lab 11 views and Business Planning Lab 64 runs, no violations (task 092). |
| Webpack build | Compiles. |

Deriving the service from the lags keeps every release 1 figure the same:
a plan without the capacity record gives the same statements as one with it.

## Open points for Ralph

1. **Assumption set versions are locked (decided 2026-12-11).** Ralph chose
   to lock them: an uploaded version never changes, and approving a set
   takes a new version string (for example `2026-12-11b`). Uploading the same
   set again is accepted and changes nothing, so a failed upload can be
   retried. The engagement check covers both.
2. **What the investor lab receives.** The design contract gives the investor
   lab "approved aggregate inputs". The v5 lab, like v4, runs in the browser
   on the approved set, so the set's per-Firm-MSO delivery cost lines reach
   the investor's browser. Salaries, the central budget by position, plans
   and member data do not. Confirm this matches what you intend to share
   when you approve the v5 set.
3. **Lighthouse performance** on the PR preview, as for BP-01.
