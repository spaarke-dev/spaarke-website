/**
 * Synthetic, staff-only investment inputs for the R6 preview and tests (BP-03
 * task 071). Every figure is invented, in the engine's unit (USD thousands),
 * and none comes from a private set (contract C4). Used until a staff
 * assumption set carries approved investment inputs (decision M6).
 */
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { InvestmentInputs } from "@/lib/scenario/investment";

export const SYNTHETIC_STAFF_INVESTMENT: InvestmentInputs = {
  multiples: { low: 4, mid: 7, high: 10 },
  netDebt: "model",
  safeAmount: 1500,
  valuationCap: 15000,
  capBasis: "postMoney",
  safeDiscount: 20,
  pricedRoundValuation: 18000,
  optionPoolIncrease: 5,
  laterRoundDilution: [20],
  exitYears: 5,
};

/** A weaker run of the same engine for the downside case: fewer launches from Year 3 and a lower price. */
export function syntheticDownside(base: InvestorV5Inputs): InvestorV5Inputs {
  return {
    ...base,
    launches3: Math.floor(base.launches3 / 2),
    launches4: Math.floor(base.launches4 / 2),
    launches5: Math.floor(base.launches5 / 2),
    priceAdjustment: base.priceAdjustment - 10,
  };
}
