# Business Planning Lab: Phase 4 verification

Task 069, 2026-12-10. For each requirement: what the automated checks and the
local runs prove, and what is left for Ralph. Every figure in the local runs
comes from the synthetic fixture or the synthetic plans on Azurite; no plan,
salary or reference value appears here.

**Checks used**

| Check | Result on 2026-12-10 |
|---|---|
| `npm run engagement:check`, storage on Azurite | 96 checks pass (27 without storage) |
| `npm run test:plan` | 123 pass, 9 skipped (store tests skip without storage; 6 pass on Azurite) |
| `npm run test:scenario` | 53 pass, 3 skipped |
| Private parity (`PLAN_REFERENCE_PACKAGE`) | 5 pass |
| Private-value scan (`PLAN_REFERENCE_PACKAGE`, `PLAN_PRIVATE_SOURCE`) | 51 values, 1,789 tracked files, none found |
| `next build --webpack` | passes |
| Playwright with axe-core (WCAG 2.1 A and AA, best practice): list, every view and sub-view, Compare panel and printable report at 1440, 1024, 768 and 390 px | 64 runs, no violations, no page overflow |

Playwright is borrowed from `C:\code_files\spaarke\node_modules\playwright`.
axe-core is already in this repository's `node_modules`, so no package was
added. The audit script stayed in a scratch folder. It is a stand-in for
Lighthouse's accessibility audit, which runs on axe-core too.

## Requirements

| Requirement | Proven by | Left for Ralph |
|---|---|---|
| FR-50 Locked reference | Parity within 1e-6 K with the private package, and a clear skip without it (042). A second upload is refused. The private-value scan finds no reference value in git (061). | Upload the reference to production storage. |
| FR-51 Management plans | Clones from the approved set, the reference and another plan (043). Seeded presets map the lab's Conservative and Accelerated (seed tests). Approved plans and the reference cannot be overwritten. Financing is labeled proposed. | |
| FR-52 Cohort revenue | No-override output equals `network()` (041, 044). Recognized and collected revenue differ by the lag. Signed value is labeled "not ARR". | |
| FR-53 Workforce and budget | Base salary and burden adjust independently. Legacy aggregate mode equals `central()` by year. One budget mode at a time (045). | |
| FR-54 Working capital, capex, tax | Roll-forwards hold every month. Tax is off by default and shown as unresolved (046). | |
| FR-55 Financing | Only included events enter cash. There is no plug or overdraft account. The dilution calculator is unchanged (047). A shortfall blocks approval without a corrective plan (059). | |
| FR-56 Three statements | The balance, cash and direct-versus-indirect checks pass every month for the fixture and 1,000 variations. EBITDA reconciles (048). | |
| FR-57 Funding and sensitivities | Every measure has a test. Moving launches later moves the trough later, and moving funding later moves the first breach earlier (049). Sensitivities refuse a different engine version. | |
| FR-58 Reports and exports | CSV, XLSX and PDF equal the result object (056 to 058). The XLSX opens without repair, has 15 sheets including Checks, and says it is values only. Every PDF page was inspected. | |
| FR-59 Persistence, review, approval | A stale save is 409 naming the latest version (043, 061). Since 069, the Lab offers "Compare with version N" and "Save my changes as a new plan", both tried in the Lab. Another admin's approval is 403; a blocked approval is 409 with reasons. The audit holds no figures (059, 061). | Set `PLAN_APPROVERS` in production; approve a plan in the Lab. |
| FR-60 Investor publication | Only allowlisted fields pass. Publishing is locked (423). No investor route reads plans (060, 061). | Approve the publication contract before it unlocks. |
| FR-61 Planning experience | All views, the header actions and the period toggles. Sticky grid headers and first column. A table beside every chart. Confirmation on reset, removal and leaving unsaved. Four widths with no page overflow; axe clean (069). | Lighthouse performance on the PR preview. |
| NFR-42 Confidentiality | Every plan route refuses signed-out (401) and investor, member or no-role sessions (403). An admin without the investor role gets 404. Pages gate before reading. The private-value scan is clean (061). | |
| NFR-43 Layout | Four widths, axe clean, only financial tables scroll sideways, and read-only scroll regions are keyboard focusable (069). | |

## Success criteria

1. **Build and approve without a workbook.** A synthetic plan was built, submitted and approved in the Lab by the dev approver (059). **Ralph's gate:** approve a real plan in production.
2. **Legacy figures exactly.** Private parity, 5 pass.
3. **Every line reconciles.** Monthly checks across 1,000 variations; the XLSX Checks sheet has no failures (057).
4. **Timing shows liquidity.** The funding tests move launches and a funding event and compare trough and breach (049).
5. **Complete exports.** CSV, XLSX and PDF match the result object; every PDF page was inspected (056 to 058).
6. **Existing labs unchanged.** The scenario tests, `engagement:check` and the build pass. Shared changes are behavior-neutral: the JSON packing helpers moved to `lib/scenario/pack.ts` (061), and chart titles in the investor lab stay H4 (069).
7. **Isolation.** 401 or 403 on every plan route for signed-out and investor sessions; no approval while checks fail (061).

## Open items

- **Hydration warning.** In development, the chart IDs from React's `useId` differ between the server and the browser on the plan page, so the dev overlay reports one issue. The SVG and its title keep the server IDs, so the chart is still labeled. The root cause is not found yet; it was already open before 069.
- **Lighthouse performance and best practices** need the PR preview. The page is behind admin sign-in, so Lighthouse runs from a signed-in browser.
