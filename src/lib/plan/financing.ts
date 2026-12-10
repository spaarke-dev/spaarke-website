/**
 * Financing and book equity (BP-01 FR-55, task 047). Only included funding
 * events enter cash; nothing is plugged. A month whose closing cash falls
 * below zero is a funding shortfall the statement engine reports, never an
 * overdraft line.
 *
 * - Equity: proceeds in the event month. Issuance costs are paid then too and
 *   reduce paid-in capital, or are expensed below EBIT when the plan's policy
 *   says so.
 * - Debt: drawn in the event month. Its issuance costs are expensed as debt
 *   fees when drawn. Interest accrues each month on the balance at the end of
 *   the month before, at the event's rate, and is paid after its interest
 *   lag. Repayments follow the event's schedule, capped at what is still
 *   owed. Opening debt has no terms here: it is carried, with a warning.
 * - Distributions are paid in their months; the statement engine takes them
 *   out of retained earnings.
 * Opening accrued interest is paid in month 1; opening paid-in capital is
 * carried.
 */

import { cumulative } from "./lines";
import { emptySeries, HORIZON_MONTHS, type AccountId, type FundingEvent, type PlanInputs, type PlanningWarning, type ScheduleLine, type ScheduleResult, type Series } from "./types";

const at = (month: number, v: number): Series => {
  const s = emptySeries();
  if (month >= 1 && month <= HORIZON_MONTHS) s[month - 1] = v;
  return s;
};
const ln = (id: string, label: string, account: AccountId, values: Series, path: string): ScheduleLine => ({ id, label, account, values, source: { kind: "input", path }, dims: { group: "financing" } });

/** A debt event's draw, repayments (capped at the balance), balance, interest accrued and interest paid. */
export function debtSchedule(e: FundingEvent) {
  const draw = at(e.month, e.proceeds);
  const scheduled = emptySeries();
  for (const r of e.repayments ?? []) if (r.month <= HORIZON_MONTHS) scheduled[r.month - 1] += r.amount;
  const repaid = emptySeries();
  const balance = emptySeries();
  const accrued = emptySeries();
  let owed = 0;
  for (let i = 0; i < HORIZON_MONTHS; i++) {
    accrued[i] = (owed * (e.ratePct ?? 0)) / 100 / 12;
    owed += draw[i];
    repaid[i] = Math.min(scheduled[i], owed);
    owed -= repaid[i];
    balance[i] = owed;
  }
  const lag = e.interestLag ?? 0;
  const paid = emptySeries();
  for (let i = 0; i + lag < HORIZON_MONTHS; i++) paid[i + lag] = accrued[i];
  return { draw, repaid, balance, accrued, paid, capped: scheduled.some((v, i) => v > repaid[i] + 1e-9) };
}

export function financingSchedule(inputs: PlanInputs): ScheduleResult {
  const { events, distributions } = inputs.financing;
  const opening = inputs.openingBalances;
  const expense = inputs.policies.issuanceCosts === "expense";
  const lines: ScheduleLine[] = [];
  const warnings: PlanningWarning[] = [];
  const paidIn = emptySeries();
  const debt = emptySeries().map(() => opening?.debt ?? 0);
  const interestPayable = emptySeries();

  for (const e of events) {
    if (!e.included) continue;
    if (e.month > HORIZON_MONTHS) {
      warnings.push({ code: "financing.beyond-horizon", message: "A funding event falls after month 60.", months: [e.month] });
      continue;
    }
    const path = `financing.events.${e.id}`;
    if (e.status === "proposed") warnings.push({ code: "financing.proposed", message: `"${e.label}" is proposed, not committed.`, months: [e.month] });
    const costs = at(e.month, e.issuanceCosts);
    if (e.instrument === "equity") {
      lines.push(ln(`equity-${e.id}`, e.label, "cf.equity", at(e.month, e.proceeds), path));
      if (e.issuanceCosts) {
        lines.push(ln(`issuance-${e.id}`, `${e.label}: issuance costs`, "cf.issuanceCosts", costs, path));
        if (expense) lines.push({ ...ln(`issuance-expense-${e.id}`, `${e.label}: issuance costs`, "pl.issuance", costs, "policies.issuanceCosts"), paidInFinancing: true });
      }
      const added = e.proceeds - (expense ? 0 : e.issuanceCosts);
      for (let i = e.month - 1; i < HORIZON_MONTHS; i++) paidIn[i] += added;
      continue;
    }
    const d = debtSchedule(e);
    if (d.capped) warnings.push({ code: "financing.repayment-capped", message: `Repayments on "${e.label}" are capped at the balance owed.` });
    lines.push(ln(`draw-${e.id}`, e.label, "cf.debtDraw", d.draw, path), ln(`repay-${e.id}`, `${e.label}: repayment`, "cf.debtRepay", d.repaid, path));
    if (d.accrued.some((v) => v)) {
      lines.push(ln(`interest-${e.id}`, `${e.label}: interest`, "pl.interest", d.accrued, path), ln(`interest-paid-${e.id}`, `${e.label}: interest paid`, "cf.interest", d.paid, path));
    }
    if (e.issuanceCosts) {
      lines.push({ ...ln(`debt-fees-${e.id}`, `${e.label}: fees`, "pl.interest", costs, path), paidInFinancing: true }, ln(`debt-fees-paid-${e.id}`, `${e.label}: fees`, "cf.issuanceCosts", costs, path));
    }
    d.balance.forEach((v, i) => (debt[i] += v));
    cumulative(d.accrued.map((v, i) => v - d.paid[i])).forEach((v, i) => (interestPayable[i] += v));
  }

  const dist = emptySeries();
  for (const x of distributions) if (x.month <= HORIZON_MONTHS) dist[x.month - 1] += x.amount;
  if (dist.some((v) => v)) lines.push(ln("distributions", "Distributions", "cf.distributions", dist, "financing.distributions"));

  if (opening?.interestPayable) lines.push(ln("opening-interest", "Opening accrued interest paid", "cf.interest", at(1, opening.interestPayable), "openingBalances.interestPayable"));
  if (opening?.debt) warnings.push({ code: "financing.opening-debt", message: "Opening debt has no rate or repayment terms in the plan; it is carried unchanged." });
  const excluded = events.filter((e) => !e.included).length;
  if (excluded) warnings.push({ code: "financing.excluded", message: `${excluded} funding event${excluded === 1 ? " is" : "s are"} recorded but not included in cash.` });

  return {
    schedule: "financing",
    lines,
    balances: [
      ln("paid-in", "Paid-in capital", "bs.paidIn", paidIn.map((v) => v + (opening?.paidIn ?? 0)), "financing.paidIn"),
      ln("debt", "Debt", "bs.debt", debt, "financing.debt"),
      ln("interest-payable", "Accrued interest", "bs.interestPayable", interestPayable, "financing.interestPayable"),
    ],
    warnings,
  };
}
