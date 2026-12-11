# Task 046: Working capital, capex and tax

**Phase:** 4B - Operating schedules
**Status:** done (2026-12-10)
**Estimated:** 1 to 2 days
**Dependencies:** 043
**Tags:** typescript

## Goal

AR, AP, capex with depreciation and a simple group tax schedule (FR-54).

## Steps

1. AR from collection lag on billed revenue (billed equals earned in this phase); AP from payment lags on nonpayroll and delivery costs; payroll paid in month; other working capital as an input.
2. Capex events with in-service month and straight-line life; nothing capitalized without an approved policy flag.
3. Tax: rate, loss carryforward on or off, payment schedule; off by default, with the exclusions listed on the result.
4. Validation: finite, nonnegative where required; events past month 60 flagged.
5. Tests for each schedule's roll-forward.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/plan/working-capital.ts`
- `src/lib/plan/capex.ts`
- `src/lib/plan/tax.ts`
- tests beside them

## Acceptance Criteria

- [x] Opening plus movements equals closing for AR, AP, fixed assets and tax payable, every month.
- [x] Tax off by default and shown as unresolved.

## Notes

Spec: `projects/business-planning-lab/spec.md`. No plan figures, salaries or reference values in git, logs or telemetry; the synthetic fixture only in tests.

## Outcome (2026-12-10)

- **Working capital** (`src/lib/plan/working-capital.ts`):
  - Every cost line is turned into cash after its own payment lag, or its class lag: delivery, launch or nonpayroll. Payroll and burden are paid in month.
  - Accounts payable is cost incurred less paid. Other working capital is funded at launch and stays a permanent asset unless released on a schedule.
  - Opening receivables are collected, and opening payables paid, in month 1. Other assets and liabilities are carried.
- **Capex** (`capex.ts`): nothing is included without an approved policy (with a warning). Each event is paid in its purchase month and depreciated straight-line from service over its life. Gross cost and accumulated depreciation include the openings, and opening assets carry a "not depreciated" warning.
- **Tax** (`tax.ts`):
  - Off by default, with the exclusions stated, and an "unreviewed" warning until finance reviews it.
  - When on: pre-tax income from every earlier schedule; year-to-date accrual after losses carried forward (or none); payment of the prior month's payable in the plan's payment months; opening payable paid in month 1.
- **Contract changes:**
  - The empty `launch` schedule id is dropped (launch costs are the operating schedule's).
  - Line values are positive in the account's direction, and negative reverses them.
  - Each opening balance belongs to the schedule that moves it. Cash and retained earnings are the statement engine's.
  - `lines.ts` holds the shared helpers.
- **Tests** (`wc-capex-tax.test.ts`, 7): payment with and without lags; payables roll forward; payroll in month; other working capital and its release; openings; capex policy, cash and depreciation; tax off; tax accrual, carryforward and payment months.
