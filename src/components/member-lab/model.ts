/**
 * The member scenario lab engine: the monthly MLO cash model and the workflow
 * sensitivity, ported from the MSO_Scenario_Lab.html reference (2026-12-08)
 * with the arithmetic unchanged. Pure functions, no UI.
 *
 * Money is USD thousands, except workflow unit costs, which are dollars.
 * In-scope (eligible) spend is part of total operating spend, never added on
 * top of it. Proposed member equity is not modeled.
 */

export type Audience = "law" | "corp";

export type MemberInputs = {
  /** Annual firm revenue, $K. Law firms only. */
  revenue: number;
  /** Current annual partner profit, $K. Law firms only. */
  profit: number;
  /** Equity partners. Law firms only. */
  partners: number;
  /** Total annual operating expenses, $K. */
  total: number;
  /** Annual operating expenses within MLO scope, $K. A subset of total. */
  eligible: number;
  /** Initial fee reduction against in-scope spend, %. */
  discount: number;
  /** Annual growth in baseline costs, %, applied at each model-year anniversary. */
  baselineGrowth: number;
  /** Annual MLO fee reduction, %, applied at each model-year anniversary. */
  feeDecline: number;
  /** Share of in-scope incumbent costs retired at full scope, %. */
  retirement: number;
  /** Month the agreed services go live, 1 to 24. */
  goLive: number;
  /** Months from go-live to full scope, 1 to 24. */
  ramp: number;
  /** One-time transition cost, $K. */
  transition: number;
  /** Additional monthly overlap cost while scope is partial, $K. */
  overlap: number;
  /** Months the transition cost is paid over, no interest. */
  paymentMonths: number;
};

export type WorkflowInputs = {
  /** Annual transactions. */
  volume: number;
  /** Current labor minutes per transaction. */
  before: number;
  /** Labor minutes per transaction with MLO, including review. */
  after: number;
  /** Fully loaded hourly labor cost, $. */
  hourly: number;
  /** Incremental technology cost per transaction, $. */
  tech: number;
  /** Share of positive labor savings realized as cash, %. */
  realization: number;
};

export type Inputs = MemberInputs & WorkflowInputs;
export type MemberKey = keyof MemberInputs;
export type WorkflowKey = keyof WorkflowInputs;
export type InputKey = keyof Inputs;

export const workflowDefaults: WorkflowInputs = { volume: 20000, before: 12, after: 4, hourly: 45, tech: 0.75, realization: 100 };

/**
 * The law firm defaults share their core inputs with the investor scenario
 * lab v2. The transition, overlap, go-live and ramp values, and the whole
 * corporate example, are hypothetical, not customer data.
 */
export const defaults: Record<Audience, Inputs> = {
  law: {
    revenue: 9000,
    profit: 3250,
    partners: 5,
    total: 5750,
    eligible: 2570,
    discount: 10,
    baselineGrowth: 0,
    feeDecline: 3,
    retirement: 100,
    goLive: 3,
    ramp: 4,
    transition: 100,
    overlap: 15,
    paymentMonths: 1,
    ...workflowDefaults,
  },
  corp: {
    revenue: 0,
    profit: 0,
    partners: 0,
    total: 2400,
    eligible: 1200,
    discount: 10,
    baselineGrowth: 0,
    feeDecline: 3,
    retirement: 100,
    goLive: 3,
    ramp: 4,
    transition: 60,
    overlap: 10,
    paymentMonths: 1,
    ...workflowDefaults,
  },
};

/** Inputs that only a law firm has. */
export const LAW_ONLY: MemberKey[] = ["revenue", "profit", "partners"];
export const INTEGER_KEYS: InputKey[] = ["partners", "goLive", "ramp", "paymentMonths"];
export const WORKFLOW_KEYS = Object.keys(workflowDefaults) as WorkflowKey[];

/** The accepted range of every member input, as in the reference. */
const RANGES: Record<MemberKey, [string, number, number]> = {
  revenue: ["Annual firm revenue", 0, 1_000_000],
  profit: ["Current annual partner profit", 0, 1_000_000],
  partners: ["Equity partners", 1, 10_000],
  total: ["Total annual operating expenses", 0, 1_000_000],
  eligible: ["Operating expenses within MLO scope", 0, 1_000_000],
  discount: ["Initial fee reduction", 0, 100],
  baselineGrowth: ["Annual growth in baseline costs", -20, 30],
  feeDecline: ["Annual MLO fee reduction", -20, 30],
  retirement: ["In-scope costs retired at full scope", 0, 100],
  goLive: ["Go-live month", 1, 24],
  ramp: ["Months to full scope", 1, 24],
  transition: ["One-time transition cost", 0, 100_000],
  overlap: ["Monthly overlap cost", 0, 100_000],
  paymentMonths: ["Transition payment months", 1, 60],
};

/** Throws a readable error when the member assumptions conflict or fall outside their range. */
export function validate(a: MemberInputs, audience: Audience): void {
  for (const key of Object.keys(RANGES) as MemberKey[]) {
    if (audience === "corp" && LAW_ONLY.includes(key)) continue;
    const [label, min, max] = RANGES[key];
    const v = a[key];
    if (!Number.isFinite(v) || v < min || v > max) throw new Error(`${label} must be between ${min.toLocaleString("en-US")} and ${max.toLocaleString("en-US")}`);
    if (INTEGER_KEYS.includes(key) && !Number.isInteger(v)) throw new Error(`${label} must be a whole number`);
  }
  if (a.eligible > a.total) throw new Error("Operating expenses within MLO scope cannot exceed total operating expenses");
  if (audience === "law" && Math.abs(a.revenue - a.total - a.profit) > 0.001)
    throw new Error("Firm revenue minus total operating expenses must equal current partner profit");
}

/** The partner profit that reconciles revenue and total expenses, or null when expenses exceed revenue. */
export function reconciledProfit(a: MemberInputs): number | null {
  const p = a.revenue - a.total;
  return p >= 0 ? p : null;
}

export type MonthRow = {
  month: number;
  /** Share of agreed scope active, 0 to 1. */
  scope: number;
  baseline: number;
  /** Out-of-scope costs the client keeps. */
  retained: number;
  /** In-scope costs not yet retired. */
  residual: number;
  fee: number;
  overlap: number;
  transition: number;
  /** Retained + residual + fee + overlap. */
  operating: number;
  /** Operating + transition: total cash cost with MLO. */
  after: number;
  /** Baseline minus total cash cost. */
  saving: number;
  cumulative: number;
};

export type YearRow = {
  year: number;
  baseline: number;
  retained: number;
  residual: number;
  fee: number;
  overlap: number;
  transition: number;
  after: number;
  saving: number;
  cumulative: number;
};

export type Result = {
  rows: MonthRow[];
  annual: YearRow[];
  /** First full-scope month, after all transition payments, from which cumulative savings stay nonnegative; null if none in 60 months. */
  breakEven: number | null;
  /** Annual savings at full scope on year-one pricing, before transition and overlap. */
  steady: number;
  /** The largest cumulative shortfall against the baseline, as a positive number. */
  peak: number;
};

export const MONTHS = 60;

/** Monthly cash model over five years. Fees and baseline costs step on each model-year anniversary. */
export function model(a: MemberInputs): Result {
  let cumulative = 0;
  const rows: MonthRow[] = [];
  for (let m = 1; m <= MONTHS; m++) {
    const y = Math.floor((m - 1) / 12);
    const g = (1 + a.baselineGrowth / 100) ** y;
    const eligible = (a.eligible * g) / 12;
    const retained = ((a.total - a.eligible) * g) / 12;
    const baseline = eligible + retained;
    const scope = Math.min(1, Math.max(0, (m - a.goLive + 1) / a.ramp));
    const residual = eligible * (1 - (scope * a.retirement) / 100);
    const fee = ((a.eligible * (1 - a.discount / 100) * (1 - a.feeDecline / 100) ** y) / 12) * scope;
    const overlap = scope > 0 && scope < 1 ? a.overlap : 0;
    const transition = m <= a.paymentMonths ? a.transition / a.paymentMonths : 0;
    const operating = retained + residual + fee + overlap;
    const after = operating + transition;
    const saving = baseline - after;
    cumulative += saving;
    rows.push({ month: m, scope, baseline, retained, residual, fee, overlap, transition, operating, after, saving, cumulative });
  }
  const annual: YearRow[] = Array.from({ length: 5 }, (_, i) => {
    const r = rows.slice(i * 12, i * 12 + 12);
    const sum = (k: keyof MonthRow) => r.reduce((n, x) => n + x[k], 0);
    return {
      year: i + 1,
      baseline: sum("baseline"),
      retained: sum("retained"),
      residual: sum("residual"),
      fee: sum("fee"),
      overlap: sum("overlap"),
      transition: sum("transition"),
      after: sum("after"),
      saving: sum("saving"),
      cumulative: r[11].cumulative,
    };
  });
  const stable = rows.findIndex(
    (r, i) => i >= a.paymentMonths - 1 && r.scope === 1 && r.cumulative >= 0 && rows.slice(i).every((x) => x.cumulative >= 0),
  );
  return {
    rows,
    annual,
    breakEven: stable < 0 ? null : stable + 1,
    steady: a.eligible * (a.retirement / 100 - 1 + a.discount / 100),
    peak: Math.max(0, ...rows.map((r) => -r.cumulative)),
  };
}

/** Year-one annual MLO fee at full scope. */
export const initialFee = (a: MemberInputs) => a.eligible * (1 - a.discount / 100);

/**
 * The full-year illustration used in the presentations: every service at full
 * scope for the whole year, no ramp and no overlap.
 */
export function fullYear(a: MemberInputs) {
  const recurring = a.eligible * (a.retirement / 100 - 1 + a.discount / 100);
  return {
    eligible: a.eligible,
    fee: initialFee(a),
    recurring,
    transition: a.transition,
    net: recurring - a.transition,
    /** Law firms: partner profit per equity partner now, and at full scope before transition, revenue unchanged. */
    perPartnerBefore: a.partners > 0 ? a.profit / a.partners : null,
    perPartnerAfter: a.partners > 0 ? (a.profit + recurring) / a.partners : null,
  };
}

export type StressCase = { name: string; change: string; inputs: MemberInputs; result: Result };

/** The base case and two stress tests. Not probabilities or approved terms. */
export function stressCases(a: MemberInputs): StressCase[] {
  const slower = {
    ...a,
    goLive: Math.min(24, a.goLive + 3),
    ramp: Math.min(24, a.ramp + 3),
    retirement: Math.max(0, a.retirement - 10),
    transition: a.transition * 1.5,
  };
  const faster = { ...a, goLive: Math.max(1, a.goLive - 1), ramp: Math.max(1, a.ramp - 2), transition: a.transition * 0.75 };
  return [
    { name: "Base", change: "The assumptions as entered", inputs: a, result: model(a) },
    {
      name: "Slower, higher cost",
      change: "Go-live 3 months later, 3 more months to full scope, 10 points fewer costs retired, transition cost 50% higher",
      inputs: slower,
      result: model(slower),
    },
    {
      name: "Faster, lower cost",
      change: "Go-live 1 month earlier, full scope 2 months sooner, transition cost 25% lower",
      inputs: faster,
      result: model(faster),
    },
  ];
}

/** Throws when a workflow input is negative, not a number, or realization exceeds 100%. */
export function validateWorkflow(w: WorkflowInputs): void {
  for (const k of WORKFLOW_KEYS) if (!Number.isFinite(w[k]) || w[k] < 0) throw new Error("Enter workflow values of zero or more");
  if (w.realization > 100) throw new Error("Realization cannot exceed 100%");
}

/**
 * One repeatable process, independent of the MLO fee model. Realization applies
 * to positive labor savings only; incremental technology cost is deducted in full.
 */
export function workflow(w: WorkflowInputs) {
  const current = (((w.volume * w.before) / 60) * w.hourly) / 1000;
  const after = (w.volume * ((w.after / 60) * w.hourly + w.tech)) / 1000;
  const laborSaved = (((w.volume * (w.before - w.after)) / 60) * w.hourly) / 1000;
  const techCost = (w.volume * w.tech) / 1000;
  const realized = Math.min(0, laborSaved) + (Math.max(0, laborSaved) * w.realization) / 100 - techCost;
  const hours = (w.volume * (w.before - w.after)) / 60;
  return { current, after, laborSaved, techCost, realized, hours };
}
