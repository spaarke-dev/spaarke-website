/**
 * Group income tax (BP-01 FR-54, task 046): a simple planning assumption,
 * off by default until finance approves it.
 *
 * Taxable income is pre-tax income from every earlier schedule (revenue less
 * delivery, central, launch, depreciation and interest). Each plan year, tax
 * accrues month by month on the year-to-date taxable income after any loss
 * carried forward from earlier years (or none, if carryforward is off), so a
 * later loss in the same year reverses part of an earlier accrual. Accrued
 * tax is paid in the plan's payment months (months of the plan year): the
 * payable at the end of the month before is settled. There is no deferred
 * or entity-level tax. Opening tax payable is paid in month 1.
 */

import { earlier, signOf, sumAccount } from "./lines";
import { ACCOUNTS, emptySeries, type AccountId, type PlanInputs, type PlanningWarning, type ScheduleContext, type ScheduleResult, type Series } from "./types";

const PRE_TAX: AccountId[] = ACCOUNTS.filter((a) => a.statement === "pl" && !("subtotal" in a) && a.id !== "pl.tax").map((a) => a.id);

/** Pre-tax income by month from the results so far. */
export function preTaxIncome(ctx: Pick<ScheduleContext, "results">): Series {
  const results = earlier(ctx);
  const out = emptySeries();
  for (const account of PRE_TAX) sumAccount(results, account).forEach((v, i) => (out[i] += signOf(account) * v));
  return out;
}

export function taxSchedule(inputs: PlanInputs, ctx: Pick<ScheduleContext, "results">): ScheduleResult {
  const t = inputs.tax;
  const openingPayable = inputs.openingBalances?.taxPayable ?? 0;
  const warnings: PlanningWarning[] = [];
  const provision = emptySeries();
  const payments = emptySeries();
  const payable = emptySeries();

  if (!t.enabled) {
    warnings.push({ code: "tax.off", message: "No income tax is modeled. Net income is before tax, and no deferred or entity-level tax is included." });
    if (openingPayable) payments[0] = openingPayable;
    payable.fill(0);
  } else {
    const income = preTaxIncome(ctx);
    let losses = 0;
    let balance = openingPayable;
    for (let y = 0; y < 5; y++) {
      let ytd = 0;
      let booked = 0;
      for (let i = y * 12; i < y * 12 + 12; i++) {
        const monthOfYear = (i % 12) + 1;
        if (i === 0 && openingPayable) {
          payments[0] += openingPayable;
          balance -= openingPayable;
        } else if (t.paymentMonths.includes(monthOfYear) && balance > 0) {
          payments[i] += balance;
          balance = 0;
        }
        ytd += income[i];
        const taxable = Math.max(0, ytd - (t.lossCarryforward ? losses : 0));
        const due = (taxable * t.ratePct) / 100;
        provision[i] = due - booked;
        booked = due;
        balance += provision[i];
        payable[i] = balance;
      }
      // Carry the year's result: a loss adds to the pool; a profit uses it up.
      if (t.lossCarryforward) losses = Math.max(0, losses - ytd);
    }
    if (payable.some((v) => v < -1e-9)) warnings.push({ code: "tax.receivable", message: "Tax paid exceeds tax due in some months; the plan shows a tax receivable as negative tax payable." });
  }
  if (!t.reviewed) warnings.push({ code: "tax.unreviewed", message: "The tax approach has not been reviewed by finance; approval needs it." });
  return {
    schedule: "tax",
    lines: [
      { id: "tax-provision", label: "Income tax", account: "pl.tax", values: provision, source: { kind: "input", path: "tax" } },
      { id: "tax-paid", label: "Tax paid", account: "cf.tax", values: payments, source: { kind: "schedule", path: "tax.payments" } },
    ],
    balances: [{ id: "tax-payable", label: "Accrued tax", account: "bs.taxPayable", values: payable, source: { kind: "schedule", path: "tax.payable" } }],
    warnings,
  };
}
