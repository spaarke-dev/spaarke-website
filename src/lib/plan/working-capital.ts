/**
 * Working capital (BP-01 FR-54, task 046): turns every cost line into cash
 * and owns payables, other working capital and the opening receivables.
 *
 * - Each cost line from the operating, workforce and expense schedules is
 *   paid after its own payment lag, or its class lag: delivery, launch or
 *   nonpayroll. Payroll and burden are paid in month. What is unpaid at the
 *   end of a month is accounts payable.
 * - Other working capital added at each launch is paid in that month and
 *   stays a permanent asset, unless the plan releases it on a schedule.
 * - Opening receivables are collected and opening payables paid in month 1;
 *   other assets and other liabilities are carried unchanged.
 * Billed equals earned in BP-01: there is no deferred revenue.
 */

import { cumulative, constant, earlier, shift } from "./lines";
import { emptySeries, type AccountId, type PlanInputs, type ScheduleContext, type ScheduleLine, type ScheduleResult, type Series } from "./types";

const COSTS: AccountId[] = [
  "pl.delivery.personnel",
  "pl.delivery.technology",
  "pl.delivery.other",
  "pl.launch",
  "pl.central.aggregate",
  "pl.central.payroll",
  "pl.central.burden",
  "pl.central.nonpayroll",
  "pl.central.growth",
  "pl.central.adjustment",
];

function classLag(account: AccountId, inputs: PlanInputs): number {
  const lag = inputs.workingCapital.payableLag;
  if (account.startsWith("pl.delivery.")) return lag.delivery;
  if (account === "pl.launch") return lag.launch;
  if (account === "pl.central.payroll" || account === "pl.central.burden") return 0;
  return lag.nonpayroll;
}

function cashAccount(account: AccountId): AccountId {
  if (account === "pl.central.payroll" || account === "pl.central.burden") return "cf.payroll";
  if (account === "pl.launch") return "cf.launch";
  return "cf.suppliers";
}

const wcLine = (id: string, label: string, account: AccountId, values: Series, path: string): ScheduleLine => ({ id, label, account, values, source: { kind: "schedule", path } });

export function workingCapitalSchedule(inputs: PlanInputs, ctx: Pick<ScheduleContext, "operating" | "results">): ScheduleResult {
  const opening = inputs.openingBalances;
  const lines: ScheduleLine[] = [];
  const paid: Record<string, Series> = { "cf.payroll": emptySeries(), "cf.launch": emptySeries(), "cf.suppliers": emptySeries() };
  const unpaid = emptySeries();

  for (const l of earlier(ctx).flatMap((r) => r.lines)) {
    if (!COSTS.includes(l.account)) continue;
    const lag = l.paymentLag ?? classLag(l.account, inputs);
    const cash = shift(l.values, lag);
    const target = paid[cashAccount(l.account)];
    cash.forEach((v, i) => (target[i] += v));
    cumulative(l.values).forEach((c, i) => (unpaid[i] += c));
    cumulative(cash).forEach((c, i) => (unpaid[i] -= c));
  }
  lines.push(
    wcLine("payroll-paid", "Payroll and burden paid", "cf.payroll", paid["cf.payroll"], "workingCapital.payroll"),
    wcLine("suppliers-paid", "Delivery and central costs paid", "cf.suppliers", paid["cf.suppliers"], "workingCapital.suppliers"),
    wcLine("launch-paid", "Launch costs paid", "cf.launch", paid["cf.launch"], "workingCapital.launch"),
  );

  // Other working capital: paid at launch; permanent, or released on the plan's schedule.
  const added = ctx.operating.map((o) => o.otherWCAdded);
  const release = inputs.workingCapital.otherWCRelease.mode === "schedule" ? inputs.workingCapital.otherWCRelease.months : emptySeries();
  lines.push(wcLine("other-wc-added", "Other working capital funded", "cf.launch", added, "operating.otherWCAdded"));
  if (release.some((v) => v !== 0)) lines.push(wcLine("other-wc-released", "Other working capital released", "cf.launch", release.map((v) => -v), "workingCapital.otherWCRelease"));
  const otherWC = cumulative(added.map((v, i) => v - release[i])).map((v) => v + (opening?.otherWC ?? 0));

  const balances: ScheduleLine[] = [
    wcLine("ap", "Accounts payable", "bs.ap", unpaid, "workingCapital.ap"),
    wcLine("other-wc", "Other working capital", "bs.otherWC", otherWC, "workingCapital.otherWC"),
  ];
  const warnings = [];
  if (otherWC.some((v) => v < -1e-9)) warnings.push({ code: "wc.release-exceeds", message: "More other working capital is released than was funded." });

  if (opening) {
    const first = (v: number) => emptySeries().map((_, i) => (i === 0 ? v : 0));
    if (opening.ar) lines.push(wcLine("opening-ar", "Opening receivables collected", "cf.receipts", first(opening.ar), "openingBalances.ar"));
    if (opening.ap) lines.push(wcLine("opening-ap", "Opening payables paid", "cf.suppliers", first(opening.ap), "openingBalances.ap"));
    balances.push(
      wcLine("opening-ar", "Opening receivables", "bs.ar", emptySeries(), "openingBalances.ar"),
      wcLine("other-assets", "Other assets", "bs.otherAssets", constant(opening.otherAssets), "openingBalances.otherAssets"),
      wcLine("other-liabilities", "Other liabilities", "bs.otherLiabilities", constant(opening.otherLiabilities), "openingBalances.otherLiabilities"),
    );
  }
  return { schedule: "workingCapital", lines, balances, warnings };
}
