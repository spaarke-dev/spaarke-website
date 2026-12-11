/**
 * The statement engine (BP-01 FR-56, task 048). It runs the schedules in
 * their fixed order and assembles the monthly P&L, balance sheet and cash
 * flow, direct and indirect, from their lines and balances.
 *
 * Statement values follow the design's sign convention:
 * - P&L: revenue positive; costs positive and subtracted in the subtotals.
 * - Balance sheet: assets, liabilities and equity positive; accumulated
 *   depreciation negative.
 * - Cash flow: inflows positive, outflows negative.
 *
 * The engine computes only the subtotals, cash and retained earnings. Cash is
 * opening cash plus the net change in cash; retained earnings are opening
 * retained earnings plus net income less distributions. Nothing else is
 * added, so a balance sheet that does not balance shows up in the checks and
 * is never plugged. Closing cash below zero is a funding shortfall, reported
 * as a warning.
 */

import { capexSchedule } from "./capex";
import { boundEvents, effectiveCommercial } from "./commercial";
import { runChecks } from "./checks";
import { expensesSchedule } from "./expenses";
import { financingSchedule } from "./financing";
import { cumulative } from "./lines";
import { providerFor, sharedDrivers } from "./network";
import { rollUp } from "./rollup";
import { taxSchedule } from "./tax";
import {
  ACCOUNTS,
  emptySeries,
  HORIZON_MONTHS,
  isCommercial,
  type AccountId,
  type OperatingMonth,
  type OperatingProvider,
  type PlanInputs,
  type PlanningWarning,
  type PlanScenario,
  type ReconciliationCheck,
  type ScheduleContext,
  type ScheduleId,
  type ScheduleResult,
  type Series,
  type StatementPeriod,
} from "./types";
import { workforceSchedule } from "./workforce";
import { workingCapitalSchedule } from "./working-capital";

type Results = Partial<Record<ScheduleId, ScheduleResult>>;

export type ScheduleRun = { drivers: ScheduleContext["drivers"]; operating: OperatingMonth[]; results: Results };

/** Runs every schedule in SCHEDULE_ORDER; each reads only those before it. */
export function runSchedules(inputs: PlanInputs, scenario?: PlanScenario, provider: OperatingProvider = providerFor(inputs)): ScheduleRun {
  const drivers = sharedDrivers(inputs, scenario);
  const op = provider.calculate(inputs, scenario);
  const ctx: ScheduleContext = { drivers, operating: op.months, results: { operating: op.schedule } };
  ctx.results.workforce = workforceSchedule(inputs);
  ctx.results.expenses = expensesSchedule(inputs, ctx);
  ctx.results.capex = capexSchedule(inputs);
  // The shared seed: a scenario that changes the seed moves the seed event with it (BP-02 task 085).
  ctx.results.financing = financingSchedule(
    isCommercial(inputs) ? { ...inputs, financing: { ...inputs.financing, events: boundEvents(inputs.financing.events, effectiveCommercial(inputs, scenario).commercial.funding) } } : inputs,
  );
  ctx.results.workingCapital = workingCapitalSchedule(inputs, ctx);
  ctx.results.tax = taxSchedule(inputs, ctx);
  return { drivers, operating: op.months, results: ctx.results };
}

const DEF = new Map<string, (typeof ACCOUNTS)[number]>(ACCOUNTS.map((a) => [a.id, a]));
const isSubtotal = (id: AccountId) => "subtotal" in DEF.get(id)!;
const isBridge = (id: AccountId) => "bridge" in DEF.get(id)!;
const signOf = (id: AccountId) => DEF.get(id)!.sign;

const PL = ACCOUNTS.filter((a) => a.statement === "pl").map((a) => a.id);
export const CF_SECTIONS: Record<"cf.operating" | "cf.investing" | "cf.financing", AccountId[]> = {
  "cf.operating": ["cf.receipts", "cf.suppliers", "cf.payroll", "cf.launch", "cf.tax", "cf.interest"],
  "cf.investing": ["cf.capex"],
  "cf.financing": ["cf.equity", "cf.issuanceCosts", "cf.debtDraw", "cf.debtRepay", "cf.distributions"],
};
export const ASSETS: AccountId[] = ["bs.cash", "bs.ar", "bs.contractAssets", "bs.otherWC", "bs.fixedGross", "bs.accumDep", "bs.otherAssets"];
export const CLAIMS: AccountId[] = ["bs.ap", "bs.contractLiabilities", "bs.taxPayable", "bs.interestPayable", "bs.debt", "bs.otherLiabilities", "bs.paidIn", "bs.retained"];

export type MonthlyStatements = {
  /** Every account by month, in the statement sign convention. */
  accounts: Record<AccountId, Series>;
  months: StatementPeriod[];
  warnings: PlanningWarning[];
};

/** Assembles the statements from the schedules' lines and balances. */
export function buildStatements(inputs: PlanInputs, results: Results): MonthlyStatements {
  const all = Object.values(results).filter((r): r is ScheduleResult => Boolean(r));
  const acc = Object.fromEntries(ACCOUNTS.map((a) => [a.id, emptySeries()])) as Record<AccountId, Series>;
  const add = (id: AccountId, values: Series, factor: number) => values.forEach((v, i) => (acc[id][i] += v * factor));

  // Posted flows and balances. Postings to subtotals, bridge accounts or the
  // wrong statement are left out here and reported by the checks.
  for (const r of all) {
    for (const l of r.lines) {
      const d = DEF.get(l.account);
      if (!d || isSubtotal(l.account) || isBridge(l.account) || d.statement === "bs") continue;
      add(l.account, l.values, d.statement === "cf" ? d.sign : 1);
    }
    for (const b of r.balances) {
      const d = DEF.get(b.account);
      if (!d || d.statement !== "bs" || isSubtotal(b.account) || b.account === "bs.cash" || b.account === "bs.retained") continue;
      add(b.account, b.values, d.sign);
    }
  }

  // P&L subtotals: everything above them, with each account's sign.
  for (const id of PL) {
    if (!isSubtotal(id)) continue;
    const above = PL.slice(0, PL.indexOf(id)).filter((x) => !isSubtotal(x));
    acc[id] = emptySeries().map((_, i) => above.reduce((s, x) => s + signOf(x) * acc[x][i], 0));
  }

  // Cash flow subtotals, cash and retained earnings.
  for (const [total, parts] of Object.entries(CF_SECTIONS) as [keyof typeof CF_SECTIONS, AccountId[]][]) {
    acc[total] = emptySeries().map((_, i) => parts.reduce((s, x) => s + acc[x][i], 0));
  }
  acc["cf.netChange"] = emptySeries().map((_, i) => acc["cf.operating"][i] + acc["cf.investing"][i] + acc["cf.financing"][i]);
  const opening = inputs.openingBalances;
  acc["bs.cash"] = cumulative(acc["cf.netChange"]).map((v) => v + (opening?.cash ?? 0));
  // cf.distributions is negative (an outflow), so adding it takes distributions out.
  acc["bs.retained"] = cumulative(acc["pl.netIncome"].map((v, i) => v + acc["cf.distributions"][i])).map((v) => v + (opening?.retained ?? 0));
  acc["bs.totalAssets"] = emptySeries().map((_, i) => ASSETS.reduce((s, x) => s + acc[x][i], 0));
  acc["bs.totalLiabilitiesEquity"] = emptySeries().map((_, i) => CLAIMS.reduce((s, x) => s + acc[x][i], 0));

  // The indirect bridge from net income to operating cash.
  const change = (id: AccountId, start: number) => acc[id].map((v, i) => v - (i === 0 ? start : acc[id][i - 1]));
  const fees = emptySeries();
  for (const r of all) for (const l of r.lines) if (l.paidInFinancing) l.values.forEach((v, i) => (fees[i] += v));
  acc["cf.ind.netIncome"] = [...acc["pl.netIncome"]];
  acc["cf.ind.da"] = [...acc["pl.da"]];
  acc["cf.ind.ar"] = change("bs.ar", opening?.ar ?? 0).map((v) => -v);
  // Contract balances open at zero: a plan starts before its first contract.
  acc["cf.ind.contractAssets"] = change("bs.contractAssets", 0).map((v) => -v);
  acc["cf.ind.contractLiabilities"] = change("bs.contractLiabilities", 0);
  acc["cf.ind.otherWC"] = change("bs.otherWC", opening?.otherWC ?? 0).map((v) => -v);
  acc["cf.ind.ap"] = change("bs.ap", opening?.ap ?? 0);
  const tax = change("bs.taxPayable", opening?.taxPayable ?? 0);
  acc["cf.ind.accruals"] = change("bs.interestPayable", opening?.interestPayable ?? 0).map((v, i) => v + tax[i]);
  acc["cf.ind.debtFees"] = fees;
  const BRIDGE: AccountId[] = ["cf.ind.netIncome", "cf.ind.da", "cf.ind.ar", "cf.ind.contractAssets", "cf.ind.contractLiabilities", "cf.ind.otherWC", "cf.ind.ap", "cf.ind.accruals", "cf.ind.debtFees"];
  acc["cf.ind.operating"] = emptySeries().map((_, i) => BRIDGE.reduce((s, x) => s + acc[x][i], 0));

  const months: StatementPeriod[] = Array.from({ length: HORIZON_MONTHS }, (_, i) => ({
    kind: "month",
    index: i + 1,
    firstMonth: i + 1,
    lastMonth: i + 1,
    values: Object.fromEntries(ACCOUNTS.map((a) => [a.id, acc[a.id][i]])) as Record<AccountId, number>,
  }));

  const warnings: PlanningWarning[] = [];
  const short = acc["bs.cash"].flatMap((v, i) => (v < -1e-9 ? [i + 1] : []));
  if (short.length) {
    warnings.push({ code: "funding.shortfall", message: "Closing cash falls below zero: a funding shortfall the plan has not covered. Approval needs it resolved or a documented corrective plan.", months: short });
  }
  if (inputs.policies.revenueBasis === "unresolved") {
    warnings.push({ code: "policy.revenue-basis", message: "Revenue is shown gross. Gross versus net presentation is an open accounting policy." });
  } else if (inputs.policies.revenueBasis === "net") {
    warnings.push({ code: "policy.revenue-net", message: "The net revenue policy is recorded, but the statements show gross amounts until its mapping is approved." });
  }
  return { accounts: acc, months, warnings };
}

export type PlanStatements = ScheduleRun & {
  statements: { months: StatementPeriod[]; quarters: StatementPeriod[]; years: StatementPeriod[] };
  accounts: MonthlyStatements["accounts"];
  checks: ReconciliationCheck[];
  warnings: PlanningWarning[];
};

/** Schedules, the three statements, their roll-ups and checks, and every warning. */
export function calculateStatements(inputs: PlanInputs, scenario?: PlanScenario, provider?: OperatingProvider): PlanStatements {
  const run = runSchedules(inputs, scenario, provider);
  const st = buildStatements(inputs, run.results);
  const checks = runChecks(inputs, run, st);
  const warnings = [...Object.values(run.results).flatMap((r) => r?.warnings ?? []), ...st.warnings];
  for (const c of checks) {
    if (c.status === "fail") warnings.push({ code: `check.${c.id}`, message: `The ${c.id} check fails; the statements are not reliable until it passes.`, months: c.failingMonths });
  }
  return {
    ...run,
    accounts: st.accounts,
    statements: { months: st.months, quarters: rollUp(st.months, "quarter"), years: rollUp(st.months, "year") },
    checks,
    warnings,
  };
}
