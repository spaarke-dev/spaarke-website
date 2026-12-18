/**
 * Synthetic fixtures for commercial model v2 (task 071). Every figure here is
 * invented. The approved assumptions and the revision 02 package's own figures
 * never enter git; they are checked privately by private-fixtures.test.ts.
 *
 * Each behavior fixture mirrors one acceptance fixture of the calculation
 * contract (section 7) with different numbers, and names the task whose tests
 * use it. Expected values are worked by hand and re-derived in
 * fixtures.test.ts, so a typo here fails before any engine relies on it.
 */
import { fixture as v4Fixture } from "../test-fixture";
import {
  V5_0503_DEFAULTS,
  V5_0504_DEFAULTS,
  V5_0505_DEFAULTS,
  V5_0506_DEFAULTS,
  V5_0507_DEFAULTS,
  V5_0508_DEFAULTS,
  V5_0509_DEFAULTS,
  V5_0510_DEFAULTS,
  V5_0511_DEFAULTS,
  V5_0512_DEFAULTS,
  V5_0513_DEFAULTS,
  V5_0514_DEFAULTS,
  V5_0515_DEFAULTS,
  V5_0517_DEFAULTS,
  V5_0518_DEFAULTS,
  V5_0519_DEFAULTS,
  V5_0521_DEFAULTS,
  V5_0523_DEFAULTS,
  V5_0524_DEFAULTS,
  V5_KEPT_KEYS,
  type InvestorV5Inputs,
} from "./types";

const kept = Object.fromEntries(V5_KEPT_KEYS.map((k) => [k, v4Fixture[k]])) as Pick<InvestorV5Inputs, (typeof V5_KEPT_KEYS)[number]>;

/**
 * The v4 synthetic fixture as task 081's conversion must produce it (contract C4):
 * F = 3000 × (1 − 12%) = 2640; C = F × (1 − 18%) = 2164.8; personnel F × 50%,
 * technology F × 12%, other the remainder; small and large cost at a 25% margin.
 */
export const convertedFromV4Fixture: InvestorV5Inputs = {
  ...kept,
  comparableBaseline: 3000,
  pricingBasis: 0,
  priceAdjustment: -12,
  baseFee: 2640,
  optionFees: 0,
  includedUnits: 0,
  expectedUnits: 0,
  overageRate: 0,
  dedicatedLoadedCost: 0,
  dedicatedMarkup: 0,
  dedicatedInCost: 1,
  reimbursables: 0,
  credits: 0,
  feeEscalation: 0,
  avoidedInvestment: 0,
  costPersonnel: 1320,
  costTechnology: 316.8,
  costOther: 528,
  smallCost: 525,
  largeCost: 3000,
  resourceFloor: 0,
  assuranceCost: 0,
  readinessLag: 0,
  retirementLag: 0,
  baseBilling: 0,
  optionBilling: 0,
  advanceMonths: 1,
  fundingMode: 1,
  seedAmount: 0,
  seedMonth: 1,
  minimumLiquidity: 0,
  // Release 05.03 keys at the defaults that reproduce 05.02.
  ...V5_0503_DEFAULTS,
  // Release 05.04 keys at the defaults that reproduce 05.03.
  ...V5_0504_DEFAULTS,
  ...V5_0505_DEFAULTS,
  ...V5_0506_DEFAULTS,
  ...V5_0507_DEFAULTS,
  ...V5_0508_DEFAULTS,
  ...V5_0509_DEFAULTS,
  ...V5_0510_DEFAULTS,
  ...V5_0511_DEFAULTS,
  ...V5_0512_DEFAULTS,
  ...V5_0513_DEFAULTS,
  ...V5_0514_DEFAULTS,
  ...V5_0515_DEFAULTS,
  ...V5_0517_DEFAULTS,
  ...V5_0518_DEFAULTS,
  ...V5_0519_DEFAULTS,
  ...V5_0521_DEFAULTS,
  ...V5_0523_DEFAULTS,
  ...V5_0524_DEFAULTS,
};

/** A v5-native synthetic scenario: relative pricing at a premium, fixed seed, phased activation. */
export const syntheticV5: InvestorV5Inputs = {
  ...convertedFromV4Fixture,
  priceAdjustment: 8,
  activationRamp: 4,
  deliveryFloor: 70,
  collectionLag: 0,
  costPersonnel: 1500,
  costTechnology: 340,
  costOther: 260,
  avoidedInvestment: 180,
  fundingMode: 0,
  seedAmount: 9000,
  minimumLiquidity: 500,
};

/** A catalogue-priced variant of the synthetic scenario (fixture B2 values). */
export const syntheticV5Catalogue: InvestorV5Inputs = {
  ...syntheticV5,
  pricingBasis: 1,
  comparableBaseline: 3200,
  baseFee: 3100,
  optionFees: 140,
  includedUnits: 200,
  expectedUnits: 230,
  overageRate: 12,
  dedicatedLoadedCost: 120,
  dedicatedMarkup: 20,
  dedicatedInCost: 0,
};

/** The contract's section 7 fixtures, each with its synthetic counterpart and the task that tests it. */
export const behaviorFixtures = {
  /** 1. Legacy parity: v5 code paths with legacy providers equal v4 over the synthetic fixture and random scenarios. */
  b1LegacyParity: { task: "074", v4: v4Fixture, tolerance: 1e-6 },

  /** 2. Fee bridge and independent cost. */
  b2FeeBridge: {
    task: "072, 073",
    quote: {
      base: 3100,
      option: 140,
      // (230 − 200) units × $12 = $360 a month = 4.32 K a year
      overageAnnual: 4.32,
      // 120 × (1 + 20%) = 144
      dedicated: 144,
      total: 3388.32,
    },
    comparable: 3200,
    vcp: 188.32,
    vcpPercent: 5.885,
    /** Price alone changes; cost stays at 2400. */
    priceCases: [
      { adjustment: -10, fee: 2880, gross: 480 },
      { adjustment: 0, fee: 3200, gross: 800 },
      { adjustment: 10, fee: 3520, gross: 1120 },
    ],
    cost: 2400,
    dedicated: { loadedCost: 120, markup: 20, fee: 144, costAddedWhenNotInPersonnel: 120 },
    overage: {
      included: 200,
      acceptedUnique: 230,
      /** Rework and duplicates are excluded before overage. */
      rework: 15,
      rate: 12,
      monthlyDollars: 360,
      /** At or below included capacity there is no overage. */
      noOverageAt: [200, 150],
    },
    zeroBaseline: { comparable: 0, vcpPercent: null },
    zeroRevenue: { revenue: 0, margin: null },
  },

  /** 3. Analysis is not revenue. The parent and local allocation diagnostic is out of scope (spec). */
  b3AnalysisNotRevenue: { task: "076, 078", vcpInRevenue: false, capabilityDividendInRevenue: false },

  /** 4. Assurance: retirement timing, floors, fallback, suspension, delayed readiness. */
  b4Assurance: {
    task: "090",
    timing: {
      readinessMonth: 4,
      retirementMonth: 9,
      before: 100,
      reduction: 15,
      /** Months 1 to 8 at 100; from month 9 at 85. */
      expected: { throughMonth8: 100, fromMonth9: 85 },
      suspendMonth: 11,
      /** Suspension restores the required cost from month 11. */
      fromSuspension: 100,
    },
    floor: { planned: 88, required: 92, result: 92, fallback: 6, withFallbackNotIncluded: 98, withFallbackIncluded: 92 },
    delayedReadiness: { earlier: 4, later: 10, retirementMonth: 9, laterCostsMore: true },
    insufficientCapacityBlocksApproval: true,
  },

  /** 5. Productivity ledger. */
  b5Productivity: {
    task: "091",
    items: 15000,
    beforeMinutes: 10,
    afterMinutes: 5,
    // 15000 × (10 − 5) / 60
    hours: 1250,
    productiveHours: 1800,
    fte: 0.6944444444,
    baselineCost: 240,
    residualHuman: 90,
    ai: 30,
    allocated: 120,
    reductionPercent: 50,
    released: 80,
    redeployed: 50,
    monetized: 30,
    availableForRetirement: 0,
    rejectedRetirement: 5,
    cashWithoutRemovedSpend: 0,
  },

  /** 6. Billing terms and contract balances. */
  b6Billing: {
    task: "075, 084",
    advance: {
      billed: 60,
      billMonth: 1,
      firstEarnMonth: 2,
      months: 12,
      monthlyEarned: 5,
      expected: [
        { month: 1, revenue: 0, cashIn: 60, liability: 60 },
        { month: 2, revenue: 5, cashIn: 0, liability: 55 },
        { month: 13, revenue: 5, cashIn: 0, liability: 0 },
      ],
    },
    arrears: {
      earned: 40,
      month: 1,
      collectMonth: 2,
      expected: [
        { month: 1, revenue: 40, receivables: 40, collected: 0 },
        { month: 2, revenue: 0, receivables: 0, collected: 40 },
      ],
    },
  },

  /** 7. Approval controls. */
  b7Controls: {
    task: "087, 093",
    behaviors: [
      "A quality or attorney-burden breach blocks approval of claimed savings",
      "Negative cash flags review and is never filled",
      "Missing approved service or cost assumptions flag review",
      "Historical snapshots are never recalculated",
      "An investor cannot retrieve private costs or records",
      "Only an authorized principal approves",
      "The output hash is reproducible",
    ],
  },
} as const;

/**
 * Engine 05.04: syntheticV5 with an invented firm mix (70% Small, 25% Medium,
 * 5% Large) and invented Small and Large terms; Small firms here do not cover
 * their delivery cost, so the exhibits have a size difference to state.
 */
export const syntheticV5Mix: InvestorV5Inputs = {
  ...syntheticV5,
  mixSmall: 70,
  mixMedium: 25,
  mixLarge: 5,
  firmSizes: {
    small: { firmRevenue: 4100, partnerProfit: 1300, partners: 7, comparableBaseline: 950, costPersonnel: 1400, costTechnology: 200, costOther: 150 },
    large: { firmRevenue: 30000, partnerProfit: 9000, partners: 40, comparableBaseline: 4600, costPersonnel: 2400, costTechnology: 500, costOther: 380 },
  },
};
