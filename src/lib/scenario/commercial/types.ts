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

/**
 * Keys new in engine release 05.04 (owner-approved, 2026-12-13), additive like
 * 05.03: the firm mix and the launch driver with its revenue target. Each has
 * a default that reproduces release 05.03 exactly (V5_0504_DEFAULTS); a record
 * that holds none of them was written for 05.03 or earlier and is upgraded
 * with those defaults (upgradeTo0504). BP-01 plans do not carry them.
 */
export const V5_0504_KEYS = [
  // Firm mix (profile axis): the shares of Small, Medium and Large Firm-MSOs in the launch plan, percent, summing to 100
  "mixSmall",
  "mixMedium",
  "mixLarge",
  // Launch driver (scenario axis): 0 the launch plan, 1 the acquisition funnel, 2 the Year 5 revenue target
  "launchDriver",
  // The Year 5 recognized revenue target, K; 0 means not set
  "revenueTarget5",
] as const;

export type V50504Key = (typeof V5_0504_KEYS)[number];

/** The 05.04 defaults: every cohort Medium (the base terms), launches from the plan, no target. Every output equals 05.03. */
export const V5_0504_DEFAULTS: Readonly<Record<V50504Key, number>> = {
  mixSmall: 0,
  mixMedium: 100,
  mixLarge: 0,
  launchDriver: 0,
  revenueTarget5: 0,
};

/** The firm mix keys, in size order. */
export const MIX_KEYS = ["mixSmall", "mixMedium", "mixLarge"] as const satisfies readonly V50504Key[];

/**
 * Keys new in engine release 05.05 (owner-approved, 2026-12-14): the launch
 * driver "signings by firm size". New firms signed each year by size, each
 * size's onboarding time (signing to go-live) and ramp (go-live to full
 * run-rate), and how each year's signings spread over its quarters. Each
 * default reproduces release 05.04 exactly (V5_0505_DEFAULTS): no signings,
 * the scenario's activation ramp, an even spread. They are read only when the
 * launch driver is 3.
 */
export const V5_0505_KEYS = [
  "signSmall1",
  "signSmall2",
  "signSmall3",
  "signSmall4",
  "signSmall5",
  "signMedium1",
  "signMedium2",
  "signMedium3",
  "signMedium4",
  "signMedium5",
  "signLarge1",
  "signLarge2",
  "signLarge3",
  "signLarge4",
  "signLarge5",
  // Months from contract signing to go-live, by size
  "onboardSmall",
  "onboardMedium",
  "onboardLarge",
  // Months from go-live to full run-rate, by size; 0 uses the scenario's activation ramp
  "rampSmall",
  "rampMedium",
  "rampLarge",
  // The share of each year's signings in each quarter, percent, summing to 100
  "signQ1",
  "signQ2",
  "signQ3",
  "signQ4",
] as const;

export type V50505Key = (typeof V5_0505_KEYS)[number];

/** The 05.05 defaults: no signings by size, the activation ramp for every size, an even spread over quarters. Every output equals 05.04. */
export const V5_0505_DEFAULTS: Readonly<Record<V50505Key, number>> = {
  signSmall1: 0,
  signSmall2: 0,
  signSmall3: 0,
  signSmall4: 0,
  signSmall5: 0,
  signMedium1: 0,
  signMedium2: 0,
  signMedium3: 0,
  signMedium4: 0,
  signMedium5: 0,
  signLarge1: 0,
  signLarge2: 0,
  signLarge3: 0,
  signLarge4: 0,
  signLarge5: 0,
  onboardSmall: 0,
  onboardMedium: 0,
  onboardLarge: 0,
  rampSmall: 0,
  rampMedium: 0,
  rampLarge: 0,
  signQ1: 25,
  signQ2: 25,
  signQ3: 25,
  signQ4: 25,
};

/** Signings by size and year (05.05), in size then year order. */
export const SIGN_KEYS = {
  small: ["signSmall1", "signSmall2", "signSmall3", "signSmall4", "signSmall5"],
  medium: ["signMedium1", "signMedium2", "signMedium3", "signMedium4", "signMedium5"],
  large: ["signLarge1", "signLarge2", "signLarge3", "signLarge4", "signLarge5"],
} as const satisfies Record<string, readonly V50505Key[]>;
export const ONBOARD_KEYS = { small: "onboardSmall", medium: "onboardMedium", large: "onboardLarge" } as const satisfies Record<string, V50505Key>;
export const RAMP_KEYS = { small: "rampSmall", medium: "rampMedium", large: "rampLarge" } as const satisfies Record<string, V50505Key>;
export const QUARTER_KEYS = ["signQ1", "signQ2", "signQ3", "signQ4"] as const satisfies readonly V50505Key[];

/**
 * Keys new in engine release 05.06 (owner-approved, 2026-12-14): each
 * Firm-MSO's one-time launch (implementation) cost as a percent of its firm's
 * comparable operating spend today, by firm size. It is added to the flat
 * `launchExpense` per launch. Each defaults to 0, which reproduces 05.05.
 */
export const V5_0506_KEYS = ["launchShareSmall", "launchShareMedium", "launchShareLarge"] as const;
export type V50506Key = (typeof V5_0506_KEYS)[number];
export const V5_0506_DEFAULTS: Readonly<Record<V50506Key, number>> = { launchShareSmall: 0, launchShareMedium: 0, launchShareLarge: 0 };
export const LAUNCH_SHARE_KEYS = { small: "launchShareSmall", medium: "launchShareMedium", large: "launchShareLarge" } as const satisfies Record<string, V50506Key>;

/**
 * Keys new in engine release 05.07 (owner-approved, 2026-12-14): each firm
 * size's operating spend derived from its people and cost structure instead
 * of entered in dollars. With `attorneys` above 0, the engine sets
 * firmRevenue = attorneys x revenuePerAttorney, partnerProfit = firmRevenue x
 * profitShare, and comparableBaseline = overhead x transferableShare, where
 * overhead is the residual: firmRevenue x (100 - directCostShare -
 * profitShare). `attorneys` 0 (the default) keeps the dollar inputs as
 * entered, which reproduces 05.06. All are profile inputs, so a firm size's
 * terms may set them.
 */
export const V5_0507_KEYS = ["attorneys", "revenuePerAttorney", "directCostShare", "profitShare", "transferableShare"] as const;
export type V50507Key = (typeof V5_0507_KEYS)[number];
export const V5_0507_DEFAULTS: Readonly<Record<V50507Key, number>> = { attorneys: 0, revenuePerAttorney: 0, directCostShare: 0, profitShare: 0, transferableShare: 0 };

/**
 * Keys new in engine release 05.08 (owner-approved, 2026-12-14): the
 * three-lever pricing and cost model. With `leverMode` 1, every firm size is
 * priced by one rule and costed from its own spend:
 * - existing-operations fee = comparable baseline x (100 - operatingSavings)%;
 * - capability fee (the Value Capture Premium) = comparable baseline x capabilityPremium%;
 * - existing-operations cost starts at the comparable baseline at launch and
 *   falls linearly, month by month, by transformationReduction% over
 *   transformationMonths, then keeps falling by ongoingEfficiency% a year
 *   (compounding monthly);
 * - capability cost = capabilityCostShare% of the capability fee.
 * The price position (pricingBasis, priceAdjustment, the catalog quote, the
 * target VCP), the planned cost lines (costPersonnel, costTechnology,
 * costOther, dedicated capacity), costDecline, the resource floor and the
 * readiness and retirement lags are not read: the transformation period is
 * the only clock. The ramp floor and assurance cost still apply. `leverMode`
 * 0 (the default) reproduces 05.07.
 */
export const V5_0508_KEYS = [
  "leverMode",
  "operatingSavings",
  "capabilityPremium",
  "capabilityCostShare",
  "transformationReduction",
  "transformationMonths",
  "ongoingEfficiency",
] as const;
export type V50508Key = (typeof V5_0508_KEYS)[number];
export const V5_0508_DEFAULTS: Readonly<Record<V50508Key, number>> = {
  leverMode: 0,
  operatingSavings: 0,
  capabilityPremium: 0,
  capabilityCostShare: 0,
  transformationReduction: 0,
  transformationMonths: 0,
  ongoingEfficiency: 0,
};

/**
 * Keys new in engine release 05.09 (owner-approved, 2026-12-15, model review):
 * - `signingsMode` 1 sets each size's signings in Years 2 to 5 from its Year 1
 *   signings (signSmall1, signMedium1, signLarge1) and a growth rate for each
 *   year (growthSmall2 to growthLarge5, percent over the year before). The
 *   counts round on the cumulative total, so the five-year total holds. 0 (the
 *   default) reads the signings as typed, which reproduces 05.08.
 * - `capacityStepDecline`, read with `capacityMode` 2: central cost is the
 *   core budget of the year plus capacity steps from month 1, a step for each
 *   `capacityIncrement` operating Firm-MSOs above `baseCapacity`, each step
 *   costing `capacityStepDecline`% less than the one before (scale economies).
 *   0 (the default) gives every step the same cost.
 */
export const V5_0509_KEYS = [
  "signingsMode",
  "growthSmall2",
  "growthSmall3",
  "growthSmall4",
  "growthSmall5",
  "growthMedium2",
  "growthMedium3",
  "growthMedium4",
  "growthMedium5",
  "growthLarge2",
  "growthLarge3",
  "growthLarge4",
  "growthLarge5",
  "capacityStepDecline",
] as const;
export type V50509Key = (typeof V5_0509_KEYS)[number];
export const V5_0509_DEFAULTS: Readonly<Record<V50509Key, number>> = {
  signingsMode: 0,
  growthSmall2: 0,
  growthSmall3: 0,
  growthSmall4: 0,
  growthSmall5: 0,
  growthMedium2: 0,
  growthMedium3: 0,
  growthMedium4: 0,
  growthMedium5: 0,
  growthLarge2: 0,
  growthLarge3: 0,
  growthLarge4: 0,
  growthLarge5: 0,
  capacityStepDecline: 0,
};
/** Release 05.09: the signings growth rates by size, Years 2 to 5 in order. */
export const GROWTH_KEYS = {
  small: ["growthSmall2", "growthSmall3", "growthSmall4", "growthSmall5"],
  medium: ["growthMedium2", "growthMedium3", "growthMedium4", "growthMedium5"],
  large: ["growthLarge2", "growthLarge3", "growthLarge4", "growthLarge5"],
} as const satisfies Record<string, readonly V50509Key[]>;

/**
 * Keys new in engine release 05.10 (owner-approved, 2026-12-15, financial
 * spec Phase B): `capabilityCost`, the annual cost of delivering the new
 * capabilities to one Firm-MSO at full scope, USD K a year. A profile input,
 * so each firm size may set its own. Above 0 it replaces the share of the
 * capability fee (`capabilityCostShare`), so a change to the fee no longer
 * moves the delivery cost (the spec's cost-separation test). 0, the default,
 * keeps the share, which reproduces 05.09.
 */
export const V5_0510_KEYS = ["capabilityCost"] as const;
export type V50510Key = (typeof V5_0510_KEYS)[number];
export const V5_0510_DEFAULTS: Readonly<Record<V50510Key, number>> = { capabilityCost: 0 };

/**
 * Keys new in engine release 05.11 (owner-approved, 2026-12-15, financial
 * spec Phase C, contract durability). Profile inputs, so each firm size may
 * set its own:
 * - `contractTerm`: the initial contract term in months, counted from
 *   go-live; each renewal runs another term. 0, the default, is no fixed term
 *   (today's behavior): the firm stays until `exitAfterMonths`.
 * - `renewalRate`: the share of firms that renew at each term end, %. Firms
 *   that do not renew exit at the term end, picked deterministically in
 *   launch order so the count tracks the rate. 100, the default, renews all.
 * - `terminationNotice`: months of notice a firm must give to end early.
 * - `terminationFee`: the fee due on early termination, in months of the
 *   contracted fee.
 * Notice and fee feed the termination exposure only, never revenue. The
 * enforceable minimum is the contracted fee (committed fees less credits).
 * The defaults reproduce 05.10.
 */
export const V5_0511_KEYS = ["contractTerm", "renewalRate", "terminationNotice", "terminationFee"] as const;
export type V50511Key = (typeof V5_0511_KEYS)[number];
export const V5_0511_DEFAULTS: Readonly<Record<V50511Key, number>> = { contractTerm: 0, renewalRate: 100, terminationNotice: 0, terminationFee: 0 };

/**
 * Keys new in engine release 05.12 (owner-approved, 2026-12-15, financial
 * spec Phase D, operating leverage). They feed the staffing metrics only,
 * never revenue, cost or cash:
 * - `deliveryFteCost` (profile): the loaded annual cost of one delivery FTE,
 *   USD K. Delivery FTEs are the delivery personnel cost over it: under the
 *   levers, the existing-operations cost times the firm's personnel share
 *   today (costPersonnel over the comparable baseline); under the planned
 *   cost lines, the personnel line.
 * - `onboardingTeam` (profile): FTEs on each firm while it onboards.
 * - `centralFteCost` (enterprise): the loaded annual cost of one central FTE,
 *   USD K. Central FTEs are central cost over it.
 * 0, every default, is not entered: the counts show without FTEs.
 */
export const V5_0512_KEYS = ["deliveryFteCost", "onboardingTeam", "centralFteCost"] as const;
export type V50512Key = (typeof V5_0512_KEYS)[number];
export const V5_0512_DEFAULTS: Readonly<Record<V50512Key, number>> = { deliveryFteCost: 0, onboardingTeam: 0, centralFteCost: 0 };

/**
 * Keys new in engine release 05.13 (owner-approved, 2026-12-15): `transformationLead`,
 * the months of the transformation done before go-live, during onboarding.
 * A profile input, so each firm size may set its own; under signings by size
 * it can be at most the months from signing to go-live. The existing
 * operations then start at go-live already that far along their path. 0, the
 * default, starts the transformation at go-live and reproduces 05.12.
 */
export const V5_0513_KEYS = ["transformationLead"] as const;
export type V50513Key = (typeof V5_0513_KEYS)[number];
export const V5_0513_DEFAULTS: Readonly<Record<V50513Key, number>> = { transformationLead: 0 };

/**
 * Keys new in engine release 05.14 (owner-approved, 2026-12-15): central SG&A
 * as a floor that scales with revenue (`capacityMode` 3). Central cost holds
 * at the Year 1 budget until that budget is `centralRevenueShare`% of
 * annualized Firm-MSO revenue, then follows that share of revenue, with the
 * share falling by `centralShareDecline`% each time revenue doubles beyond
 * that point. Both 0 by default; capacityMode 0 to 2 reproduce 05.13.
 */
export const V5_0514_KEYS = ["centralRevenueShare", "centralShareDecline"] as const;
export type V50514Key = (typeof V5_0514_KEYS)[number];
export const V5_0514_DEFAULTS: Readonly<Record<V50514Key, number>> = { centralRevenueShare: 0, centralShareDecline: 0 };

/**
 * Keys new in engine release 05.15 (owner-approved, 2026-12-15, financial
 * spec Phase E, commercial engine and capacity). Report only: they never move
 * revenue, cost or cash.
 * - `salesCycle` (profile): months from a qualified opportunity to signing,
 *   by firm size. 0, the default, is not entered.
 * - `onboardingCapacity1` to `onboardingCapacity5` (enterprise): onboarding
 *   FTEs available in each plan year. 0, the default, is no limit.
 * The defaults reproduce 05.14.
 */
export const V5_0515_KEYS = ["salesCycle", "onboardingCapacity1", "onboardingCapacity2", "onboardingCapacity3", "onboardingCapacity4", "onboardingCapacity5"] as const;
export type V50515Key = (typeof V5_0515_KEYS)[number];
export const V5_0515_DEFAULTS: Readonly<Record<V50515Key, number>> = { salesCycle: 0, onboardingCapacity1: 0, onboardingCapacity2: 0, onboardingCapacity3: 0, onboardingCapacity4: 0, onboardingCapacity5: 0 };
/**
 * Keys new in engine release 05.17 (owner-approved, 2026-12-16, Builder
 * Step 2 member value): `demandGrowth`, the cumulative growth in the
 * member's operating demand over the analysis period, in percent (g). A
 * profile input read only by the member-side growth view (levers.growth):
 * conventional spend = B x (1 + v x g), MLO fee = F x (1 + m x g), with v and
 * m the variable shares. It never moves Spaarke's revenue, delivery cost,
 * network or capital. 0, the default, reproduces 05.16.
 */
export const V5_0517_KEYS = ["demandGrowth"] as const;
export type V50517Key = (typeof V5_0517_KEYS)[number];
export const V5_0517_DEFAULTS: Readonly<Record<V50517Key, number>> = { demandGrowth: 0 };

/**
 * Keys new in engine release 05.18 (owner-approved, 2026-12-16, Builder
 * Step 4): `acquisitionPace`, percent, -100 to 100. A timing profile, not a
 * growth rate: at +p, p% of each year's signings in Years 2 to 5 move one year
 * earlier; at -p, p% of each year's signings in Years 1 to 4 move one year
 * later, and those moved past Year 5 drop out (reported). Whole firms, largest
 * remainder, by firm size under signings by size, otherwise on the launch
 * plan; the funnel driver sets its own launches and is not moved. 0, the
 * default, reproduces 05.17.
 */
export const V5_0518_KEYS = ["acquisitionPace"] as const;
export type V50518Key = (typeof V5_0518_KEYS)[number];
export const V5_0518_DEFAULTS: Readonly<Record<V50518Key, number>> = { acquisitionPace: 0 };

/** Release 05.18: what the acquisition pace did to the signings (or launches) by year. */
export type AcquisitionPaceV5 = {
  /** The pace, percent; 0 leaves the signings as they are. */
  pace: number;
  /** What it moved: signings by firm size, the launch plan, or nothing (the funnel driver, or pace 0). */
  appliedTo: "signings" | "launches" | null;
  /** Signings (or launches) by year, all sizes, before and after the pace. */
  before: number[];
  after: number[];
  /** Firms moved to another year, and firms moved past Year 5 (out of the plan). */
  moved: number;
  dropped: number;
  /** True when the five-year total is kept (no firm moved past Year 5). */
  totalKept: boolean;
  /** Plan years (1 to 5) whose signings exceed the onboarding FTEs available, or the funnel's expected signings. */
  overOnboardingCapacity: number[];
  overFunnel: number[];
  /** True when any year is over onboarding capacity or the funnel. */
  infeasible: boolean;
};

/**
 * Keys new in engine release 05.19 (2026-12-16, the reports' missing
 * financial inputs). Every default is 0, which reproduces 05.18 exactly.
 * - `capex1` to `capex5`: capital expenditure in each model year, USD K,
 *   spent evenly over the year's twelve months. A cash outflow below
 *   operating cash flow; depreciated straight line over `depreciationLife`.
 * - `depreciationLife`: whole years, 1 to 30; 0 is not entered, and is
 *   refused while any capex is entered. Depreciation runs monthly from the
 *   month the capex is spent, a non-cash expense below EBITDA.
 * - `taxRate`: percent of positive pre-tax income (EBIT; the model has no
 *   interest), after losses carried forward from earlier model years. Computed
 *   per model year and booked and paid in the year's last month.
 * - `payablesDays`: days payable outstanding on operating costs (delivery,
 *   central and launch cost), whole days 0 to 365. Cash timing only: costs are
 *   paid `payablesDays / (365 / 12)` months after they are incurred, split
 *   between the two whole months around that lag.
 * - `badDebtRate`: percent of billed revenue never collected. An expense in
 *   the month billed (in EBITDA) and the same share of each collection lost.
 * - `onboardingLimit`: the most members that start operating (go live) in a
 *   model year; 0 is no limit. Members over the limit go live at the start of
 *   the next year, ahead of that year's own; past month 60 they fall outside
 *   the horizon.
 */
export const CAPEX_KEYS = ["capex1", "capex2", "capex3", "capex4", "capex5"] as const;
export const V5_0519_KEYS = [...CAPEX_KEYS, "depreciationLife", "taxRate", "payablesDays", "badDebtRate", "onboardingLimit"] as const;
export type V50519Key = (typeof V5_0519_KEYS)[number];
export const V5_0519_DEFAULTS: Readonly<Record<V50519Key, number>> = {
  capex1: 0,
  capex2: 0,
  capex3: 0,
  capex4: 0,
  capex5: 0,
  depreciationLife: 0,
  taxRate: 0,
  payablesDays: 0,
  badDebtRate: 0,
  onboardingLimit: 0,
};

/** Release 05.19: the onboarding limit's effect on when members start operating, by model year. */
export type OnboardingLimitV5 = {
  /** The most members that go live in a model year; 0 is no limit. */
  limit: number;
  /** Members due to go live in each year before the limit, and those that do after it. */
  plannedByYear: number[];
  startedByYear: number[];
  /** Members still waiting at each year end: planned to date less started to date. */
  carriedByYear: number[];
  /** Members due within the horizon that the limit pushes past month 60. */
  beyondHorizon: number;
  /** True when the limit moves any member. */
  binding: boolean;
};

/** Release 05.19: the terms behind the capex, tax, payables and bad debt rows, echoed for the reports. */
export type FinancialTermsV5 = {
  capexByYear: number[];
  depreciationLife: number;
  taxRate: number;
  payablesDays: number;
  badDebtRate: number;
  /** Which of the 05.19 inputs the scenario enters (above 0); the reports read "Not modeled" for the others. */
  entered: { capex: boolean; tax: boolean; payables: boolean; badDebt: boolean; onboardingLimit: boolean };
  onboarding: OnboardingLimitV5;
  /** Losses carried forward at each year end, after the year's taxable income used them. */
  lossCarryforward: number[];
};

/**
 * Keys new in engine release 05.21 (owner, 2026-12-16, Q11: the commercial
 * capacity inputs the reports named as missing). Every default is 0, which
 * reproduces 05.20 exactly; 0 reads "not entered".
 * - `sellers1` to `sellers5`: sales headcount working member opportunities in
 *   each model year (whole people).
 * - `opportunitiesPerSeller`: qualified opportunities one seller can work in a
 *   year. Sales capacity = sellers x opportunities per seller, tested against
 *   the qualified opportunities the planned signings require.
 * - `securedPipeline`: qualified opportunities actually in hand at the start
 *   of the plan (evidence, not an assumption). Applied to the required
 *   opportunities in year order until used up.
 * - `memberCapacityStep`: the member's demand growth, percent, at which its
 *   conventional operation adds a capacity tier (a hire, a team, a system);
 *   a tier at each multiple of it.
 * - `memberCapacityStepCost`: what each tier adds to the member's comparable
 *   spend, percent of that spend. Analysis only: it shapes the economics of
 *   growth (Member Value 04), not the network's figures.
 */
export const SELLER_KEYS = ["sellers1", "sellers2", "sellers3", "sellers4", "sellers5"] as const;
export const V5_0521_KEYS = [...SELLER_KEYS, "opportunitiesPerSeller", "securedPipeline", "memberCapacityStep", "memberCapacityStepCost"] as const;
export type V50521Key = (typeof V5_0521_KEYS)[number];
export const V5_0521_DEFAULTS: Readonly<Record<V50521Key, number>> = {
  sellers1: 0,
  sellers2: 0,
  sellers3: 0,
  sellers4: 0,
  sellers5: 0,
  opportunitiesPerSeller: 0,
  securedPipeline: 0,
  memberCapacityStep: 0,
  memberCapacityStepCost: 0,
};

/**
 * Keys new in engine release 05.23 (owner, 2026-12-18: member revenue growth
 * and pooled delivery). Every default is 0, which reproduces 05.22 exactly.
 * Growth and the cap apply with the three levers on (leverMode 1).
 * - `memberGrowth`: percent a year, the growth in the member's operating
 *   demand within the contracted services. The existing-operations fee and
 *   the capability fee step up on each contract anniversary, compounding, on
 *   top of `feeEscalation` (the annual scope true-up). The existing
 *   operations' delivery cost grows by memberGrowth x variableShareMlo only,
 *   and the member's comparable baseline grows with it in the member views.
 * - `capabilityGrowth`: percent a year, the growth in the capability fee as
 *   members adopt more capabilities, compounding, on top of memberGrowth. Its
 *   delivery cost stays at capabilityCostShare of the fee.
 * - `capabilityCap`: the capability fee's ceiling, percent of the member's
 *   comparable spend (grown by memberGrowth); 0 is no cap.
 * - `pooledShare`: percent of each member's existing-operations delivery cost
 *   that is shared or standard work, served by a central delivery center
 *   from `poolStart`.
 * - `pooledEfficiency`: percent cheaper that work is when pooled.
 * - `poolStart`: months after go-live when the work moves; 0 is the end of
 *   the transformation period.
 */
export const V5_0523_KEYS = ["memberGrowth", "capabilityGrowth", "capabilityCap", "pooledShare", "pooledEfficiency", "poolStart"] as const;
export type V50523Key = (typeof V5_0523_KEYS)[number];
export const V5_0523_DEFAULTS: Readonly<Record<V50523Key, number>> = {
  memberGrowth: 0,
  capabilityGrowth: 0,
  capabilityCap: 0,
  pooledShare: 0,
  pooledEfficiency: 0,
  poolStart: 0,
};

/**
 * Release 05.24: the growth pass-through, a contract term.
 * - `growthPassThrough`: percent of the member's growth (memberGrowth) that
 *   the fees pass on at each anniversary, on top of feeEscalation. It also
 *   sets how fast the fee grows with demand in the member's growth view.
 *   Spaarke's delivery cost still grows by memberGrowth x variableShareMlo.
 *   100 passes on all of it, as release 05.23 did.
 */
export const V5_0524_KEYS = ["growthPassThrough"] as const;
export type V50524Key = (typeof V5_0524_KEYS)[number];
export const V5_0524_DEFAULTS: Readonly<Record<V50524Key, number>> = {
  growthPassThrough: 100,
};

export const ONBOARDING_CAPACITY_KEYS =["onboardingCapacity1", "onboardingCapacity2", "onboardingCapacity3", "onboardingCapacity4", "onboardingCapacity5"] as const;

export const LAUNCH_DRIVER = { plan: 0, funnel: 1, target: 2, tiers: 3 } as const;
export type LaunchDriver = keyof typeof LAUNCH_DRIVER;

export const INVESTOR_V5_KEYS = [
  ...V5_KEPT_KEYS,
  ...V5_NEW_KEYS,
  ...V5_0503_KEYS,
  ...V5_0504_KEYS,
  ...V5_0505_KEYS,
  ...V5_0506_KEYS,
  ...V5_0507_KEYS,
  ...V5_0508_KEYS,
  ...V5_0509_KEYS,
  ...V5_0510_KEYS,
  ...V5_0511_KEYS,
  ...V5_0512_KEYS,
  ...V5_0513_KEYS,
  ...V5_0514_KEYS,
  ...V5_0515_KEYS,
  ...V5_0517_KEYS,
  ...V5_0518_KEYS,
  ...V5_0519_KEYS,
  ...V5_0521_KEYS,
  ...V5_0523_KEYS,
  ...V5_0524_KEYS,
] as const;

export type InvestorV5Key = (typeof INVESTOR_V5_KEYS)[number];

/** The numeric inputs: every key of INVESTOR_V5_KEYS. */
export type InvestorV5Numbers = Record<InvestorV5Key, number>;

export const FIRM_SIZES = ["small", "medium", "large"] as const;
export type FirmSize = (typeof FIRM_SIZES)[number];

/**
 * Release 05.04: the per-size terms of the firm mix. Medium is the base inputs
 * themselves; Small and Large are patches of profile-owned inputs over them
 * (fee, cost, member and workflow terms; never a mix key). Absent means no
 * patch. It travels inside the inputs, so a snapshot of the inputs alone
 * reproduces the result, and it is hashed with them (canonical JSON).
 */
export type FirmSizeTerms = { small?: Partial<InvestorV5Numbers>; large?: Partial<InvestorV5Numbers> };

/**
 * The engine inputs: the numeric keys, plus the optional structured
 * `firmSizes` (release 05.04). Every numeric key is required; `firmSizes` is
 * optional, and a record without it runs every size on the base terms.
 */
export type InvestorV5Inputs = InvestorV5Numbers & { firmSizes?: FirmSizeTerms };

/** Keys that may be negative (C3). */
export const V5_SIGNED_KEYS: readonly InvestorV5Key[] = [
  "priceAdjustment",
  "feeEscalation",
  "costDecline",
  "targetVcp",
  ...GROWTH_KEYS.small,
  ...GROWTH_KEYS.medium,
  ...GROWTH_KEYS.large,
  "acquisitionPace",
];

/** Keys that are codes: 0 or 1, or a billing term 0 to 2 (C3). */
export const V5_FLAG_KEYS: readonly InvestorV5Key[] = ["pricingBasis", "dedicatedInCost", "fundingMode", "targetVcpMode", "leverMode"];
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
  "launchDriver",
  ...SIGN_KEYS.small,
  ...SIGN_KEYS.medium,
  ...SIGN_KEYS.large,
  "onboardSmall",
  "onboardMedium",
  "onboardLarge",
  "rampSmall",
  "rampMedium",
  "rampLarge",
  "signingsMode",
  "contractTerm",
  "terminationNotice",
  "salesCycle",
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
  /** Release 05.23: percent growth a year, compounding on each contract anniversary, before the escalation. Absent or 0 is none. */
  growth?: number;
  /** Release 05.23: a ceiling on the grown annual amount (K at contract year 0), itself growing by its own rate. */
  cap?: { annual: number; growth: number };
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
  /**
   * Release 05.08: a transformation path in place of `annualChange`. From
   * `annual` at launch the line falls linearly to (100 - reduction)% of it
   * over `months` months live, then by `ongoing`% a year, compounding
   * monthly. It runs on months live, never on the readiness lags.
   */
  path?: { reduction: number; months: number; ongoing: number; lead?: number };
  /**
   * Model review 2026-12-15: the line follows activation alone, with no
   * delivery floor. The three levers' existing operations move to the
   * Firm-MSO as scope activates, so their cost follows scope.
   */
  followsActivation?: boolean;
  /** Release 05.23: percent growth a year, compounding by cost year, on top of the path or annual change. */
  growth?: number;
  /** Release 05.23: a ceiling on the grown annual amount, as on a fee component (a cost that tracks a capped fee). */
  cap?: { annual: number; growth: number };
  /**
   * Release 05.23: pooled delivery. From `start` months live, `share`% of the
   * line moves to a central delivery center at (100 - efficiency)% of its
   * cost, reported as the month's `pooled` cost.
   */
  pool?: { share: number; efficiency: number; start: number };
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
  /** Release 05.23: the pooled delivery center's cost for this cohort; present only when a line pools. Included in total. */
  pooled?: number;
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
  /** EBITDA less depreciation (release 05.19; equal to EBITDA with no capital expenditure). */
  ebita: number;
  billed: number;
  collected: number;
  receivables: number;
  contractAssets: number;
  contractLiabilities: number;
  otherWC: number;
  operatingCashFlow: number;
  /** Operating cash flow less capital expenditure and tax paid (release 05.19; equal to it with neither). */
  freeCashFlow: number;
  // Release 05.19: bad debt, depreciation, tax, capex and payables. Each is 0 at the inputs' defaults.
  /** Billed revenue never collected, an expense in the month billed (inside EBITDA). */
  badDebt: number;
  /** Straight-line depreciation of the capital expenditure, non-cash. */
  depreciation: number;
  /** EBITDA less depreciation (no amortization), the pre-tax income: the model has no interest. */
  ebit: number;
  /** Income tax booked: the year's tax in the year's last month, 0 in the others. */
  tax: number;
  netIncome: number;
  capex: number;
  /** Income tax paid in the month (the year's last month). */
  taxPaid: number;
  /** Operating costs paid in the month (delivery, central and launch cost, after the payables days). */
  costsPaid: number;
  /** Operating costs incurred and not yet paid, at month end. */
  payables: number;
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
  /** The funding the selected mode provides: the fixed seed, or the 24-month auto-size. */
  capitalSelected?: number;
  openingCash?: number;
  minimumLiquidity?: number;
  /** The reserve, percent of the peak deficit (the contingency reserve; 0 in the Plan Case from 2026-12-16). */
  reservePercent?: number;
  /** External funding to keep cash at or above zero through month 60, before any reserve. */
  fundingToSustainability?: number;
  /** Release 05.22, the three components of capitalization. Required operating capital: the peak cumulative operating funding need before reserves, less opening cash. */
  requiredOperatingCapital?: number;
  /** The liquidity reserve: the minimum cash balance the plan keeps. */
  liquidityReserve?: number;
  /** The contingency reserve: the reserve percentage on the 60-month peak need. */
  contingencyReserve?: number;
  /** Opening cash beyond the operating need, applied against the reserves (0 unless opening cash exceeds the peak need). */
  openingCashCredit?: number;
  /** Minimum capitalization: required operating capital plus the liquidity reserve (equals autoRaise60). */
  minimumCapitalization?: number;
  /** Cumulative external capital raised over the 60 months (the fixed seed, or the auto-sized raise). */
  externalCapitalRaised?: number;
  /** External capital raised above the minimum capitalization: available for contingencies or approved growth, otherwise unallocated. */
  strategicHeadroom?: number;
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
  /** Model review 2026-12-15: the 60-month funding need (peak cash need less opening cash), whatever the funding mode. */
  fundingNeed60: number;
  /** The change in the 60-month funding need against the scenario: the measure the tornado ranks. */
  needDelta: number;
  /** 2026-12-16, additive: the month of the lowest cash balance in this case. */
  troughMonth: number;
  /** 2026-12-16, additive: the 60-month requirement with the scenario's reserve in this case (the base plan's `autoRaise60` basis). */
  autoRaise60: number;
};

/** Task 023: the sensitivity cases ranked by the absolute change in required capital, and one combined downside. */
export type TornadoV5 = {
  /**
   * The required-capital measure ranked: the 60-month funding need (funding
   * through sustainability), by its delta to the baseline (model review
   * 2026-12-15; the 24-month raise missed cash lows after month 24).
   */
  measure: "fundingNeed60";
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
  /** Release 05.21: the member's capacity tiers (Member Value 04); null when not entered. */
  capacitySchedule: { stepPercent: number; stepCostPercent: number } | null;
  /** The variable shares behind the crossover, percent, as entered: today's spend (v) and the MLO fee (w). Zero is "not entered". */
  variableShares: { baseline: number; mlo: number };
  netCapabilityBenefit: CapabilityBenefitYearV5[];
};

// ---------------------------------------------------------------------------
// Release 05.04: firm mix, launch driver and the top-down revenue target
// ---------------------------------------------------------------------------

/** The launches the network runs, and where they came from. */
export type LaunchPlanV5 = {
  driver: LaunchDriver;
  /** launches1 to launches5 as entered; with driver "tiers", the signings by year (all sizes). */
  plan: number[];
  /** The launches the network runs, by plan year: the plan, the funnel's whole signings, or the plan scaled to the target. */
  launches: number[];
  /** Driver "target": the factor on the plan (needed total over plan total); otherwise null. */
  factor: number | null;
};

/** One firm size's single-firm outputs: what the member-level exhibits read. */
export type SizeOutputsV5 = {
  bridge: FeeBridge;
  member: MemberYearV5[];
  maturity: MaturityYearV5[];
  workflow: WorkflowV5;
  alternatives: MemberAlternativesV5;
  /** Release 05.08: the three levers, at full scope; null unless leverMode is 1. */
  levers: LeversV5 | null;
};

/** One Firm-MSO's economics at a point, annualized, K (release 05.08). */
export type LeverPointV5 = {
  /** Fee for existing operations and for new capabilities, and their total. */
  feeExisting: number;
  feeCapability: number;
  fee: number;
  /** Delivery cost of existing operations, of new capabilities, and other (assurance); and the total. */
  costExisting: number;
  costCapability: number;
  costOther: number;
  cost: number;
  grossProfit: number;
  /** Gross margin, percent; null unless the fee is positive. */
  margin: number | null;
  /** Gross margin of existing operations and of new capabilities, percent; null unless that fee is positive. */
  marginExisting: number | null;
  marginCapability: number | null;
};

/** Release 05.17: the member's spend and the MLO fee at one level of demand growth (illustrative, linear). */
export type GrowthPointV5 = {
  /** Cumulative growth in operating demand, percent. */
  growth: number;
  /** Conventional: today's spend grown by its variable share, B x (1 + v x g). */
  conventional: number;
  /** MLO: the Year 1 fee grown by the growth pass-through (release 05.24), F x (1 + p x g). */
  mlo: number;
  /** Annual gap, conventional less MLO; negative when the MLO costs more. */
  gap: number;
};

/** Release 05.17: growth in operating demand, member side only (Builder Step 2). */
export type GrowthV5 = {
  /** g, v and m, percent. */
  demandGrowth: number;
  variableShareBaseline: number;
  variableShareMlo: number;
  /** Release 05.24: p, the share of growth the fee passes on; it sets the MLO line (before 05.24 that was m). */
  growthPassThrough: number;
  /** B and F: today's spend and the Year 1 MLO fee at full scope, as in `inception`. */
  baseline: number;
  fee: number;
  /** At g, and at 0, 25, 50, 75 and 100% growth. */
  atGrowth: GrowthPointV5;
  curve: GrowthPointV5[];
};

/** Release 05.08: the three levers for one firm (or the mix-weighted firm), at full scope. */
export type LeversV5 = {
  /** Today's comparable spend, Year 1. */
  baseline: number;
  /** The member's operating savings on existing operations, and the Value Capture Premium, K and percent of today's spend. */
  operatingSavings: number;
  operatingSavingsPercent: number;
  capabilityPremium: number;
  capabilityPremiumPercent: number;
  /** Net change against today: total fee less today's spend (negative is a saving), K and percent. */
  netChange: number;
  netChangePercent: number | null;
  /** Months to reach the transformation target. */
  transformationMonths: number;
  /** At launch, when the transformation completes, and over contract Year 5 (summed). */
  inception: LeverPointV5;
  afterTransformation: LeverPointV5;
  year5: LeverPointV5;
  /** Release 05.17: growth in operating demand, member side only. */
  growth: GrowthV5;
};

/** The one repeatable process (the v4 workflow helper's result). */
export type WorkflowV5 = {
  before: number;
  after: number;
  beforeAnnual: number;
  afterAnnual: number;
  afterLaborAnnual: number;
  afterTechAnnual: number;
  saving: number;
  realized: number;
  reduction: number | null;
  hours: number;
};

/** The firm mix in the result (release 05.04). */
export type SizesV5 = {
  /** The mix weights, percent. */
  weights: Record<FirmSize, number>;
  /** The sizes with a weight above zero, in size order. */
  present: FirmSize[];
  /** True when every cohort is Medium (the 05.03 case): the single-firm outputs are the base terms. */
  allMedium: boolean;
  /** Launches by size and year, after the launch delay (months 1 to 60), as the cohorts were assigned. */
  launchesByYear: Record<FirmSize, number[]>;
  /**
   * Recognized revenue by size and plan year ($K), summed over each size's
   * cohorts; the sizes add up to the network's annual revenue (owner request
   * 2026-12-14). Absent from sizes built outside calculate.
   */
  revenueByYear?: Record<FirmSize, number[]>;
  /** Each present size's single-firm outputs. */
  bySize: Partial<Record<FirmSize, SizeOutputsV5>>;
};

/** One year of the top-down check: the launches the target needs against the funnel. */
export type TopDownYearV5 = { year: number; needed: number; expectedSigned: number; shortfall: boolean };

/** The top-down check against the Year 5 revenue target (release 05.04). */
export type TopDownV5 = {
  /** False when the target is 0 (not set): nothing else is meaningful. */
  set: boolean;
  target: number;
  driver: LaunchDriver;
  /** The bottom-up launch plan as entered: launches by plan year, in total, and its Year 5 recognized revenue. */
  plan: { launches: number[]; total: number; revenue5: number };
  /** The plan scaled to reach the target; null when the target is not set. */
  needed:
    | null
    | { reachable: true; launches: number[]; total: number; factor: number; revenue5: number; launchesAfterDelay: number[] }
    | { reachable: false; cap: number; capRevenue5: number };
  /** Whether the plan's Year 5 revenue is at or above the target; null when not set. */
  planReachesTarget: boolean | null;
  /** Target less the plan's Year 5 revenue (negative when the plan exceeds it); null when not set. */
  revenueGap: number | null;
  /** Firm-MSOs the target needs less the plan's; null when not set or out of reach. */
  firmGap: number | null;
  /** The funnel against the needed launches (after the launch delay); empty when not set or out of reach. */
  funnel: TopDownYearV5[];
  anyShortfall: boolean;
};
