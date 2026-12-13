/**
 * Commercial model v2 (investor-v5, schema "commercial-v2"): types only.
 *
 * The contract is projects/commercial-v2/notes/contracts.md (task 070). No
 * calculation lives here and no figure: approved values come from private
 * assumption sets, tests use synthetic fixtures.
 *
 * Units: USD thousands (K) unless a field says otherwise; rates are percentage
 * points; volumes are weighted units per month; months run 1 to 60.
 */

import type { InvestorKey } from "../investor";

export const INVESTOR_V5_ENGINE_VERSION = "investor-v5";
export const COMMERCIAL_SCHEMA = "commercial-v2";

// ---------------------------------------------------------------------------
// C4. Flat investor inputs
// ---------------------------------------------------------------------------

/** v4 keys carried into v5 unchanged (46). */
export const V5_KEPT_KEYS = [
  "firmRevenue",
  "partnerProfit",
  "partners",
  "baselineGrowth",
  "costDecline",
  "workflowVolume",
  "beforeMinutes",
  "afterMinutes",
  "hourly",
  "techPerUnit",
  "realization",
  "small",
  "mid",
  "large",
  "smallFee",
  "largeFee",
  "targetFirms",
  "scaleMembers",
  "scaleBudget",
  "incrementalOverhead",
  "initialCapital",
  "direct1",
  "direct2",
  "indirectShare",
  "centralGrowth",
  "launches1",
  "launches2",
  "launches3",
  "launches4",
  "launches5",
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
  "launchExpense",
  "otherWorkingCapital",
  "collectionLag",
  "reserve",
  "openingCash",
] as const satisfies readonly InvestorKey[];

/** v4 keys that are converted or replaced, never read by v5 (7). */
export const V4_ONLY_KEYS = [
  // v4-only: the investor-v4 fields, named here only to map or drop them (contract C4).
  "transferable",
  "discount",
  "feeDecline",
  "initialMargin",
  "directLaborShare",
  "techShare",
  "portfolioMargin",
] as const satisfies readonly InvestorKey[];

/** Keys new in v5, in display order. */
export const V5_NEW_KEYS = [
  // Pricing and the fee bridge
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
  // Delivery cost, planned independently of price
  "costPersonnel",
  "costTechnology",
  "costOther",
  "smallCost",
  "largeCost",
  "resourceFloor",
  "assuranceCost",
  "readinessLag",
  "retirementLag",
  // Billing
  "baseBilling",
  "optionBilling",
  "advanceMonths",
  // Funding
  "fundingMode",
  "seedAmount",
  "seedMonth",
  "minimumLiquidity",
] as const;

/**
 * Keys new in engine release 05.03 (BP-03 tasks 021, 022 and 024), additive.
 * Each has a default that reproduces release 05.02 exactly (V5_0503_DEFAULTS).
 * A record that holds none of them was written for 05.02; `migrate` and the
 * set parser fill all of them with those defaults, a declared schema upgrade
 * rather than a silent fallback. BP-01 plans do not carry them (release 1).
 */
export const V5_0503_KEYS = [
  // Catalog pricing with a target VCP (task 021)
  "targetVcpMode",
  "targetVcp",
  // Attrition (task 022)
  "exitAfterMonths",
  // Member alternatives (task 024), "not entered" at zero
  "buildUpfront",
  "buildIncremental",
  "transitionCost",
  "newServiceRevenue",
  "newServiceMargin",
  "realizedMarginGain",
  "variableShareBaseline",
  "variableShareMlo",
] as const;

export type V50503Key = (typeof V5_0503_KEYS)[number];

/** The 05.03 defaults: with these, every output equals release 05.02. */
export const V5_0503_DEFAULTS: Readonly<Record<V50503Key, number>> = {
  targetVcpMode: 0,
  targetVcp: 0,
  exitAfterMonths: 0,
  buildUpfront: 0,
  buildIncremental: 0,
  transitionCost: 0,
  newServiceRevenue: 0,
  newServiceMargin: 0,
  realizedMarginGain: 0,
  variableShareBaseline: 0,
  variableShareMlo: 0,
};

export const INVESTOR_V5_KEYS = [...V5_KEPT_KEYS, ...V5_NEW_KEYS, ...V5_0503_KEYS] as const;

export type InvestorV5Key = (typeof INVESTOR_V5_KEYS)[number];
export type InvestorV5Inputs = Record<InvestorV5Key, number>;

/** Keys that may be negative (C3). */
export const V5_SIGNED_KEYS: readonly InvestorV5Key[] = ["priceAdjustment", "feeEscalation", "costDecline", "targetVcp"];

/** Keys that are codes: 0 or 1, or a billing term 0 to 2 (C3). */
export const V5_FLAG_KEYS: readonly InvestorV5Key[] = ["pricingBasis", "dedicatedInCost", "fundingMode", "targetVcpMode"];
export const V5_BILLING_KEYS: readonly InvestorV5Key[] = ["baseBilling", "optionBilling"];

/** Keys that must be whole numbers, beyond the v4 integer keys that are kept. */
export const V5_NEW_INTEGER_KEYS: readonly InvestorV5Key[] = [
  "pricingBasis",
  "dedicatedInCost",
  "readinessLag",
  "retirementLag",
  "baseBilling",
  "optionBilling",
  "advanceMonths",
  "fundingMode",
  "seedMonth",
  "targetVcpMode",
  "exitAfterMonths",
];

/** Inputs a set or plan may flag as illustrative; approval waits until each is resolved. */
export const V5_MATERIAL_KEYS: readonly InvestorV5Key[] = [
  "comparableBaseline",
  "priceAdjustment",
  "baseFee",
  "costPersonnel",
  "costTechnology",
  "costOther",
  "resourceFloor",
  "seedAmount",
];

// ---------------------------------------------------------------------------
// C2 and C7. Codes, components and cost lines
// ---------------------------------------------------------------------------

export const PRICING_BASIS = { relative: 0, catalogue: 1 } as const;
export type PricingBasis = "relative" | "catalogue";

export const BILLING_TERM = { sameMonth: 0, advance: 1, arrears: 2 } as const;
export type BillingTerm = "sameMonth" | "advance" | "arrears";

export const FUNDING_MODE = { fixedSeed: 0, autoSized: 1 } as const;
export type FundingMode = "fixedSeed" | "autoSized";

export type FeeComponentKind = "base" | "option" | "overage" | "dedicated" | "reimbursable" | "credit";

export type FeeComponent = {
  /** Unique within a plan or terms object. */
  id: string;
  kind: FeeComponentKind;
  label?: string;
  /** K per year at full scope. Not used for overage and dedicated, which have their own fields. */
  annual?: number;
  /** Overage: included weighted units per month at full activation. */
  includedUnits?: number;
  /** Overage: forecast accepted weighted units per month; a forecast, not actual acceptance. */
  expectedUnits?: number;
  /** Overage: dollars per weighted unit above included capacity. */
  unitRate?: number;
  /** Dedicated capacity: approved loaded cost, K per year. */
  loadedCost?: number;
  /** Dedicated capacity: markup in percent (a sensitivity, not a policy). */
  markup?: number;
  billing: BillingTerm;
  /** Months one advance invoice covers, 1 to 12. */
  advanceMonths?: number;
  /** Months after launch before the component starts; 0 by default. */
  startOffset?: number;
};

export type CostClassification = "personnel" | "technology" | "other";

/** Fixed lines are incurred in full from their start; activation lines follow the ramp and the delivery floor. */
export type CostDriver = "fixed" | "activation";

export type CostLine = {
  /** Unique within a plan or terms object. */
  id: string;
  label: string;
  classification: CostClassification;
  driver: CostDriver;
  /** K per year at full scope. */
  annual: number;
  /** Signed annual change in percent, applied on each cost anniversary; negative falls. The v4 cost decline enters as its negative. */
  annualChange: number;
  /** Months after launch before the line starts; 0 by default. */
  startOffset?: number;
  /** Disclosed classification note, e.g. that a legacy cost includes technology and shared services. */
  note?: string;
  /** The loaded cost of dedicated capacity, reported apart from personnel (C2.6). */
  dedicated?: boolean;
};

export type CostFloors = {
  /** Percent of full-scope cost incurred while a cohort ramps (v4 meaning). */
  deliveryFloor: number;
  /** Absolute annual external resource cost needed to meet commitments, K. */
  resourceFloor: number;
  /** Incremental annual assurance cost per live cohort, K, added once. */
  assuranceCost: number;
  /** Months from launch to readiness acceptance (release 1 proxy). */
  readinessLag: number;
  /** Months from launch to scheduled resource exit (release 1 proxy). */
  retirementLag: number;
};

export type FundingTerms = {
  mode: FundingMode;
  /** Fixed seed, K; used when mode is fixedSeed. */
  seedAmount: number;
  seedMonth: number;
  /** Minimum cash policy, K; separate from the reserve percentage. */
  minimumLiquidity: number;
  /** Reserve on the peak deficit, percent (auto-sized and its comparison). */
  reserve: number;
  openingCash: number;
};

/** The normalized object the providers read. Both input shapes adapt to it. */
export type CommercialTerms = {
  basis: PricingBasis;
  /** Normalized comparable annual member expense, K. */
  comparableBaseline: number;
  /** Signed percent against the baseline; used by the relative basis. */
  priceAdjustment: number;
  /** Signed percent on each contract anniversary; 0 means flat. */
  feeEscalation: number;
  /** Catalogue components; in the relative basis a single base component carries the fee. */
  components: FeeComponent[];
  costLines: CostLine[];
  floors: CostFloors;
  /** Collection lag after invoice, months. */
  collectionLag: number;
  /** Member's avoided independent investment, K per year (Capability Dividend, analytical). */
  avoidedInvestment: number;
};

/** BP-01 plan record schema 2: the optional commercial section (C7). */
export type CommercialSection = {
  pricing: { basis: PricingBasis; comparableBaseline: number; priceAdjustment: number; feeEscalation: number };
  components: FeeComponent[];
  costLines: CostLine[];
  floors: CostFloors;
  funding: Omit<FundingTerms, "reserve" | "openingCash">;
  avoidedInvestment: number;
  /**
   * Release 2 (task 092): the delivery service's capacity, in the planner's
   * workload units, and whether its readiness is projected. A shortfall blocks
   * approval. Absent on plans seeded before it; treated as adequate.
   */
  assurance?: {
    requiredCapacity: number;
    providedCapacity: number;
    projected: boolean;
    /** Task 093: a service quality or attorney-burden threshold is breached; claimed savings cannot be approved. */
    qualityBreach?: boolean;
  };
};

// ---------------------------------------------------------------------------
// C5. Providers
// ---------------------------------------------------------------------------

export type CohortMonthContext = {
  month: number;
  launchMonth: number;
  /** 0 in the launch month. */
  monthsLive: number;
  /** floor(monthsLive / 12). */
  contractYear: number;
  /** Earned service fraction, 0 to 1. */
  activation: number;
};

export type FeeMonth = {
  base: number;
  options: number;
  overage: number;
  dedicated: number;
  reimbursables: number;
  /** Shown as a positive amount and deducted in the total. */
  credits: number;
  /** Earned external revenue this month. */
  total: number;
  /** Annualized contracted fee at full scope this contract year. */
  contractedAnnual: number;
  /** Earned this month by component ID, signed (credits negative); for billing (task 075). */
  byComponent?: Record<string, number>;
};

export type CostMonth = {
  personnel: number;
  technology: number;
  other: number;
  /** Dedicated capacity cost when it is not already in personnel. */
  dedicated: number;
  assurance: number;
  total: number;
};

export type FeeProvider = (ctx: CohortMonthContext) => FeeMonth;
export type CostProvider = (ctx: CohortMonthContext) => CostMonth;

/** Billing by component for one cohort and month; earned revenue never depends on it. */
export type BillingMonth = {
  /** Invoiced this month. */
  billed: number;
  /** Cash received this month. */
  collected: number;
  /** Billed and not yet collected, end of month. */
  receivables: number;
  /** Earned and not yet billed, end of month. */
  contractAssets: number;
  /** Billed and not yet earned, end of month. */
  contractLiabilities: number;
};

// ---------------------------------------------------------------------------
// C6. Outputs
// ---------------------------------------------------------------------------

export type ResultStamp = {
  engineVersion: typeof INVESTOR_V5_ENGINE_VERSION;
  schema: typeof COMMERCIAL_SCHEMA;
  /** SHA-256 of the canonical JSON of the inputs. */
  inputHash: string;
  assumptionSetId: string | null;
  approval: "approved" | "illustrative";
  scenarioId?: string;
};

export type FeeBridge = {
  basis: PricingBasis;
  comparableBaseline: number;
  base: number;
  options: number;
  overage: number;
  dedicated: number;
  reimbursables: number;
  credits: number;
  /** Contracted external fee, year one at full scope. */
  total: number;
  /** Analytical: total less the baseline. Never revenue. */
  vcp: number;
  /** vcp / baseline in percent; null when the baseline is zero. */
  vcpPercent: number | null;
};

export type MemberYearV5 = {
  year: number;
  baseline: number;
  fee: number;
  retained: number;
  /** Analytical: the member's expense change against the baseline. */
  vcp: number;
  /** Analytical: avoided independent investment. Never revenue. */
  capabilityDividend: number;
  profitBefore: number;
  profitAfter: number;
  partnerBefore: number;
  partnerAfter: number;
  margin: number | null;
};

export type MaturityYearV5 = {
  year: number;
  revenue: number;
  cost: number;
  costByClass: Record<CostClassification | "dedicated" | "assurance", number>;
  gross: number;
  /** Derived; null at zero revenue. */
  margin: number | null;
  contribution: number;
};

export type NetworkMonthV5 = {
  month: number;
  launches: number;
  live: number;
  fullScope: number;
  /** Earned external revenue by component and in total. */
  fees: FeeMonth;
  revenue: number;
  /** Delivery cost by line and in total. */
  costs: CostMonth;
  delivery: number;
  gross: number;
  central: number;
  launchExpense: number;
  ebitda: number;
  /** EBITDA less depreciation; equal in the investor lab, which has no capital expenditure. */
  ebita: number;
  billed: number;
  collected: number;
  receivables: number;
  contractAssets: number;
  contractLiabilities: number;
  otherWC: number;
  operatingCashFlow: number;
  freeCashFlow: number;
  /** Funding received this month (the seed in fixed-seed mode). */
  financing: number;
  /** Cash at month end under the funding mode; may be negative (a shortfall, never filled). */
  cash: number;
  cumulative: number;
  exitFees: number;
  contractedFees: number;
};

export type FundingSummary = {
  mode: FundingMode;
  seedAmount: number;
  seedMonth: number;
  /** Auto-sized: peak deficit in months 1 to 24 plus the reserve, less opening cash. */
  autoRaise24: number;
  /** Auto-sized over 60 months, for comparison. */
  autoRaise60: number;
  peak24: number;
  peak60: number;
  troughMonth: number;
  troughCash: number;
  /** First month cash is below zero; null if never. */
  firstBreachMonth: number | null;
  /** Amount needed to keep cash at or above zero; 0 if none. */
  gapToZero: number;
  /** Amount needed to keep cash at or above the minimum liquidity; 0 if none. */
  gapToMinimum: number;
  /** Months below the minimum liquidity. */
  minimumBreaches: number;
  /** First month from which monthly cash flow stays at or above zero through month 60; null if none. */
  firstSustainedPositiveMonth: number | null;
  cash24: number;
  /** Always "Through month 60 only"; sustainability is never asserted beyond the horizon. */
  horizonNote: string;
};

export type SensitivityRowV5 = {
  label: string;
  troughCash: number;
  firstBreachMonth: number | null;
  gapToZero: number;
  autoRaise24: number;
  autoRaiseDelta: number;
  firstSustainedPositiveMonth: number | null;
};

/** Task 023: the sensitivity cases ranked by the absolute change in required capital, and one combined downside. */
export type TornadoV5 = {
  /** The required-capital measure ranked: the auto-sized 24-month raise, by its delta to the baseline. */
  measure: "autoRaise24";
  /** Largest absolute delta first; ties keep the case order. `caseIndex` is the position in sensitivityCases. */
  ranked: (SensitivityRowV5 & { rank: number; caseIndex: number })[];
  /** Every standard case applied together, on the same funding events. */
  combined: SensitivityRowV5;
};

/** Task 024: one year of the member's alternatives, K. Analysis, never revenue. */
export type AlternativeYearV5 = {
  year: number;
  /** Today's comparable spend, growing at the baseline growth. */
  statusQuo: number;
  /** Building the capability internally: today's spend plus the build's running cost, and its upfront cost in year 1. */
  internalBuild: number;
  /** The MLO: the contracted fee, and the transition cost in year 1. */
  mlo: number;
};

/** Task 024: net capability benefit for one year, K. Analysis, never revenue. */
export type CapabilityBenefitYearV5 = {
  year: number;
  /** New service revenue times its margin. */
  newContribution: number;
  realizedMarginGain: number;
  /** The Capability Dividend as entered (avoidedInvestment); the internal build inputs never add to it. */
  avoidedSpend: number;
  /** The fee less today's comparable spend (the year's VCP). */
  incrementalMloCost: number;
  net: number;
};

export type MemberAlternativesV5 = {
  /** Which optional inputs were entered (non-zero); a group not entered contributes nothing. */
  entered: { internalBuild: boolean; transition: boolean; newService: boolean; marginGain: boolean; variableShares: boolean };
  years: AlternativeYearV5[];
  totals: { statusQuo: number; internalBuild: number; mlo: number };
  /**
   * Demand growth, percent, at which the MLO and today's spend cost the same:
   * (F − B) / (B·v − F·w) with F the year-one fee, B the comparable baseline and
   * v, w the variable shares. Null unless the denominator is positive and the
   * rate lies within 0 to 100%.
   */
  crossoverGrowth: number | null;
  netCapabilityBenefit: CapabilityBenefitYearV5[];
};
