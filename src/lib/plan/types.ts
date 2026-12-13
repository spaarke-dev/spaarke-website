/**
 * Business Planning Lab contracts (BP-01, Phase 4, task 040).
 * Narrative and rules: projects/business-planning-lab/notes/contracts.md.
 *
 * One monthly engine for the management plan. It runs the investor engine's
 * cohort kernel for revenue and delivery, adds the schedules around it, and
 * assembles the three statements from schedule lines. Pure TypeScript, no I/O
 * and no default figures: plan inputs come from private storage, tests use the
 * synthetic fixture. Money is USD thousands (K) throughout; rates are
 * percentage points; months run 1 to 60 from the plan's first month.
 */

import { INVESTOR_ENGINE_VERSION, type InvestorInputs, type InvestorKey } from "@/lib/scenario/investor";
import { INVESTOR_V5_ENGINE_VERSION, type CommercialSection, type CostMonth, type FeeMonth, type InvestorV5Key, type InvestorV5Numbers, type V50503Key, type V50504Key } from "@/lib/scenario/commercial/types";

export const PLAN_ENGINE_VERSION = "plan-v1";
/** The cohort kernel a legacy-mode plan runs on. A plan saved on another version is recomputed only by an explicit migration. */
export const PLAN_OPERATING_ENGINE = INVESTOR_ENGINE_VERSION;
/** The kernel and providers a commercial-mode plan runs on (BP-02 FR-78). */
export const PLAN_COMMERCIAL_ENGINE = INVESTOR_V5_ENGINE_VERSION;
/** Legacy mode: the investor-v4 drivers, no commercial section. */
export const PLAN_SCHEMA_VERSION = 1;
/** Commercial mode (BP-02 task 083, contract C7): the investor-v5 drivers and a commercial section. */
export const PLAN_SCHEMA_V2 = 2;
export type PlanSchemaVersion = typeof PLAN_SCHEMA_VERSION | typeof PLAN_SCHEMA_V2;
export const HORIZON_MONTHS = 60;

/** A value for each month 1 to 60, index 0 is month 1. */
export type Series = number[];
export const emptySeries = (): Series => Array.from({ length: HORIZON_MONTHS }, () => 0);

// ---------------------------------------------------------------------------
// Accounts and sign convention (design BP-R07)
// ---------------------------------------------------------------------------

export type Statement = "pl" | "bs" | "cf";
/** Flows sum over a period; balances take the period's last month. */
export type Rollup = "flow" | "balance";

/**
 * Sign convention: revenues and inflows positive; costs are positive in
 * schedules and subtracted in the P&L; assets, liabilities and equity
 * positive (contra accounts negative); cash-flow outflows negative.
 * Subtotals are computed by the statement engine, never entered.
 */
export const ACCOUNTS = [
  // Income statement
  { id: "pl.revenue.external", statement: "pl", label: "External service revenue", sign: 1 },
  { id: "pl.delivery.personnel", statement: "pl", label: "Delivery: personnel", sign: -1 },
  { id: "pl.delivery.technology", statement: "pl", label: "Delivery: technology", sign: -1 },
  { id: "pl.delivery.other", statement: "pl", label: "Delivery: other", sign: -1 },
  { id: "pl.gross", statement: "pl", label: "Gross profit", sign: 1, subtotal: true },
  { id: "pl.central.aggregate", statement: "pl", label: "Central budget (aggregate)", sign: -1 },
  { id: "pl.central.payroll", statement: "pl", label: "Central payroll", sign: -1 },
  { id: "pl.central.burden", statement: "pl", label: "Payroll taxes and benefits", sign: -1 },
  { id: "pl.central.nonpayroll", statement: "pl", label: "Central nonpayroll expense", sign: -1 },
  { id: "pl.central.growth", statement: "pl", label: "Unallocated growth budget", sign: -1 },
  { id: "pl.central.adjustment", statement: "pl", label: "Reference reconciliation adjustment", sign: -1 },
  { id: "pl.launch", statement: "pl", label: "Launch and transition expense", sign: -1 },
  { id: "pl.ebitda", statement: "pl", label: "Management planning EBITDA", sign: 1, subtotal: true },
  { id: "pl.da", statement: "pl", label: "Depreciation and amortization", sign: -1 },
  { id: "pl.ebit", statement: "pl", label: "EBIT", sign: 1, subtotal: true },
  { id: "pl.interest", statement: "pl", label: "Interest and debt fees", sign: -1 },
  { id: "pl.issuance", statement: "pl", label: "Equity issuance costs expensed", sign: -1 },
  { id: "pl.tax", statement: "pl", label: "Income tax", sign: -1 },
  { id: "pl.netIncome", statement: "pl", label: "Net income", sign: 1, subtotal: true },
  // Balance sheet
  { id: "bs.cash", statement: "bs", label: "Cash", sign: 1 },
  { id: "bs.ar", statement: "bs", label: "Accounts receivable", sign: 1 },
  // Commercial mode (BP-02 task 084): earned and not yet billed. Always zero in legacy mode, where billed equals earned.
  { id: "bs.contractAssets", statement: "bs", label: "Contract assets (unbilled revenue)", sign: 1 },
  { id: "bs.otherWC", statement: "bs", label: "Other working capital", sign: 1 },
  { id: "bs.fixedGross", statement: "bs", label: "Fixed assets at cost", sign: 1 },
  { id: "bs.accumDep", statement: "bs", label: "Accumulated depreciation", sign: -1 },
  { id: "bs.otherAssets", statement: "bs", label: "Other assets", sign: 1 },
  { id: "bs.totalAssets", statement: "bs", label: "Total assets", sign: 1, subtotal: true },
  { id: "bs.ap", statement: "bs", label: "Accounts payable", sign: 1 },
  // Commercial mode: billed and not yet earned. Always zero in legacy mode.
  { id: "bs.contractLiabilities", statement: "bs", label: "Contract liabilities (billed in advance)", sign: 1 },
  { id: "bs.taxPayable", statement: "bs", label: "Accrued tax", sign: 1 },
  { id: "bs.interestPayable", statement: "bs", label: "Accrued interest", sign: 1 },
  { id: "bs.debt", statement: "bs", label: "Debt", sign: 1 },
  { id: "bs.otherLiabilities", statement: "bs", label: "Other liabilities", sign: 1 },
  { id: "bs.paidIn", statement: "bs", label: "Paid-in capital", sign: 1 },
  { id: "bs.retained", statement: "bs", label: "Retained earnings", sign: 1 },
  { id: "bs.totalLiabilitiesEquity", statement: "bs", label: "Total liabilities and equity", sign: 1, subtotal: true },
  // Cash flow, direct presentation
  { id: "cf.receipts", statement: "cf", label: "Receipts from clients", sign: 1 },
  { id: "cf.suppliers", statement: "cf", label: "Payments to suppliers", sign: -1 },
  { id: "cf.payroll", statement: "cf", label: "Payroll and benefits paid", sign: -1 },
  { id: "cf.launch", statement: "cf", label: "Launch and working capital paid", sign: -1 },
  { id: "cf.tax", statement: "cf", label: "Tax paid", sign: -1 },
  { id: "cf.interest", statement: "cf", label: "Interest paid", sign: -1 },
  { id: "cf.operating", statement: "cf", label: "Cash from operations", sign: 1, subtotal: true },
  { id: "cf.capex", statement: "cf", label: "Capital expenditure", sign: -1 },
  { id: "cf.investing", statement: "cf", label: "Cash from investing", sign: 1, subtotal: true },
  { id: "cf.equity", statement: "cf", label: "Equity proceeds", sign: 1 },
  { id: "cf.issuanceCosts", statement: "cf", label: "Issuance costs", sign: -1 },
  { id: "cf.debtDraw", statement: "cf", label: "Debt drawn", sign: 1 },
  { id: "cf.debtRepay", statement: "cf", label: "Debt repaid", sign: -1 },
  { id: "cf.distributions", statement: "cf", label: "Distributions", sign: -1 },
  { id: "cf.financing", statement: "cf", label: "Cash from financing", sign: 1, subtotal: true },
  { id: "cf.netChange", statement: "cf", label: "Net change in cash", sign: 1, subtotal: true },
  // Cash flow, indirect bridge to operating cash (reconciled to the direct total)
  { id: "cf.ind.netIncome", statement: "cf", label: "Net income", sign: 1, bridge: true },
  { id: "cf.ind.da", statement: "cf", label: "Add back depreciation", sign: 1, bridge: true },
  { id: "cf.ind.ar", statement: "cf", label: "Change in receivables", sign: 1, bridge: true },
  { id: "cf.ind.contractAssets", statement: "cf", label: "Change in contract assets", sign: 1, bridge: true },
  { id: "cf.ind.contractLiabilities", statement: "cf", label: "Change in contract liabilities", sign: 1, bridge: true },
  { id: "cf.ind.otherWC", statement: "cf", label: "Change in other working capital", sign: 1, bridge: true },
  { id: "cf.ind.ap", statement: "cf", label: "Change in payables", sign: 1, bridge: true },
  { id: "cf.ind.accruals", statement: "cf", label: "Change in accrued tax and interest", sign: 1, bridge: true },
  { id: "cf.ind.debtFees", statement: "cf", label: "Issuance and debt fees paid in financing", sign: 1, bridge: true },
  { id: "cf.ind.operating", statement: "cf", label: "Cash from operations (indirect)", sign: 1, subtotal: true, bridge: true },
] as const satisfies readonly AccountDef[];

export type AccountDef = {
  id: string;
  statement: Statement;
  label: string;
  /** +1 adds to its section, -1 is shown positive and subtracted. */
  sign: 1 | -1;
  /** Computed by the statement engine; no schedule line may post to it. */
  subtotal?: true;
  /** Part of the indirect operating-cash bridge, not the direct statement. */
  bridge?: true;
};
export type AccountId = (typeof ACCOUNTS)[number]["id"];

/** Accounts only a commercial-mode plan can move (BP-02 task 084); legacy views and exports leave them out. */
export const COMMERCIAL_ACCOUNTS: ReadonlySet<string> = new Set(["bs.contractAssets", "bs.contractLiabilities", "cf.ind.contractAssets", "cf.ind.contractLiabilities"]);
/** The accounts a plan's statements show: every account in commercial mode, all but the contract balances in legacy mode. */
export const accountsFor = (p: { schemaVersion: number }) => ACCOUNTS.filter((a) => p.schemaVersion === PLAN_SCHEMA_V2 || !COMMERCIAL_ACCOUNTS.has(a.id));

export const rollupOf = (id: AccountId): Rollup => (id.startsWith("bs.") ? "balance" : "flow");

// ---------------------------------------------------------------------------
// Dimensions and extension points
// ---------------------------------------------------------------------------

/**
 * Optional dimensions on a schedule line. BP-01 fills `function` and `group`
 * only. `entityId`, `counterparty`, `costCenter` and `serviceLine` are
 * reserved for the per-MSO, consolidation and actuals modules; no code in
 * this phase sets them, and the statement engine sums across them.
 */
export type Dimensions = {
  /** "central" (Spaarke) or "delivery" (the network's external operations). */
  group?: "central" | "delivery" | "financing";
  function?: string;
  /** Reserved: a Firm-MSO or legal entity. Never created in BP-01. */
  entityId?: string;
  /** Reserved: the other side of an intercompany line, for eliminations. */
  counterparty?: string;
  /** Reserved. */
  costCenter?: string;
  /** Reserved. */
  serviceLine?: string;
};

/** Where a figure came from: an input path, a schedule row or the reference. */
export type SourceRef = { kind: "input" | "schedule" | "reference" | "seed"; path: string };

// ---------------------------------------------------------------------------
// Plan inputs
// ---------------------------------------------------------------------------

export type Seed =
  | { kind: "reference"; id: string; version: string }
  | { kind: "assumption-set"; program: string; version: string; /** Commercial mode: the v5 set's engine. Absent on legacy seeds. */ engine?: string }
  | { kind: "plan"; planId: string; version: number };

/** Network and cohort drivers (BP-R03). */
export type OperatingPlan = {
  /**
   * The investor engine's inputs: fees, margins, declines, ramp, floor,
   * launches, launch expense, collection lag, central budget aggregates.
   * The kernel reads them exactly as the investor lab does.
   */
  drivers: InvestorInputs;
  /** Annual counts on the legacy schedule, or explicit launch months (1 to 60, one entry per launch). */
  launches: { mode: "annual" } | { mode: "monthly"; months: number[] };
  /** Per-cohort overrides; a cohort is one launch, numbered in launch order from 1. */
  cohortOverrides: CohortOverride[];
  /** Shares of delivery cost, in percentage points summing to 100. */
  deliverySplit: { personnel: number; technology: number; other: number };
  /** Optional signed full-scope value, only from an explicit schedule; never called ARR. */
  signedValue?: Series;
};

/**
 * The flat investor-v5 keys a commercial-mode plan holds in its commercial
 * section instead of its drivers (C7): pricing, fee components, cost lines,
 * floors, billing and the funding choice. One place for each term.
 */
export const SECTION_KEYS = [
  "comparableBaseline",
  "pricingBasis",
  "priceAdjustment",
  "baseFee",
  "optionFees",
  "includedUnits",
  "expectedUnits",
  "overageRate",
  "dedicatedLoadedCost",
  "dedicatedMarkup",
  "dedicatedInCost",
  "reimbursables",
  "credits",
  "feeEscalation",
  "avoidedInvestment",
  "costPersonnel",
  "costTechnology",
  "costOther",
  "costDecline",
  "deliveryFloor",
  "resourceFloor",
  "assuranceCost",
  "readinessLag",
  "retirementLag",
  "baseBilling",
  "optionBilling",
  "advanceMonths",
  "fundingMode",
  "seedAmount",
  "seedMonth",
  "minimumLiquidity",
] as const satisfies readonly InvestorV5Key[];
export type SectionKey = (typeof SECTION_KEYS)[number];

/**
 * A commercial-mode plan's drivers: the v5 inputs less those its commercial
 * section holds, and less the engine 05.03 investor-analysis keys (target VCP,
 * attrition, member alternatives) and 05.04 keys (firm mix, launch driver,
 * revenue target), which plans do not carry in release 1. A plan seeded from
 * a set with a target VCP holds the resulting base fee.
 */
export type PlanDriversV5 = Omit<InvestorV5Numbers, SectionKey | V50503Key | V50504Key>;

/**
 * The drivers both modes share: launches, ramp, central budget, capacity,
 * launch expense, working capital, collections, reserve. The schedules after
 * the operating one read only these.
 */
export type SharedDriverKey = Extract<keyof PlanDriversV5, InvestorKey>;
export type SharedDrivers = Pick<InvestorInputs, SharedDriverKey>;

/** A scenario's patch: v4 keys on a legacy-mode plan, v5 keys on a commercial-mode plan. */
export type DriverPatch = Partial<Record<InvestorKey | InvestorV5Key, number>>;

/** Commercial mode: the same network inputs, with v5 drivers and per-cohort timing only. */
export type OperatingPlanV5 = Omit<OperatingPlan, "drivers" | "cohortOverrides" | "deliverySplit"> & {
  drivers: PlanDriversV5;
  /** Price and cost belong to the commercial section; a cohort may change its timing only. */
  cohortOverrides: CohortOverrideV5[];
};

export type CohortOverrideV5 = Pick<CohortOverride, "cohort" | "activationRamp" | "collectionLag" | "stopMonth">;

export type CohortOverride = {
  cohort: number;
  fee?: number;
  initialMargin?: number;
  feeDecline?: number;
  costDecline?: number;
  activationRamp?: number;
  collectionLag?: number;
  /** A reviewed stop month; absent means no churn is modeled for the cohort. */
  stopMonth?: number;
};

export type BudgetMode = "legacy-aggregate" | "detailed" | "stepped-capacity";

/** A position, never a named person (BP-R04). */
export type Role = {
  id: string;
  title: string;
  function: string;
  startMonth: number;
  /** Inclusive; null runs to the horizon. */
  endMonth: number | null;
  fte: number;
  /** Annual base salary, K, before payroll burden. */
  baseSalary: number;
  /** Annual increase, percentage points, applied on each anniversary of the start month. */
  annualIncrease: number;
  /** Overrides the plan's burden rate for this role. */
  burdenPct?: number;
};

export type ExpenseLine = {
  id: string;
  label: string;
  function: string;
  /** Seed category from the reference indirect list, or a new one. */
  category: string;
  startMonth: number;
  endMonth: number | null;
  /**
   * K per year for years 1 to 5 (each spread evenly over its months; later
   * years repeat the last one, grown by `growth`), or K for each month.
   */
  amounts: { kind: "annual"; byYear: number[] } | { kind: "monthly"; values: Series };
  /** Annual growth after the last year given, percentage points. Ignored for monthly amounts. */
  growth: number;
  /** Months between expense and payment; 0 pays in month. */
  paymentLag: number;
};

export type CentralBudgetPlan = {
  mode: BudgetMode;
  /** Payroll taxes and benefits as a share of base salary, percentage points. Never applied to nonpayroll lines. */
  burdenPct: number;
  roles: Role[];
  expenses: ExpenseLine[];
  /** Years 3 to 5 grow at this rate as an unallocated line until roles and expenses cover it. */
  unallocatedGrowth: number;
  /** Explicit reconciliation to the reference aggregate, K by year, shown as its own line. */
  referenceAdjustment: number[];
};

export type LaunchCostPlan = {
  /** Shares of per-launch expense by category, percentage points summing to 100. */
  categories: { setup: number; transition: number; migration: number };
};

export type WorkingCapitalPlan = {
  /** Payment lag in months by cost class; payroll is paid in month. */
  payableLag: { delivery: number; nonpayroll: number; launch: number };
  /** Other working capital stays a permanent asset unless released on a schedule. */
  otherWCRelease: { mode: "permanent" } | { mode: "schedule"; months: Series };
};

export type CapexEvent = {
  id: string;
  label: string;
  month: number;
  amount: number;
  inServiceMonth: number;
  lifeMonths: number;
};

export type CapexPlan = {
  /** Nothing is capitalized until a policy is approved. */
  policyApproved: boolean;
  events: CapexEvent[];
};

export type TaxPlan = {
  /** Off by default pending finance approval; exclusions are reported. */
  enabled: boolean;
  /** Finance has reviewed the tax approach, on or off. Unreviewed blocks approval. */
  reviewed: boolean;
  ratePct: number;
  lossCarryforward: boolean;
  /** Months of the year (1 to 12) in which the accrued tax is paid. */
  paymentMonths: number[];
};

export type FundingStatus = "proposed" | "committed" | "received";

export type FundingEvent = {
  id: string;
  label: string;
  month: number;
  instrument: "equity" | "debt";
  proceeds: number;
  issuanceCosts: number;
  status: FundingStatus;
  /** Only included events enter cash. */
  included: boolean;
  /** Debt only. */
  ratePct?: number;
  /** Debt only: explicit principal repayments by month. */
  repayments?: { month: number; amount: number }[];
  /** Debt only: months between interest accrual and payment. */
  interestLag?: number;
};

export type FinancingPlan = {
  events: FundingEvent[];
  distributions: { month: number; amount: number }[];
};

/** Opening balances; missing values block approval (FR-59). */
export type OpeningBalances = {
  cash: number;
  ar: number;
  otherWC: number;
  fixedGross: number;
  accumDep: number;
  otherAssets: number;
  ap: number;
  taxPayable: number;
  interestPayable: number;
  debt: number;
  otherLiabilities: number;
  paidIn: number;
  retained: number;
};

export type ReservePolicy = { kind: "percent-of-peak"; pct: number } | { kind: "fixed"; amount: number };

type PlanInputsCommon = {
  currency: "USD";
  unit: "USD_K";
  horizonMonths: typeof HORIZON_MONTHS;
  /** "YYYY-MM" of month 1; null until finance sets it (blocks approval). */
  fiscalStart: string | null;
  centralBudget: CentralBudgetPlan;
  launchCosts: LaunchCostPlan;
  workingCapital: WorkingCapitalPlan;
  capex: CapexPlan;
  tax: TaxPlan;
  financing: FinancingPlan;
  /** null until supplied; the engine then uses zeros and flags them. */
  openingBalances: OpeningBalances | null;
  reserve: ReservePolicy;
  /** Open accounting policies, recorded so reports can disclose them. */
  policies: {
    revenueBasis: "gross" | "net" | "unresolved";
    issuanceCosts: "reduce-paid-in" | "expense";
  };
  /** The historical planning estimate, carried for comparison only (never a raise). */
  legacyEstimate?: number;
};

/** Legacy mode (schema 1): the investor-v4 drivers. Unchanged by BP-02. */
export type PlanInputsV1 = PlanInputsCommon & {
  schemaVersion: typeof PLAN_SCHEMA_VERSION;
  operating: OperatingPlan;
  commercial?: undefined;
};

/** Commercial mode (schema 2, contract C7): v5 drivers and the commercial section the v5 providers read. */
export type PlanInputsV2 = PlanInputsCommon & {
  schemaVersion: typeof PLAN_SCHEMA_V2;
  operating: OperatingPlanV5;
  commercial: CommercialSection;
  /**
   * Input paths staff have flagged illustrative (BP-02 task 085): figures
   * still to be confirmed. Approval is blocked while any remain.
   */
  illustrative: string[];
};

/** Funding event IDs the commercial funding choice drives (BP-02 task 085). */
export const SEED_EVENT_ID = "seed";
export const AUTO_EVENT_ID = "initial-equity";

export type PlanInputs = PlanInputsV1 | PlanInputsV2;

export const isCommercial = (p: PlanInputs): p is PlanInputsV2 => p.schemaVersion === PLAN_SCHEMA_V2;
/** The operating engine a plan's inputs run on; results from different engines never compare. */
export const operatingEngineOf = (p: PlanInputs): string => (isCommercial(p) ? PLAN_COMMERCIAL_ENGINE : PLAN_OPERATING_ENGINE);

/** A named variant of a plan: a patch over its drivers, recomputed on the same engine. */
export type PlanScenario = {
  id: string;
  label: string;
  kind: "base" | "downside" | "accelerated" | "custom";
  /** v4 keys on a legacy-mode plan; v5 keys, section keys included, on a commercial-mode plan. */
  drivers: DriverPatch;
};

// ---------------------------------------------------------------------------
// Schedules and providers
// ---------------------------------------------------------------------------

export type ScheduleId =
  | "operating"
  | "workforce"
  | "expenses"
  | "workingCapital"
  | "capex"
  | "tax"
  | "financing";

/** One traceable row: what it posts to, where it came from, its 60 values. */
export type ScheduleLine = {
  id: string;
  label: string;
  account: AccountId;
  values: Series;
  source: SourceRef;
  dims?: Dimensions;
  /**
   * Cost lines only: months from expense to payment. The working-capital
   * schedule turns every cost line into cash with it, or with its class lag
   * when absent. Payroll and burden are 0.
   */
  paymentLag?: number;
  /**
   * An expense whose cash is paid in financing (issuance and debt fees): the
   * indirect cash flow adds it back, since financing already shows the cash.
   */
  paidInFinancing?: true;
};

export type PlanningWarning = {
  code: string;
  /** Plain text, no figures from the plan. */
  message: string;
  months?: number[];
  source?: SourceRef;
};

export type ScheduleResult = {
  schedule: ScheduleId;
  /**
   * Flow lines posted to P&L and cash-flow accounts, as positive amounts in
   * the account's direction: a cost or a cash outflow is positive on an
   * account whose sign is -1. A negative value reverses it (a release of
   * working capital on cf.launch, a tax benefit on pl.tax).
   */
  lines: ScheduleLine[];
  /**
   * Closing balances by month for the balance-sheet accounts this schedule
   * owns, opening balances included: each opening balance belongs to the
   * schedule that moves it. Cash and retained earnings are the statement
   * engine's; it adds nothing else, so nothing is plugged.
   */
  balances: ScheduleLine[];
  warnings: PlanningWarning[];
  /** Point-in-time counts such as headcount and FTE; summed nowhere, the last month of a period is its value. */
  metrics?: Record<string, Series>;
};

/** Monthly network operating facts behind the operating schedule's lines. */
export type OperatingMonth = {
  month: number;
  launched: number;
  /** Live cohorts this month. */
  active: number;
  /** Cohorts at full activation. */
  fullScope: number;
  /** Annualized fees at full contracted scope. */
  contractedFees: number;
  /** Annualized fees at the activated share of scope. */
  activatedFees: number;
  /** Recognized (earned) external revenue. */
  revenue: number;
  /**
   * Commercial mode: invoiced this month under each component's billing term,
   * and the closing contract balances, per cohort and never netted across
   * cohorts. Absent in legacy mode, where billed equals earned.
   */
  billing?: { billed: number; contractAssets: number; contractLiabilities: number };
  collected: number;
  delivery: { personnel: number; technology: number; other: number };
  launchExpense: { setup: number; transition: number; migration: number };
  otherWCAdded: number;
  /** Signed full-scope value, only when the plan gives an explicit schedule; never called ARR. */
  signedValue?: number;
  /** Commercial mode: earned fees by component and delivery cost by line, for the fee and assurance reports. */
  commercial?: { fees: FeeMonth; costs: CostMonth };
  dims?: Dimensions;
};

/**
 * Produces the network's operating months. BP-01 registers one aggregate
 * provider on the investor cohort kernel; a per-MSO provider can register
 * beside it later and return the same rows with `dims.entityId` set.
 */
export type OperatingProvider = {
  id: string;
  /** The cohort kernel version it runs on. */
  engineVersion: string;
  calculate(inputs: PlanInputs, scenario?: PlanScenario): { months: OperatingMonth[]; schedule: ScheduleResult };
};

export type Schedule = (inputs: PlanInputs, context: ScheduleContext) => ScheduleResult;

/** Each schedule may read only those before it. */
export const SCHEDULE_ORDER: readonly ScheduleId[] = [
  "operating",
  "workforce",
  "expenses",
  "capex",
  "financing",
  "workingCapital",
  "tax",
];

/** What a schedule may read from earlier schedules. */
export type ScheduleContext = {
  /** The drivers the run uses: the plan's, patched by the scenario. Both modes share these. */
  drivers: SharedDrivers;
  operating: OperatingMonth[];
  /** Earlier schedules, run in the fixed order of SCHEDULE_ORDER. */
  results: Partial<Record<ScheduleId, ScheduleResult>>;
};

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export type PeriodKind = "month" | "quarter" | "year";

export type StatementPeriod = {
  kind: PeriodKind;
  /** 1-based within its kind. */
  index: number;
  firstMonth: number;
  lastMonth: number;
  values: Record<AccountId, number>;
};

export type CheckId =
  | "bs-balance"
  | "cash-rollforward"
  | "cfo-direct-indirect"
  | "ebitda-legacy"
  | "opening-balance"
  | "schedule-rollforward"
  | "contract-balances"
  | "no-subtotal-postings";

export type ReconciliationCheck = {
  id: CheckId;
  status: "pass" | "fail" | "skip";
  /** Largest absolute difference found, K. */
  maxDiff: number;
  failingMonths: number[];
  note?: string;
};

/** 0.01 dollars in K. */
export const CHECK_TOLERANCE_K = 0.00001;

export type FundingSummary = {
  /** Cumulative cash before any funding event. */
  preFinancingCumulative: Series;
  /** Closing cash with included funding events. */
  cashAfterFunding: Series;
  reserveTarget: number;
  peakDeficit: number;
  troughMonth: number;
  troughCash: number;
  /** First month closing cash falls below zero; null if never. */
  firstBreachMonth: number | null;
  restoreZero: number;
  restoreReserve: number;
  /**
   * Commercial mode (BP-02): the minimum cash balance from the funding
   * choice, a policy separate from the reserve, and what the schedule still
   * lacks to keep it, max(0, minimum - trough cash). Absent in legacy mode.
   */
  minimumCash?: number;
  restoreMinimum?: number;
  requirement24: number;
  requirement60: number;
  /** First month after which operating cash stays positive through month 60; null if not reached. */
  sustainedPositiveCfoMonth: number | null;
  /** The legacy planning estimate, shown only as a comparison. */
  legacyEstimate: number | null;
};

export type PlanResult = {
  engineVersion: typeof PLAN_ENGINE_VERSION;
  operatingEngineVersion: string;
  inputHash: string;
  scenarioId: string | null;
  operating: OperatingMonth[];
  schedules: Partial<Record<ScheduleId, ScheduleResult>>;
  statements: { months: StatementPeriod[]; quarters: StatementPeriod[]; years: StatementPeriod[] };
  funding: FundingSummary;
  checks: ReconciliationCheck[];
  warnings: PlanningWarning[];
};

// ---------------------------------------------------------------------------
// Plan records, review and publication
// ---------------------------------------------------------------------------

export type PlanStatus = "draft" | "under-review" | "approved" | "superseded";

/**
 * One saved version. Inputs and results are immutable blobs keyed by plan,
 * version and input hash; the record holds no figures.
 */
export type PlanRecord = {
  planId: string;
  version: number;
  parentVersion: number | null;
  name: string;
  status: PlanStatus;
  seed: Seed;
  /** The locked reference is read-only for everyone. */
  locked: boolean;
  engineVersion: string;
  operatingEngineVersion: string;
  inputHash: string;
  scenarios: PlanScenario[];
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  /** Who returned the version to draft, and why (task 059). */
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  /** The corrective plan for a funding shortfall, written when the version was submitted. */
  correctivePlan?: string;
  /** Storage ETag, for optimistic concurrency. */
  etag?: string;
  /** Reserved for actual-versus-budget; always absent in BP-01. */
  actualsRef?: never;
};

export type PlanAction = "create" | "save" | "submit" | "approve" | "reject" | "supersede" | "export" | "publish";

/** Audit event: ids, hashes and counts only, never figures or names of employees. */
export type PlanAuditEvent = {
  planId: string;
  version: number;
  action: PlanAction;
  by: string;
  at: string;
  inputHash: string;
  detail?: string;
};

/** Inputs whose absence blocks approval (FR-59). */
export const REQUIRED_FOR_APPROVAL = ["fiscalStart", "openingBalances", "tax.reviewed", "policies.revenueBasis"] as const;

/** An allowlisted, audience-safe view of an approved plan (FR-60). Locked in BP-01. */
export type ApprovedPublication = {
  planId: string;
  planVersion: number;
  engineVersion: string;
  publishedAt: string;
  allowedMetrics: Record<string, number>;
  allowedAssumptions: Record<string, number | string>;
  disclosures: string[];
};
