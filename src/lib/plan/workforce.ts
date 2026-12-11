/**
 * The central workforce schedule (BP-01 FR-53, task 045). Positions, never
 * named people. Base salary and payroll burden are separate lines, so each
 * can be adjusted on its own (Ralph, 2026-12-10); the burden applies to base
 * salary only, never to marketing or other nonpayroll lines.
 *
 * A role's monthly cost is its annual base salary / 12 x FTE, raised by its
 * annual increase on each anniversary of its start month, for the months it
 * is filled. Payroll and burden are paid in month (payment lag 0).
 */

import { emptySeries, HORIZON_MONTHS, type PlanInputs, type Role, type ScheduleLine, type ScheduleResult, type Series } from "./types";

const lastMonth = (r: Role) => Math.min(r.endMonth ?? HORIZON_MONTHS, HORIZON_MONTHS);

/** A role's monthly base salary, 60 months. */
export function roleSalary(r: Role): Series {
  const out = emptySeries();
  for (let m = Math.max(1, r.startMonth); m <= lastMonth(r); m++) {
    const years = Math.floor((m - r.startMonth) / 12);
    out[m - 1] = ((r.baseSalary * (1 + r.annualIncrease / 100) ** years) / 12) * r.fte;
  }
  return out;
}

export function roleBurdenPct(r: Role, inputs: PlanInputs): number {
  return r.burdenPct ?? inputs.centralBudget.burdenPct;
}

/** Headcount (filled positions) and FTE by month; reported separately. */
export function staffing(roles: Role[]): { headcount: Series; fte: Series } {
  const headcount = emptySeries();
  const fte = emptySeries();
  for (const r of roles) {
    if (r.fte <= 0) continue;
    for (let m = Math.max(1, r.startMonth); m <= lastMonth(r); m++) {
      headcount[m - 1] += 1;
      fte[m - 1] += r.fte;
    }
  }
  return { headcount, fte };
}

export function workforceSchedule(inputs: PlanInputs): ScheduleResult {
  const budget = inputs.centralBudget;
  if (budget.mode !== "detailed") {
    return { schedule: "workforce", lines: [], balances: [], warnings: [], metrics: { headcount: emptySeries(), fte: emptySeries() } };
  }
  const lines: ScheduleLine[] = [];
  for (const r of budget.roles) {
    const salary = roleSalary(r);
    const rate = roleBurdenPct(r, inputs);
    const dims = { group: "central" as const, function: r.function };
    lines.push(
      { id: `salary-${r.id}`, label: r.title, account: "pl.central.payroll", values: salary, source: { kind: "input", path: `centralBudget.roles.${r.id}` }, dims, paymentLag: 0 },
      {
        id: `burden-${r.id}`,
        label: `${r.title}: payroll taxes and benefits`,
        account: "pl.central.burden",
        values: salary.map((v) => (v * rate) / 100),
        source: { kind: "input", path: r.burdenPct === undefined ? "centralBudget.burdenPct" : `centralBudget.roles.${r.id}.burdenPct` },
        dims,
        paymentLag: 0,
      },
    );
  }
  const warnings = budget.roles.length === 0 ? [{ code: "workforce.no-roles", message: "The detailed budget has no positions." }] : [];
  return { schedule: "workforce", lines, balances: [], warnings, metrics: staffing(budget.roles) };
}
