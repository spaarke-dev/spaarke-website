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

import { cohortMonths, INVESTOR_ENGINE_VERSION, launchSchedule, type CohortSchedules, type InvestorInputs } from "@/lib/scenario/investor";
import { billingSchedule } from "@/lib/scenario/commercial/billing";
import { costProvider } from "@/lib/scenario/commercial/costs";
import { feeProvider } from "@/lib/scenario/commercial/fees";
import { providerKernel, type ProviderCohort } from "@/lib/scenario/commercial/kernel";
import { commercialTerms, effectiveCommercial } from "./commercial";
import {
  HORIZON_MONTHS,
  PLAN_COMMERCIAL_ENGINE,
  isCommercial,
  type PlanDriversV5,
  type PlanInputsV1,
  type PlanInputsV2,
  type SharedDrivers,
  type OperatingMonth,
  type OperatingProvider,
  type PlanInputs,
  type PlanScenario,
  type PlanningWarning,
  type ScheduleLine,
  type ScheduleResult,
  type Series,
} from "./types";

/** The drivers a legacy-mode scenario runs on: its patch over the plan's. */
export function scenarioDrivers(inputs: PlanInputsV1, scenario?: PlanScenario): InvestorInputs {
  return { ...inputs.operating.drivers, ...(scenario?.drivers ?? {}) } as InvestorInputs;
}

/** The drivers the later schedules read, in either mode. */
export function sharedDrivers(inputs: PlanInputs, scenario?: PlanScenario): SharedDrivers {
  return isCommercial(inputs) ? effectiveCommercial(inputs, scenario).drivers : scenarioDrivers(inputs, scenario);
}

/** The plan's launch and cohort inputs as kernel schedules. */
export function cohortSchedules(inputs: PlanInputsV1): CohortSchedules {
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

export function operatingMonths(inputs: PlanInputsV1, scenario?: PlanScenario): { months: OperatingMonth[]; warnings: PlanningWarning[] } {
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

  return { months, warnings: timingWarnings(inputs) };
}

/** Churn and horizon warnings, the same in both modes. */
function timingWarnings(inputs: PlanInputs): PlanningWarning[] {
  const warnings: PlanningWarning[] = [];
  const overrides: { stopMonth?: number }[] = inputs.operating.cohortOverrides;
  if (!overrides.some((o) => o.stopMonth !== undefined)) {
    warnings.push({ code: "network.no-churn", message: "No cohort has a stop month: churn is not modeled, and every launched firm stays for the whole plan." });
  }
  if (inputs.operating.launches.mode === "monthly") {
    const late = inputs.operating.launches.months.filter((m) => m > HORIZON_MONTHS);
    if (late.length) warnings.push({ code: "network.launch-beyond-horizon", message: "Some launches fall after month 60 and do not affect this plan.", months: late });
  }
  const late = overrides.filter((o) => o.stopMonth !== undefined && o.stopMonth > HORIZON_MONTHS);
  if (late.length) warnings.push({ code: "network.stop-beyond-horizon", message: "Some cohort stop months fall after month 60.", months: late.map((o) => o.stopMonth!) });
  return warnings;
}

/** Commercial-mode launch months: the explicit months, or the annual counts and delay as the investor lab schedules them. */
function launchMonthsV5(inputs: PlanInputsV2, drivers: PlanDriversV5): number[] {
  const op = inputs.operating;
  if (op.launches.mode === "annual") return launchSchedule(drivers as unknown as InvestorInputs); // reads launches1 to 5 and the delay only
  const months = [...op.launches.months];
  if (months.length > 5000) throw new Error("Network schedule: too many launches");
  if (months.some((m) => !Number.isInteger(m) || m < 1)) throw new Error("Network schedule: launch months must be whole months from 1");
  return months.sort((x, y) => x - y);
}

/**
 * Commercial-mode operating months (BP-02 FR-78): the investor-v5 fee and
 * cost providers on the shared cohort kernel, read from the plan's commercial
 * section. With annual launches and no overrides they equal the investor
 * lab's network rows for the same inputs. Each component is invoiced on its
 * own billing term and collected after the cohort's lag; earned revenue never
 * depends on billing, and the difference is a contract asset or liability
 * per cohort (BP-02 task 084).
 */
export function commercialMonths(inputs: PlanInputsV2, scenario?: PlanScenario): { months: OperatingMonth[]; warnings: PlanningWarning[] } {
  const { drivers, commercial } = effectiveCommercial(inputs, scenario);
  let kernel;
  let bill;
  try {
    const terms = commercialTerms(drivers, commercial);
    const fee = feeProvider(terms);
    const cost = costProvider(terms);
    const list: ProviderCohort[] = launchMonthsV5(inputs, drivers).map((launchMonth, i) => ({
      cohort: i + 1,
      launchMonth,
      stopMonth: null,
      activationRamp: drivers.activationRamp,
      collectionLag: drivers.collectionLag,
      fee,
      cost,
    }));
    for (const o of inputs.operating.cohortOverrides) {
      const c = list[o.cohort - 1];
      if (!Number.isInteger(o.cohort) || !c) throw new Error(`No cohort ${o.cohort}`);
      if (o.activationRamp !== undefined) {
        if (!Number.isInteger(o.activationRamp) || o.activationRamp < 1 || o.activationRamp > 60) throw new Error("Invalid cohort ramp");
        c.activationRamp = o.activationRamp;
      }
      if (o.collectionLag !== undefined) {
        if (!Number.isInteger(o.collectionLag) || o.collectionLag < 0) throw new Error("Cohort collection lag must be whole months");
        c.collectionLag = o.collectionLag;
      }
      if (o.stopMonth !== undefined) {
        if (!Number.isInteger(o.stopMonth) || o.stopMonth < c.launchMonth) throw new Error("A cohort stops on or after its launch month");
        c.stopMonth = o.stopMonth;
      }
    }
    kernel = providerKernel(list, { detail: true });
    // As investor-v5 05.16: a cohort still under contract after month 60 keeps its advance invoices going past the horizon.
    const stop = (cohort: number) => list[cohort - 1].stopMonth;
    bill = billingSchedule(kernel, (cohort) => ({ components: terms.components, collectionLag: list[cohort - 1].collectionLag, continues: stop(cohort) === null || stop(cohort)! > HORIZON_MONTHS })).months;
  } catch (err) {
    // The messages name a rule, a component or a cohort number, never a figure.
    throw new Error(`Network schedule: ${(err as Error).message.replace(/^Network schedule: /, "")}`);
  }
  const { setup, transition, migration } = inputs.launchCosts.categories;
  const signed = inputs.operating.signedValue;
  const months: OperatingMonth[] = kernel.map((k, i) => {
    const launch = k.launches * drivers.launchExpense;
    const { byComponent: _omit, ...fees } = k.fees;
    void _omit;
    const b = bill[i];
    return {
      month: k.month,
      launched: k.launches,
      active: k.live,
      fullScope: k.fullScope,
      contractedFees: k.contractedFees,
      activatedFees: k.exitFees,
      revenue: k.revenue,
      billing: { billed: b.billed, contractAssets: b.contractAssets, contractLiabilities: b.contractLiabilities },
      collected: b.collected,
      // Three delivery accounts: dedicated capacity is personnel, the assurance top-up is other; the detail stays in `commercial`.
      delivery: { personnel: k.costs.personnel + k.costs.dedicated, technology: k.costs.technology, other: k.costs.other + k.costs.assurance },
      launchExpense: { setup: (launch * setup) / 100, transition: (launch * transition) / 100, migration: (launch * migration) / 100 },
      otherWCAdded: k.launches * drivers.otherWorkingCapital,
      ...(signed ? { signedValue: signed[i] } : {}),
      commercial: { fees, costs: { ...k.costs } },
      dims: { group: "delivery" },
    };
  });
  return { months, warnings: timingWarnings(inputs) };
}

/** The operating schedule's lines and its receivables balance. */
export function operatingSchedule(months: OperatingMonth[], warnings: PlanningWarning[] = []): ScheduleResult {
  const s = (f: (m: OperatingMonth) => number) => months.map(f);
  // Receivables are billed and not collected; in legacy mode billed equals earned.
  let ar = 0;
  const arBalance = months.map((m) => (ar += (m.billing?.billed ?? m.revenue) - m.collected));
  const contract = months.some((m) => m.billing)
    ? [
        line("contract-assets", "Contract assets (unbilled revenue)", "bs.contractAssets", s((m) => m.billing?.contractAssets ?? 0), "operating.billing.contractAssets"),
        line("contract-liabilities", "Contract liabilities (billed in advance)", "bs.contractLiabilities", s((m) => m.billing?.contractLiabilities ?? 0), "operating.billing.contractLiabilities"),
      ]
    : [];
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
    balances: [line("ar", "Accounts receivable", "bs.ar", arBalance, "operating.ar"), ...contract],
    warnings,
  };
}

/** The aggregate provider: one group view of every Firm-MSO. A per-MSO provider can register beside it later. */
export const aggregateProvider: OperatingProvider = {
  id: "aggregate",
  engineVersion: INVESTOR_ENGINE_VERSION,
  calculate(inputs, scenario) {
    if (isCommercial(inputs)) throw new Error("Network schedule: a commercial-mode plan runs on the commercial provider");
    const { months, warnings } = operatingMonths(inputs, scenario);
    return { months, schedule: operatingSchedule(months, warnings) };
  },
};

/** Commercial mode: the same aggregate view on the investor-v5 providers (BP-02 FR-78). */
export const commercialProvider: OperatingProvider = {
  id: "commercial",
  engineVersion: PLAN_COMMERCIAL_ENGINE,
  calculate(inputs, scenario) {
    if (!isCommercial(inputs)) throw new Error("Network schedule: a legacy-mode plan runs on the legacy provider");
    const { months, warnings } = commercialMonths(inputs, scenario);
    return { months, schedule: operatingSchedule(months, warnings) };
  },
};

/** The provider a plan's inputs run on: the schema decides, never the caller. */
export const providerFor = (inputs: PlanInputs): OperatingProvider => (isCommercial(inputs) ? commercialProvider : aggregateProvider);

export const OPERATING_PROVIDERS: Record<string, OperatingProvider> = { [aggregateProvider.id]: aggregateProvider, [commercialProvider.id]: commercialProvider };
