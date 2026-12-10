/**
 * The network operating provider (BP-01 FR-52, task 044): the aggregate
 * provider on the investor engine's cohort kernel. Revenue, delivery,
 * collections and counts come from `cohortMonths`, so a plan with no
 * overrides has exactly the investor lab's network figures.
 *
 * This schedule owns external revenue, delivery cost, launch expense, client
 * receipts and receivables. Paying delivery and launch costs, and other
 * working capital, belong to the working-capital schedule (task 046), which
 * reads the operating months.
 *
 * Workflow, portfolio, acquisition and capacity stay diagnostics of the
 * investor lab: nothing here reads them.
 */

import { cohortMonths, INVESTOR_ENGINE_VERSION, type CohortSchedules, type InvestorInputs } from "@/lib/scenario/investor";
import {
  HORIZON_MONTHS,
  type OperatingMonth,
  type OperatingProvider,
  type PlanInputs,
  type PlanScenario,
  type PlanningWarning,
  type ScheduleLine,
  type ScheduleResult,
  type Series,
} from "./types";

/** The drivers a scenario runs on: its patch over the plan's. */
export function scenarioDrivers(inputs: PlanInputs, scenario?: PlanScenario): InvestorInputs {
  return { ...inputs.operating.drivers, ...(scenario?.drivers ?? {}) };
}

/** The plan's launch and cohort inputs as kernel schedules. */
export function cohortSchedules(inputs: PlanInputs): CohortSchedules {
  const op = inputs.operating;
  return {
    ...(op.launches.mode === "monthly" ? { launchMonths: op.launches.months } : {}),
    ...(op.cohortOverrides.length ? { overrides: op.cohortOverrides } : {}),
  };
}

const line = (id: string, label: string, account: ScheduleLine["account"], values: Series, path: string): ScheduleLine => ({
  id,
  label,
  account,
  values,
  source: { kind: "schedule", path },
  dims: { group: "delivery" },
});

export function operatingMonths(inputs: PlanInputs, scenario?: PlanScenario): { months: OperatingMonth[]; warnings: PlanningWarning[] } {
  const drivers = scenarioDrivers(inputs, scenario);
  const schedules = cohortSchedules(inputs);
  let kernel;
  try {
    kernel = cohortMonths(drivers, schedules);
  } catch (err) {
    // The kernel's messages name a rule or a cohort number, never a figure.
    throw new Error(`Network schedule: ${(err as Error).message}`);
  }
  const { personnel, technology, other } = inputs.operating.deliverySplit;
  const { setup, transition, migration } = inputs.launchCosts.categories;
  const signed = inputs.operating.signedValue;
  const months: OperatingMonth[] = kernel.map((k, i) => {
    const launch = k.launches * drivers.launchExpense;
    return {
      month: k.month,
      launched: k.launches,
      active: k.live,
      fullScope: k.fullScope,
      contractedFees: k.contractedFees,
      activatedFees: k.exitFees,
      revenue: k.revenue,
      collected: k.collected,
      delivery: { personnel: (k.delivery * personnel) / 100, technology: (k.delivery * technology) / 100, other: (k.delivery * other) / 100 },
      launchExpense: { setup: (launch * setup) / 100, transition: (launch * transition) / 100, migration: (launch * migration) / 100 },
      otherWCAdded: k.launches * drivers.otherWorkingCapital,
      ...(signed ? { signedValue: signed[i] } : {}),
      dims: { group: "delivery" },
    };
  });

  const warnings: PlanningWarning[] = [];
  const overrides = inputs.operating.cohortOverrides;
  if (!overrides.some((o) => o.stopMonth !== undefined)) {
    warnings.push({ code: "network.no-churn", message: "No cohort has a stop month: churn is not modeled, and every launched firm stays for the whole plan." });
  }
  if (inputs.operating.launches.mode === "monthly") {
    const late = inputs.operating.launches.months.filter((m) => m > HORIZON_MONTHS);
    if (late.length) warnings.push({ code: "network.launch-beyond-horizon", message: "Some launches fall after month 60 and do not affect this plan.", months: late });
  }
  const late = overrides.filter((o) => o.stopMonth !== undefined && o.stopMonth > HORIZON_MONTHS);
  if (late.length) warnings.push({ code: "network.stop-beyond-horizon", message: "Some cohort stop months fall after month 60.", months: late.map((o) => o.stopMonth!) });
  return { months, warnings };
}

/** The operating schedule's lines and its receivables balance. */
export function operatingSchedule(months: OperatingMonth[], warnings: PlanningWarning[] = []): ScheduleResult {
  const s = (f: (m: OperatingMonth) => number) => months.map(f);
  let ar = 0;
  const arBalance = months.map((m) => (ar += m.revenue - m.collected));
  return {
    schedule: "operating",
    lines: [
      line("revenue", "External service revenue", "pl.revenue.external", s((m) => m.revenue), "operating.revenue"),
      line("delivery-personnel", "Delivery: personnel", "pl.delivery.personnel", s((m) => m.delivery.personnel), "operating.delivery.personnel"),
      line("delivery-technology", "Delivery: technology", "pl.delivery.technology", s((m) => m.delivery.technology), "operating.delivery.technology"),
      line("delivery-other", "Delivery: other", "pl.delivery.other", s((m) => m.delivery.other), "operating.delivery.other"),
      line("launch-setup", "Launch: setup", "pl.launch", s((m) => m.launchExpense.setup), "operating.launchExpense.setup"),
      line("launch-transition", "Launch: transition", "pl.launch", s((m) => m.launchExpense.transition), "operating.launchExpense.transition"),
      line("launch-migration", "Launch: migration", "pl.launch", s((m) => m.launchExpense.migration), "operating.launchExpense.migration"),
      line("receipts", "Receipts from clients", "cf.receipts", s((m) => m.collected), "operating.collected"),
    ],
    balances: [line("ar", "Accounts receivable", "bs.ar", arBalance, "operating.ar")],
    warnings,
  };
}

/** The aggregate provider: one group view of every Firm-MSO. A per-MSO provider can register beside it later. */
export const aggregateProvider: OperatingProvider = {
  id: "aggregate",
  engineVersion: INVESTOR_ENGINE_VERSION,
  calculate(inputs, scenario) {
    const { months, warnings } = operatingMonths(inputs, scenario);
    return { months, schedule: operatingSchedule(months, warnings) };
  },
};

export const OPERATING_PROVIDERS: Record<string, OperatingProvider> = { [aggregateProvider.id]: aggregateProvider };
