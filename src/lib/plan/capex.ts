/**
 * Capital expenditure and depreciation (BP-01 FR-54, task 046). Nothing is
 * capitalized until the plan records an approved policy. Each event is paid
 * in its purchase month and depreciated straight-line from its in-service
 * month over its life, with no residual value. Opening fixed assets are
 * carried at their opening cost and depreciation, with a warning, until a
 * schedule for them is added.
 */

import { cumulative } from "./lines";
import { emptySeries, HORIZON_MONTHS, type PlanInputs, type PlanningWarning, type ScheduleLine, type ScheduleResult } from "./types";

export function capexSchedule(inputs: PlanInputs): ScheduleResult {
  const { policyApproved, events } = inputs.capex;
  const opening = inputs.openingBalances;
  const warnings: PlanningWarning[] = [];
  const lines: ScheduleLine[] = [];
  const purchases = emptySeries();
  const depreciation = emptySeries();

  if (events.length && !policyApproved) {
    warnings.push({ code: "capex.no-policy", message: "Capital expenditure is not included until a capitalization policy is approved." });
  }
  if (policyApproved) {
    const late = events.filter((e) => e.month > HORIZON_MONTHS).map((e) => e.month);
    if (late.length) warnings.push({ code: "capex.beyond-horizon", message: "Some capital expenditure falls after month 60.", months: late });
    for (const e of events) {
      if (e.month > HORIZON_MONTHS) continue;
      const cash = emptySeries();
      cash[e.month - 1] = e.amount;
      const dep = emptySeries();
      const monthly = e.amount / e.lifeMonths;
      for (let m = e.inServiceMonth; m < e.inServiceMonth + e.lifeMonths && m <= HORIZON_MONTHS; m++) dep[m - 1] = monthly;
      cash.forEach((v, i) => (purchases[i] += v));
      dep.forEach((v, i) => (depreciation[i] += v));
      lines.push(
        { id: `capex-${e.id}`, label: e.label, account: "cf.capex", values: cash, source: { kind: "input", path: `capex.events.${e.id}` } },
        { id: `dep-${e.id}`, label: `${e.label}: depreciation`, account: "pl.da", values: dep, source: { kind: "input", path: `capex.events.${e.id}` } },
      );
    }
  }
  if (opening && opening.fixedGross - opening.accumDep > 0) {
    warnings.push({ code: "capex.opening-not-depreciated", message: "Opening fixed assets are carried without further depreciation until a schedule is added for them." });
  }
  const gross = cumulative(purchases).map((v) => v + (opening?.fixedGross ?? 0));
  const accum = cumulative(depreciation).map((v) => v + (opening?.accumDep ?? 0));
  return {
    schedule: "capex",
    lines,
    balances: [
      { id: "fixed-gross", label: "Fixed assets at cost", account: "bs.fixedGross", values: gross, source: { kind: "schedule", path: "capex.gross" } },
      { id: "accum-dep", label: "Accumulated depreciation", account: "bs.accumDep", values: accum, source: { kind: "schedule", path: "capex.accumDep" } },
    ],
    warnings,
  };
}
