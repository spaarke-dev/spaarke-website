/**
 * Spaarke Investor Scenario Lab v2: the canonical calculation engine, ported
 * from the v2 reference package (2026-12-08) without changing the arithmetic.
 * Pure functions, no I/O: nothing a reader enters leaves the browser.
 *
 * Units: every monetary input and output is USD thousands (K), except the
 * workflow unit costs, which are dollars. Percentages are percentage points.
 *
 * Terms: MSO = Management Services Organization; MLO = Managed Legal
 * Operations; a Firm-MSO is the dedicated entity for one member firm, with its
 * own management and P&L; Spaarke is the lean central operator. "Partner"
 * means a member firm's own equity partners.
 *
 * These are hypothetical sensitivities, not forecasts, results or an offering.
 * The defaults are the planning baseline in the package README and must be
 * reconciled with the approved financial plan before investors see them.
 */

/** Reference staffing plan: role, function, Year 1 and Year 2 cost ($K). */
export const roles = [
  ["CEO", "Leadership", 250, 250],
  ["COO", "Leadership", 200, 200],
  ["Finance Director", "Finance", 150, 150],
  ["Backend developer 1", "Engineering", 175, 175],
  ["AI developer 2", "Engineering", 200, 200],
  ["Design developer 3", "Engineering", 175, 175],
  ["Backend developer 4", "Engineering", 0, 175],
  ["AI developer 5", "Engineering", 0, 200],
  ["Support 1", "Operations", 125, 125],
  ["Support 2", "Operations", 0, 125],
  ["Marketing allocation", "Growth", 100, 100],
  ["Sales 1", "Growth", 150, 150],
  ["Sales 2", "Growth", 0, 150],
  ["Business development 1", "Growth", 150, 150],
  ["Business development 2", "Growth", 0, 150],
] as const;

/** Illustrative indirect cost breakdown, rounded: expense, Year 1, Year 2 ($K). */
export const indirectBreakdown = [
  ["Payroll taxes and benefits", 315, 475],
  ["Cloud, AI, software", 150, 225],
  ["Legal, accounting, regulatory", 150, 200],
  ["CoE and implementation specialists", 180, 300],
  ["Insurance, security, compliance", 75, 100],
  ["Travel and events", 100, 150],
  ["General administration", 47, 50],
  ["Contingency", 100, 150],
] as const;

export const defaults = {
  // Member economics (reference firm)
  firmRevenue: 9000,
  partnerProfit: 3250,
  partners: 5,
  transferable: 2570,
  discount: 10,
  baselineGrowth: 0,
  feeDecline: 3,
  // Individual MSO maturity; labor and technology are shares of the fee, other delivery cost is the residual
  initialMargin: 20,
  costDecline: 8,
  directLaborShare: 55,
  techShare: 10,
  // Workflow productivity (unit costs in dollars)
  workflowVolume: 20000,
  beforeMinutes: 12,
  afterMinutes: 4,
  hourly: 45,
  techPerUnit: 0.75,
  realization: 100,
  // Member portfolio
  small: 15,
  mid: 20,
  large: 10,
  smallFee: 800,
  largeFee: 5000,
  portfolioMargin: 30,
  targetFirms: 7072,
  // Lean operator and individual MSO diagnostics
  scaleMembers: 10,
  scaleBudget: 4125,
  incrementalOverhead: 150,
  initialCapital: 300,
  // Central budget
  direct1: 1675,
  direct2: 2475,
  indirectShare: 40,
  centralGrowth: 20,
  // Launches per year
  launches1: 2,
  launches2: 4,
  launches3: 8,
  launches4: 12,
  launches5: 18,
  // Funding
  launchExpense: 125,
  otherWorkingCapital: 0,
  collectionLag: 1,
  reserve: 15,
  openingCash: 0,
};

export type Inputs = typeof defaults;
export type InputKey = keyof Inputs;

/** Keys that must be whole numbers. */
export const INTEGER_KEYS: readonly InputKey[] = [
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
];

const RATE_KEYS: readonly InputKey[] = [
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
];

/** n as a percentage of d, or null when d is zero. */
export const percent = (n: number, d: number): number | null => (d === 0 ? null : (n / d) * 100);

/** Year-one MLO fee: transferable spend less the initial discount. */
export const annualFee = (a: Inputs) => a.transferable * (1 - a.discount / 100);

/** Total budget when indirect costs are `share` percent of the TOTAL (not a markup on direct). */
export const budget = (direct: number, share: number) => direct / (1 - share / 100);

/** Throws an Error naming the first invalid assumption. */
export function validate(a: Inputs): void {
  for (const [key, value] of Object.entries(a)) {
    if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid input: ${key}`);
  }
  for (const key of RATE_KEYS) {
    if (a[key] > 100) throw new Error(`${key} exceeds 100%`);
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
  for (const key of INTEGER_KEYS) {
    if (!Number.isInteger(a[key])) throw new Error(`${key} must be a whole number`);
  }
}

/** One repeatable workflow. Unit costs in dollars; annual totals in $K. */
export function workflow(a: Inputs) {
  const before = (a.beforeMinutes / 60) * a.hourly;
  const after = (a.afterMinutes / 60) * a.hourly + a.techPerUnit;
  const saving = ((before - after) * a.workflowVolume) / 1000;
  return {
    before,
    after,
    beforeAnnual: (before * a.workflowVolume) / 1000,
    afterAnnual: (after * a.workflowVolume) / 1000,
    afterLaborAnnual: (a.workflowVolume * (a.afterMinutes / 60) * a.hourly) / 1000,
    afterTechAnnual: (a.workflowVolume * a.techPerUnit) / 1000,
    saving,
    /** Realization discounts only positive savings; a cost increase is shown in full. */
    realized: saving < 0 ? saving : (saving * a.realization) / 100,
    reduction: percent(before - after, before),
    hours: ((a.beforeMinutes - a.afterMinutes) * a.workflowVolume) / 60,
  };
}

/** The member firm over five years: revenue and retained costs constant, the fee declining. */
export function member(a: Inputs) {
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
export function maturity(a: Inputs) {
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
export function portfolio(a: Inputs) {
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
export function scale(a: Inputs, members = a.scaleMembers) {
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
export function central(a: Inputs) {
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
 * year go live in months 6 and 12). A launch is live for its whole launch month.
 */
export function launchSchedule(a: Inputs): number[] {
  return [a.launches1, a.launches2, a.launches3, a.launches4, a.launches5].flatMap((n, y) =>
    Array.from({ length: n }, (_, i) => 12 * y + Math.ceil(((i + 1) * 12) / n)),
  );
}

export type MonthRow = {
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
  exitFees: number;
};

/**
 * The 60-month cohort model. External revenue only (intercompany fees are
 * eliminated); the central budget is deducted once. Financing covers the peak
 * cumulative deficit in months 1 to 24 plus the reserve, less opening cash.
 */
export function network(a: Inputs) {
  validate(a);
  const fees = annualFee(a);
  const launches = launchSchedule(a);
  const bud = central(a);
  let ar = 0;
  let otherWC = 0;
  let cumulative = 0;
  const rows: MonthRow[] = [];

  for (let month = 1; month <= 60; month++) {
    const live = launches.filter((x) => x <= month);
    const added = launches.filter((x) => x === month).length;
    let revenue = 0;
    let delivery = 0;
    let exitFees = 0;
    for (const start of live) {
      const age = Math.floor((month - start) / 12);
      const fee = fees * (1 - a.feeDecline / 100) ** age;
      revenue += fee / 12;
      exitFees += fee;
      delivery += (fees * (1 - a.initialMargin / 100) * (1 - a.costDecline / 100) ** age) / 12;
    }
    const centralCost = bud[Math.floor((month - 1) / 12)].total / 12;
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
      live: live.length,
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
    });
  }

  const peak = Math.max(0, ...rows.slice(0, 24).map((r) => -r.cumulative));
  const buffer = (peak * a.reserve) / 100;
  const raise = Math.max(0, peak + buffer - a.openingCash);
  const funding = raise + a.openingCash;

  const annual = Array.from({ length: 5 }, (_, i) => {
    const months = rows.slice(i * 12, i * 12 + 12);
    const last = months[11];
    const sum = (key: "revenue" | "delivery" | "gross" | "central" | "launchExpense" | "operating" | "cashFlow" | "receipts" | "launches") =>
      months.reduce((s, r) => s + r[key], 0);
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
    };
  });

  const last24 = rows[23];
  const after24Gap = Math.max(0, -Math.min(...rows.slice(24).map((r) => funding + r.cumulative)));
  return {
    rows,
    annual,
    peak,
    buffer,
    raise,
    funding,
    last24,
    after24Gap,
    central24: annual[0].central + annual[1].central,
    launch24: annual[0].launchExpense + annual[1].launchExpense,
    cash24: funding + last24.cumulative,
  };
}

export type Preset = "base" | "conservative" | "accelerated";

/** Hypothetical cases: each starts from the base defaults. */
export const presets: Record<Preset, Partial<Inputs>> = {
  base: {},
  conservative: {
    launches1: 1,
    launches2: 2,
    launches3: 4,
    launches4: 6,
    launches5: 8,
    initialMargin: 12,
    directLaborShare: 60,
    costDecline: 4,
    collectionLag: 2,
    launchExpense: 175,
    reserve: 20,
  },
  accelerated: {
    launches1: 3,
    launches2: 7,
    launches3: 10,
    launches4: 15,
    launches5: 20,
    initialMargin: 25,
    costDecline: 10,
    direct1: 1850,
    direct2: 3000,
    centralGrowth: 25,
    launchExpense: 150,
    reserve: 20,
  },
};

export const applyPreset = (p: Preset): Inputs => ({ ...defaults, ...presets[p] });
