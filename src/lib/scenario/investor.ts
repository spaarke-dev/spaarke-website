/**
 * Investor scenario engine, investor-v4: a port of the v07 reference package
 * (Spaarke_Scenario_Labs_v07, investor/model.ts) with the arithmetic unchanged.
 * Pure functions, no I/O and no default figures: the approved assumption set
 * comes from private storage (contract C4). The dilution illustration lives
 * apart, in investor-dilution.ts, and is never imported here.
 *
 * Units: every monetary input and output is USD thousands (K), except the
 * workflow unit costs, which are dollars. Percentages are percentage points.
 *
 * Terms: MSO = Management Services Organization; MLO = Managed Legal
 * Operations; a Firm-MSO is the dedicated entity for one member firm; Spaarke
 * is the lean central operator. "Partner" means a member firm's own equity
 * partners. These are hypothetical sensitivities, not forecasts or an offering.
 */

import { mergeNumbers, previewPatch, type EngineModule } from "./types";

export const INVESTOR_ENGINE_VERSION = "investor-v4";

/** Every assumption, in the reference order. */
export const INVESTOR_KEYS = [
  // Member economics (reference firm)
  "firmRevenue",
  "partnerProfit",
  "partners",
  "transferable",
  "discount",
  "baselineGrowth",
  "feeDecline",
  // Individual MSO maturity; labor and technology are shares of the fee
  "initialMargin",
  "costDecline",
  "directLaborShare",
  "techShare",
  // Workflow productivity (unit costs in dollars)
  "workflowVolume",
  "beforeMinutes",
  "afterMinutes",
  "hourly",
  "techPerUnit",
  "realization",
  // Member portfolio
  "small",
  "mid",
  "large",
  "smallFee",
  "largeFee",
  "portfolioMargin",
  "targetFirms",
  // Lean operator and individual MSO diagnostics
  "scaleMembers",
  "scaleBudget",
  "incrementalOverhead",
  "initialCapital",
  // Central budget
  "direct1",
  "direct2",
  "indirectShare",
  "centralGrowth",
  // Launches per year
  "launches1",
  "launches2",
  "launches3",
  "launches4",
  "launches5",
  // Acquisition and capacity (v4)
  "qualified",
  "designRate",
  "signRate",
  "acquisitionSpend",
  "baseCapacity",
  "capacityIncrement",
  "capacityCost",
  "capacityMode",
  "activationRamp",
  "launchDelay",
  "deliveryFloor",
  // Funding
  "launchExpense",
  "otherWorkingCapital",
  "collectionLag",
  "reserve",
  "openingCash",
] as const;

export type InvestorKey = (typeof INVESTOR_KEYS)[number];
export type InvestorInputs = Record<InvestorKey, number>;

/** Keys that must be whole numbers. */
export const INVESTOR_INTEGER_KEYS: readonly InvestorKey[] = [
  "partners",
  "small",
  "mid",
  "large",
  "scaleMembers",
  "launches1",
  "launches2",
  "launches3",
  "launches4",
  "launches5",
  "collectionLag",
  "qualified",
  "baseCapacity",
  "capacityIncrement",
  "capacityMode",
  "activationRamp",
  "launchDelay",
];

const RATE_KEYS: readonly InvestorKey[] = [
  "discount",
  "baselineGrowth",
  "feeDecline",
  "initialMargin",
  "costDecline",
  "realization",
  "portfolioMargin",
  "reserve",
  "directLaborShare",
  "techShare",
  "designRate",
  "signRate",
  "deliveryFloor",
];

const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;

/** n as a percentage of d, or null when d is zero. */
export const percent = (n: number, d: number): number | null => (d === 0 ? null : (n / d) * 100);

/** Year-one MLO fee: transferable spend less the initial discount. */
export const annualFee = (a: InvestorInputs) => a.transferable * (1 - a.discount / 100);

/** Total budget when indirect costs are `share` percent of the TOTAL (not a markup on direct). */
export const budget = (direct: number, share: number) => direct / (1 - share / 100);

/** Throws an Error naming the first invalid assumption. */
export function validate(a: InvestorInputs): void {
  if (LAUNCH_KEYS.some((k) => a[k] > 1000)) throw new Error("Launch count exceeds the reference model limit");
  for (const key of INVESTOR_KEYS) {
    const v = a[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error(`Invalid input: ${key}`);
  }
  for (const key of RATE_KEYS) {
    if (a[key] > 100) throw new Error(`${key} exceeds 100%`);
  }
  if (
    a.activationRamp < 1 ||
    a.activationRamp > 60 ||
    a.launchDelay > 60 ||
    a.baseCapacity < 1 ||
    a.capacityIncrement < 1 ||
    a.capacityMode > 1
  ) {
    throw new Error("Invalid capacity or activation schedule");
  }
  if (
    a.indirectShare >= 100 ||
    a.partners < 1 ||
    a.targetFirms < 1 ||
    a.firmRevenue <= 0 ||
    a.transferable <= 0 ||
    annualFee(a) <= 0 ||
    a.feeDecline >= 100 ||
    a.costDecline >= 100
  ) {
    throw new Error("Positive denominators and valid rates required");
  }
  if (a.partnerProfit + a.transferable > a.firmRevenue) {
    throw new Error("Partner profit plus transferable spend exceeds firm revenue");
  }
  if (a.directLaborShare + a.techShare > 100 - a.initialMargin + 1e-9) {
    throw new Error("Direct labor plus technology exceeds total delivery cost; reduce the shares or the margin");
  }
  for (const key of INVESTOR_INTEGER_KEYS) {
    if (!Number.isInteger(a[key])) throw new Error(`${key} must be a whole number`);
  }
}

/**
 * One repeatable workflow. Unit costs in dollars; annual totals in $K.
 * Realization discounts positive labor savings only; a labor increase counts
 * in full, and incremental technology cost is deducted in full.
 */
export function workflow(a: InvestorInputs) {
  const before = (a.beforeMinutes / 60) * a.hourly;
  const afterLabor = (a.afterMinutes / 60) * a.hourly;
  const after = afterLabor + a.techPerUnit;
  const saving = ((before - after) * a.workflowVolume) / 1000;
  const laborSaving = ((before - afterLabor) * a.workflowVolume) / 1000;
  return {
    before,
    after,
    beforeAnnual: (before * a.workflowVolume) / 1000,
    afterAnnual: (after * a.workflowVolume) / 1000,
    afterLaborAnnual: (a.workflowVolume * afterLabor) / 1000,
    afterTechAnnual: (a.workflowVolume * a.techPerUnit) / 1000,
    saving,
    realized:
      Math.min(0, laborSaving) + (Math.max(0, laborSaving) * a.realization) / 100 - (a.techPerUnit * a.workflowVolume) / 1000,
    reduction: percent(before - after, before),
    hours: ((a.beforeMinutes - a.afterMinutes) * a.workflowVolume) / 60,
  };
}

/** The member firm over five years: revenue and retained costs constant, the fee declining. */
export function member(a: InvestorInputs) {
  const retained = a.firmRevenue - a.partnerProfit - a.transferable;
  let cumulative = 0;
  return Array.from({ length: 5 }, (_, i) => {
    const baseline = a.transferable * (1 + a.baselineGrowth / 100) ** i;
    const fee = annualFee(a) * (1 - a.feeDecline / 100) ** i;
    const saving = baseline - fee;
    cumulative += saving;
    return {
      year: i + 1,
      baseline,
      fee,
      retained,
      saving,
      cumulative,
      profitBefore: a.firmRevenue - retained - baseline,
      profitAfter: a.firmRevenue - retained - fee,
      partnerBefore: (a.firmRevenue - retained - baseline) / a.partners,
      partnerAfter: (a.firmRevenue - retained - fee) / a.partners,
      margin: percent(a.firmRevenue - retained - fee, a.firmRevenue),
    };
  });
}

/** One Firm-MSO at constant volume: the fee and delivery cost each fall every year. */
export function maturity(a: InvestorInputs) {
  const fee = annualFee(a);
  return Array.from({ length: 5 }, (_, i) => {
    const revenue = fee * (1 - a.feeDecline / 100) ** i;
    const cost = fee * (1 - a.initialMargin / 100) * (1 - a.costDecline / 100) ** i;
    return {
      year: i + 1,
      revenue,
      cost,
      gross: revenue - cost,
      margin: percent(revenue - cost, revenue),
      contribution: revenue - cost - a.incrementalOverhead,
    };
  });
}

/** A steady-state portfolio; the mid-sized fee is the shared member fee. */
export function portfolio(a: InvestorInputs) {
  const rows = [
    { segment: "Small", count: a.small, fee: a.smallFee },
    { segment: "Mid-sized", count: a.mid, fee: annualFee(a) },
    { segment: "Large", count: a.large, fee: a.largeFee },
  ].map((r) => ({ ...r, revenue: r.count * r.fee, gross: (r.count * r.fee * a.portfolioMargin) / 100 }));
  const count = rows.reduce((s, r) => s + r.count, 0);
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const gross = rows.reduce((s, r) => s + r.gross, 0);
  return { rows, count, revenue, gross, penetration: percent(count, a.targetFirms) };
}

/** Lean operator: a fixed central budget spread across a network of Firm-MSOs. */
export function scale(a: InvestorInputs, members = a.scaleMembers) {
  const fee = annualFee(a);
  const revenue = members * fee;
  const gross = (revenue * a.portfolioMargin) / 100;
  const perMsoGross = (fee * a.portfolioMargin) / 100;
  return {
    members,
    revenue,
    gross,
    centralPerMso: members ? a.scaleBudget / members : null,
    centralShare: revenue ? percent(a.scaleBudget, revenue) : null,
    afterCentral: gross - a.scaleBudget,
    revenuePerCentralDollar: a.scaleBudget ? revenue / a.scaleBudget : null,
    breakEven: perMsoGross > 0 ? Math.ceil(a.scaleBudget / perMsoGross) : null,
  };
}

/** The central budget by year: Years 1 and 2 from the plan, then growing each year. */
export function central(a: InvestorInputs) {
  const y1 = budget(a.direct1, a.indirectShare);
  const y2 = budget(a.direct2, a.indirectShare);
  return Array.from({ length: 5 }, (_, i) => {
    const total = i === 0 ? y1 : y2 * (1 + a.centralGrowth / 100) ** (i - 1);
    const direct = total * (1 - a.indirectShare / 100);
    return { year: i + 1, total, direct, indirect: total - direct };
  });
}

/**
 * Launch months: each year's launches at the end of equal intervals (two in a
 * year go live in months 6 and 12), all moved by the launch delay. A launch is
 * live for its whole launch month.
 */
export function launchSchedule(a: InvestorInputs): number[] {
  return LAUNCH_KEYS.map((k) => a[k]).flatMap((n, y) =>
    Array.from({ length: n }, (_, i) => 12 * y + Math.ceil(((i + 1) * 12) / n) + a.launchDelay),
  );
}

/** Stepped central capacity for n Firm-MSOs: a base budget plus a cost per added step. */
export function capacity(a: InvestorInputs, n: number, base = a.scaleBudget) {
  const steps = Math.ceil(Math.max(0, n - a.baseCapacity) / a.capacityIncrement);
  const cost = base + steps * a.capacityCost;
  const revenue = n * annualFee(a);
  const gross = (revenue * a.portfolioMargin) / 100;
  return { n, steps, cost, revenue, gross, contribution: gross - cost, share: percent(cost, revenue) };
}

export type NetworkMonth = {
  month: number;
  launches: number;
  live: number;
  revenue: number;
  delivery: number;
  gross: number;
  central: number;
  launchExpense: number;
  operating: number;
  receipts: number;
  ar: number;
  otherWC: number;
  cashFlow: number;
  cumulative: number;
  /** Annualized fees at the activated share of scope. */
  exitFees: number;
  /** Annualized fees at full contracted scope for launched entities. */
  contractedFees: number;
};

/** One cohort's terms: the assumptions, or a reviewed override for that cohort. */
export type CohortTerms = {
  /** Full-scope annual fee at launch, K. */
  fee: number;
  initialMargin: number;
  feeDecline: number;
  costDecline: number;
  activationRamp: number;
  collectionLag: number;
  /** Last month the cohort is live (inclusive); null runs to month 60. */
  stopMonth: number | null;
};

/**
 * Optional schedules for the cohort kernel (Business Planning Lab, task 041).
 * Without them the kernel is the legacy calculation exactly.
 */
export type CohortSchedules = {
  /** Explicit launch months, one per launch, replacing the annual counts and delay. */
  launchMonths?: readonly number[];
  /** Overrides by cohort, numbered 1 upward in launch order. */
  overrides?: readonly ({ cohort: number } & Partial<CohortTerms>)[];
};

export type Cohort = { cohort: number; launchMonth: number; terms: CohortTerms };

export type CohortMonth = {
  month: number;
  /** Cohorts launched this month. */
  launches: number;
  /** Cohorts live this month. */
  live: number;
  /** Live cohorts at full activation. */
  fullScope: number;
  revenue: number;
  delivery: number;
  /** Revenue collected this month, each cohort after its own lag. */
  collected: number;
  /** Annualized fees at the activated share of scope. */
  exitFees: number;
  /** Annualized fees at full contracted scope for launched entities. */
  contractedFees: number;
};

/** The cohorts: launch months in launch order, each with its terms. Validates the schedules, not the assumptions. */
export function cohorts(a: InvestorInputs, schedules: CohortSchedules = {}): Cohort[] {
  const months = schedules.launchMonths ? [...schedules.launchMonths] : launchSchedule(a);
  if (schedules.launchMonths) {
    if (months.length > 5000) throw new Error("Too many launches");
    if (months.some((m) => !Number.isInteger(m) || m < 1)) throw new Error("Launch months must be whole months from 1");
    months.sort((x, y) => x - y);
  }
  const base: CohortTerms = {
    fee: annualFee(a),
    initialMargin: a.initialMargin,
    feeDecline: a.feeDecline,
    costDecline: a.costDecline,
    activationRamp: a.activationRamp,
    collectionLag: a.collectionLag,
    stopMonth: null,
  };
  const list = months.map((launchMonth, i) => ({ cohort: i + 1, launchMonth, terms: base }));
  for (const o of schedules.overrides ?? []) {
    const c = list[o.cohort - 1];
    if (!Number.isInteger(o.cohort) || !c) throw new Error(`No cohort ${o.cohort}`);
    const { cohort: _cohort, ...patch } = o;
    void _cohort;
    const terms = { ...c.terms, ...patch };
    checkTerms(terms, c.launchMonth);
    list[o.cohort - 1] = { ...c, terms };
  }
  return list;
}

function checkTerms(t: CohortTerms, launchMonth: number): void {
  for (const k of ["fee", "initialMargin", "feeDecline", "costDecline", "activationRamp", "collectionLag"] as const) {
    if (typeof t[k] !== "number" || !Number.isFinite(t[k]) || t[k] < 0) throw new Error(`Invalid cohort override: ${k}`);
  }
  if (t.fee <= 0 || t.initialMargin > 100 || t.feeDecline >= 100 || t.costDecline >= 100) throw new Error("Invalid cohort rates");
  if (!Number.isInteger(t.activationRamp) || t.activationRamp < 1 || t.activationRamp > 60) throw new Error("Invalid cohort ramp");
  if (!Number.isInteger(t.collectionLag)) throw new Error("Cohort collection lag must be whole months");
  if (t.stopMonth !== null && (!Number.isInteger(t.stopMonth) || t.stopMonth < launchMonth)) throw new Error("A cohort stops on or after its launch month");
}

/**
 * The cohort kernel: 60 months of launches, revenue, delivery and fees.
 * Activation rises over the ramp; the delivery floor is the share of full
 * delivery cost incurred during the ramp; fees and delivery cost step down on
 * each anniversary. `network` and the Business Planning Lab both run on it.
 */
export function cohortMonths(a: InvestorInputs, schedules?: CohortSchedules): CohortMonth[] {
  validate(a);
  return kernel(a, cohorts(a, schedules));
}

function kernel(a: InvestorInputs, list: Cohort[]): CohortMonth[] {
  const rows: CohortMonth[] = [];
  const revenueBy: number[][] = [];
  for (let month = 1; month <= 60; month++) {
    const live = list.filter((c) => c.launchMonth <= month && (c.terms.stopMonth === null || month <= c.terms.stopMonth));
    const added = list.filter((c) => c.launchMonth === month).length;
    let revenue = 0;
    let delivery = 0;
    let exitFees = 0;
    let contractedFees = 0;
    let fullScope = 0;
    const byCohort: number[] = [];
    for (const { cohort, launchMonth: start, terms: t } of live) {
      const age = Math.floor((month - start) / 12);
      const f = t.fee * (1 - t.feeDecline / 100) ** age;
      const activation = Math.min(1, (month - start + 1) / t.activationRamp);
      if (activation >= 1) fullScope++;
      contractedFees += f;
      revenue += (f / 12) * activation;
      byCohort[cohort] = (f / 12) * activation;
      exitFees += f * activation;
      delivery +=
        ((t.fee * (1 - t.initialMargin / 100) * (1 - t.costDecline / 100) ** age) / 12) *
        Math.max(activation, a.deliveryFloor / 100);
    }
    revenueBy.push(byCohort);
    let collected = 0;
    for (const c of list) {
      const from = month - c.terms.collectionLag;
      if (from >= 1) collected += revenueBy[from - 1][c.cohort] ?? 0;
    }
    rows.push({ month, launches: added, live: live.length, fullScope, revenue, delivery, collected, exitFees, contractedFees });
  }
  return rows;
}

/**
 * The 60-month cohort model. External revenue only (intercompany fees are
 * eliminated); the central budget is deducted once. Services activate over the
 * ramp; the delivery floor is the share of full delivery cost incurred during
 * the ramp. Financing covers the peak cumulative deficit in months 1 to 24 plus
 * the reserve, less opening cash.
 */
export function network(a: InvestorInputs) {
  validate(a);
  const months = kernel(a, cohorts(a));
  const bud = central(a);
  let ar = 0;
  let otherWC = 0;
  let cumulative = 0;
  const rows: NetworkMonth[] = [];

  for (const k of months) {
    const { month, revenue, delivery, exitFees, contractedFees } = k;
    const added = k.launches;
    const liveCount = k.live;
    const centralCost =
      (a.capacityMode === 1 && month > 24
        ? Math.max(bud[1].total, capacity(a, liveCount, bud[1].total).cost)
        : bud[Math.floor((month - 1) / 12)].total) / 12;
    const launchExpense = added * a.launchExpense;
    const gross = revenue - delivery;
    const operating = gross - centralCost - launchExpense;
    const receipts = a.collectionLag === 0 ? revenue : (rows[month - 1 - a.collectionLag]?.revenue ?? 0);
    ar += revenue - receipts;
    const wc = added * a.otherWorkingCapital;
    otherWC += wc;
    const cashFlow = receipts - delivery - centralCost - launchExpense - wc;
    cumulative += cashFlow;
    rows.push({
      month,
      launches: added,
      live: liveCount,
      revenue,
      delivery,
      gross,
      central: centralCost,
      launchExpense,
      operating,
      receipts,
      ar,
      otherWC,
      cashFlow,
      cumulative,
      exitFees,
      contractedFees,
    });
  }

  const peak = Math.max(0, ...rows.slice(0, 24).map((r) => -r.cumulative));
  const buffer = (peak * a.reserve) / 100;
  const raise = Math.max(0, peak + buffer - a.openingCash);
  const funding = raise + a.openingCash;

  const annual = Array.from({ length: 5 }, (_, i) => {
    const months = rows.slice(i * 12, i * 12 + 12);
    const last = months[11];
    const sum = (
      key: "revenue" | "delivery" | "gross" | "central" | "launchExpense" | "operating" | "cashFlow" | "receipts" | "launches",
    ) => months.reduce((s, r) => s + r[key], 0);
    return {
      year: i + 1,
      launches: sum("launches"),
      live: last.live,
      revenue: sum("revenue"),
      delivery: sum("delivery"),
      gross: sum("gross"),
      margin: percent(sum("gross"), sum("revenue")),
      central: sum("central"),
      launchExpense: sum("launchExpense"),
      operating: sum("operating"),
      cashFlow: sum("cashFlow"),
      cashEnd: funding + last.cumulative,
      ar: last.ar,
      otherWC: last.otherWC,
      exitFees: last.exitFees,
      contractedFees: last.contractedFees,
    };
  });

  const last24 = rows[23];
  const after24Gap = Math.max(0, -Math.min(...rows.slice(24).map((r) => funding + r.cumulative)));
  const peak60 = Math.max(0, ...rows.map((r) => -r.cumulative));
  const raise60 = Math.max(0, peak60 * (1 + a.reserve / 100) - a.openingCash);
  const troughMonth = rows.reduce((x, y) => (y.cumulative < x.cumulative ? y : x)).month;
  return {
    rows,
    annual,
    peak,
    buffer,
    raise,
    funding,
    last24,
    after24Gap,
    peak60,
    raise60,
    troughMonth,
    central24: annual[0].central + annual[1].central,
    launch24: annual[0].launchExpense + annual[1].launchExpense,
    cash24: funding + last24.cumulative,
  };
}

/** The expected acquisition funnel. Spend is an allocation of central cost, not an added charge. */
export function acquisition(a: InvestorInputs) {
  const designed = (a.qualified * a.designRate) / 100;
  const signed = (designed * a.signRate) / 100;
  return {
    designed,
    signed,
    cac: signed ? a.acquisitionSpend / signed : null,
    contractValue: signed * annualFee(a),
  };
}

/** The standard sensitivity cases: a label and a patch over the inputs. Shared with the Business Planning Lab. */
export function sensitivityCases(a: InvestorInputs): [string, Partial<InvestorInputs>][] {
  return [
    ["Launch delay +6 months", { launchDelay: Math.min(60, a.launchDelay + 6) }],
    ["Activation ramp +3 months", { activationRamp: Math.min(60, a.activationRamp + 3) }],
    ["Delivery cost decline -4 points", { costDecline: Math.max(0, a.costDecline - 4) }],
    ["Initial fee discount +5 points", { discount: Math.min(99, a.discount + 5) }],
    ["Collection lag +1 month", { collectionLag: a.collectionLag + 1 }],
    ["Central direct budget +15%", { direct1: a.direct1 * 1.15, direct2: a.direct2 * 1.15 }],
    ["Launch expense +$100K", { launchExpense: a.launchExpense + 100 }],
  ];
}

/** One-variable downside tests against the current assumptions. */
export function sensitivities(a: InvestorInputs) {
  const baseline = network(a);
  return sensitivityCases(a).map(([label, patch]) => {
    const x = network({ ...a, ...patch });
    return { label, raise: x.raise, delta: x.raise - baseline.raise, raise60: x.raise60, after24Gap: x.after24Gap };
  });
}

export function calculate(a: InvestorInputs) {
  validate(a);
  return {
    member: member(a),
    workflow: workflow(a),
    maturity: maturity(a),
    portfolio: portfolio(a),
    scale: scale(a),
    central: central(a),
    network: network(a),
    acquisition: acquisition(a),
    capacity: capacity(a, a.scaleMembers),
    sensitivities: sensitivities(a),
  };
}

export type InvestorOutputs = ReturnType<typeof calculate>;

/** Older investor scenarios this engine can load. */
const MIGRATES_FROM = ["investor-v2", "investor-v3", INVESTOR_ENGINE_VERSION];

export function migrate(fromVersion: string, inputs: unknown, baseline: InvestorInputs): InvestorInputs {
  if (!MIGRATES_FROM.includes(fromVersion)) throw new Error(`Unknown investor engine version: ${fromVersion}`);
  const next = mergeNumbers(inputs, baseline);
  validate(next);
  return next;
}

/** A validated preview of a proposed change; applied only after the user confirms. */
export const previewInvestorPatch = (current: InvestorInputs, patch: unknown) => previewPatch(current, patch, validate);

export const investorEngine: EngineModule<InvestorInputs, InvestorOutputs> = {
  ENGINE_VERSION: INVESTOR_ENGINE_VERSION,
  validate,
  calculate,
  migrate,
};
