/**
 * The central expense schedule (BP-01 FR-53, task 045): nonpayroll lines,
 * the unallocated growth line and the reference adjustment, or the legacy
 * aggregate budget, by the plan's budget mode. Exactly one mode is active:
 *
 * - legacy-aggregate: the investor engine's central budget, month by month as
 *   `network()` charges it (its capacity switch included), as one line.
 * - detailed: positions (workforce schedule) plus these lines. Years 3 to 5
 *   carry an unallocated growth line: the Year 2 detailed total grown at the
 *   plan's rate, less what roles and lines already cover, never below zero.
 * - stepped-capacity: the legacy budget for months 1 to 24, then the
 *   capacity policy (base capacity, plus increments as the network grows).
 *   It is a sensitivity, not evidence, and is labeled so.
 */

import { capacity, central, type InvestorInputs } from "@/lib/scenario/investor";
import type { SharedDrivers } from "./types";
import { roleSalary, roleBurdenPct } from "./workforce";
import { emptySeries, HORIZON_MONTHS, type ExpenseLine, type OperatingMonth, type PlanInputs, type PlanningWarning, type ScheduleContext, type ScheduleLine, type ScheduleResult, type Series } from "./types";

const yearOf = (m: number) => Math.floor((m - 1) / 12);

/** An expense line's monthly amounts, 60 months. */
export function expenseValues(e: ExpenseLine): Series {
  const out = emptySeries();
  const last = Math.min(e.endMonth ?? HORIZON_MONTHS, HORIZON_MONTHS);
  for (let m = Math.max(1, e.startMonth); m <= last; m++) {
    if (e.amounts.kind === "monthly") {
      out[m - 1] = e.amounts.values[m - 1];
      continue;
    }
    const byYear = e.amounts.byYear;
    const y = yearOf(m);
    const annual = y < byYear.length ? byYear[y] : byYear[byYear.length - 1] * (1 + e.growth / 100) ** (y - byYear.length + 1);
    out[m - 1] = annual / 12;
  }
  return out;
}

/** The legacy monthly central charge, exactly as network() computes it. */
export function legacyCentral(drivers: SharedDrivers, operating: OperatingMonth[], forceCapacity = false): Series {
  // central() and capacity() read shared keys only; capacity's revenue and gross are not used here.
  const a = drivers as InvestorInputs;
  const bud = central(a);
  return operating.map((o) => {
    const month = o.month;
    const stepped = (forceCapacity || a.capacityMode === 1) && month > 24;
    return (stepped ? Math.max(bud[1].total, capacity(a, o.active, bud[1].total).cost) : bud[yearOf(month)].total) / 12;
  });
}

const sumBy = (s: Series, year: number) => s.slice(year * 12, year * 12 + 12).reduce((x, y) => x + y, 0);

export function expensesSchedule(inputs: PlanInputs, ctx: Pick<ScheduleContext, "drivers" | "operating">): ScheduleResult {
  const budget = inputs.centralBudget;
  const warnings: PlanningWarning[] = [];
  if (budget.mode !== "detailed") {
    const stepped = budget.mode === "stepped-capacity";
    if (stepped) warnings.push({ code: "budget.capacity-policy", message: "The capacity policy sets central cost after month 24. It is a sensitivity, not evidence." });
    const values = legacyCentral(ctx.drivers, ctx.operating, stepped);
    return {
      schedule: "expenses",
      lines: [
        {
          id: stepped ? "central-capacity" : "central-aggregate",
          label: stepped ? "Central budget (capacity policy)" : "Central budget (legacy aggregate)",
          account: "pl.central.aggregate",
          values,
          source: { kind: "input", path: stepped ? "operating.drivers.capacity" : "operating.drivers.direct" },
          dims: { group: "central" },
        },
      ],
      balances: [],
      warnings,
    };
  }

  const lines: ScheduleLine[] = budget.expenses.map((e) => ({
    id: `expense-${e.id}`,
    label: e.label,
    account: "pl.central.nonpayroll",
    values: expenseValues(e),
    source: { kind: "input", path: `centralBudget.expenses.${e.id}` },
    dims: { group: "central", function: e.function },
    paymentLag: e.paymentLag,
  }));

  const adjustment = emptySeries().map((_, i) => budget.referenceAdjustment[yearOf(i + 1)] / 12);
  if (adjustment.some((v) => v !== 0)) {
    lines.push({ id: "reference-adjustment", label: "Reconciliation to the reference budget", account: "pl.central.adjustment", values: adjustment, source: { kind: "input", path: "centralBudget.referenceAdjustment" }, dims: { group: "central" } });
  }

  // Detailed cost by month: roles (salary and burden), expense lines and the adjustment.
  const detailed = emptySeries();
  for (const r of budget.roles) {
    const rate = roleBurdenPct(r, inputs);
    roleSalary(r).forEach((v, i) => (detailed[i] += v * (1 + rate / 100)));
  }
  for (const l of lines) l.values.forEach((v, i) => (detailed[i] += v));

  const growth = emptySeries();
  const year2 = sumBy(detailed, 1);
  for (let y = 2; y < 5; y++) {
    const target = year2 * (1 + budget.unallocatedGrowth / 100) ** (y - 1);
    const gap = Math.max(0, target - sumBy(detailed, y));
    for (let i = y * 12; i < y * 12 + 12; i++) growth[i] = gap / 12;
  }
  if (growth.some((v) => v > 0)) {
    lines.push({ id: "unallocated-growth", label: "Unallocated growth budget", account: "pl.central.growth", values: growth, source: { kind: "input", path: "centralBudget.unallocatedGrowth" }, dims: { group: "central" } });
    warnings.push({ code: "budget.unallocated-growth", message: "Years 3 to 5 include an unallocated growth budget until positions and expense lines are planned for them." });
  }
  return { schedule: "expenses", lines, balances: [], warnings };
}

