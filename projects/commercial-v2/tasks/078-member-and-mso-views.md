# Task 078: Member economics and Firm-MSO views

**Phase:** 5C, Investor lab
**Status:** done (2026-12-11)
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

- [x] Views render at 1440, 1024, 768 and 390 px, axe clean.
- [x] No fee decline appears in v5 views.
- [x] VCP is never shown as revenue.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **Views** (`views-v5.ts`): the same eleven ids and four groups as v4, so links and saved views carry over; the assumptions are the v5 ones.
- **Member economics** (`ResultsV5.tsx`):
  - the Capability Dividend leads, labeled as analysis;
  - the contracted fee; the Value Capture Premium (VCP) as a labeled analytical line in dollars and percent (spec default), never revenue;
  - the fee bridge table (baseline, base, options, expected overage, dedicated capacity, reimbursables, credits, contracted fee, VCP);
  - the member P&L before and with MLO, and five years.
- **Firm-MSO economics:** the contracted fee, flat unless escalated; cost by line (personnel, technology, other, dedicated, assurance and minimum); derived margin; the cost classification note.
- **Portfolio, acquisition, scale and capacity:** on explicit cost and the contracted fee. Workflow and the central budget render the v4 view unchanged (they read only kept inputs).

- **Lab:** `InvestorLab` takes `edition="v5"`. One set of chrome, two editions: the edition picks the engine, views, results and integer keys. v4 callers are unchanged. The guided walkthrough explains v4 assumptions, so it is hidden on v5 until release 2.
- **Staff preview:** `/admin/campaigns/[slug]/lab?edition=v5` shows the v5 lab on the v5 set, approved or not, opened on the set's default preset. A version switch sits beside the current model (part of task 080).
- **Checks:**
  - all eleven v5 views are axe clean (WCAG 2.1 AA) at 1440, 1024, 768 and 390 px, with no sideways page overflow and no error alerts, on a synthetic set in local storage (Playwright plus the repo's axe-core);
  - `views-v5.test.ts`: v5 keys only, every v5 assumption on some view, no fee decline or discount wording, and VCP and the Capability Dividend labeled as analysis everywhere they appear.
