/**
 * Model review 2026-12-15 (F7): which inputs the scenario's own modes leave
 * unread, and why. The model workbook greys these cells and the upload check
 * flags a change to one, so a value typed where the engine does not look is
 * never mistaken for a change to the plan.
 *
 * Every rule here is checked by inactive-inputs.test.ts: changing a flagged
 * input leaves every result the same.
 */
import type { InvestorV5Inputs, InvestorV5Key } from "./commercial/types";
import { GROWTH_KEYS, MIX_KEYS, ONBOARD_KEYS, QUARTER_KEYS, RAMP_KEYS, SIGN_KEYS, V5_0507_KEYS, V5_0508_KEYS, V5_0523_KEYS, V5_0524_KEYS } from "./commercial/types";

const LAUNCH_KEYS: readonly InvestorV5Key[] = ["launches1", "launches2", "launches3", "launches4", "launches5"];

/** The illustration inputs retired by the model review (F3): the portfolio now reads the firm sizes. */
export const RETIRED_PORTFOLIO_KEYS: readonly InvestorV5Key[] = ["small", "mid", "large", "smallFee", "smallCost", "largeFee", "largeCost"];

/** The catalog price inputs: read only with the catalog basis and without the levers. */
const CATALOG_PRICE_KEYS: readonly InvestorV5Key[] = [
  "baseFee",
  "targetVcpMode",
  "targetVcp",
  "optionFees",
  "optionBilling",
  "overageRate",
  "expectedUnits",
  "includedUnits",
  "dedicatedMarkup",
  "reimbursables",
  "credits",
];

/** The planned cost lines and the two-clock timing: replaced by the levers' own cost path. */
const PLANNED_COST_KEYS: readonly InvestorV5Key[] = [
  "costPersonnel",
  "costTechnology",
  "costOther",
  "costDecline",
  "resourceFloor",
  "readinessLag",
  "retirementLag",
];

// Release 05.23: member growth, capability growth and pooled delivery act on the levers' fee and cost.
const LEVER_KEYS: readonly InvestorV5Key[] = [...V5_0508_KEYS.filter((k) => k !== "leverMode"), "capabilityCost", "transformationLead", ...V5_0523_KEYS, ...V5_0524_KEYS];
const DERIVED_DOLLAR_KEYS: readonly InvestorV5Key[] = ["firmRevenue", "partnerProfit", "comparableBaseline"];
const DERIVATION_KEYS = V5_0507_KEYS.filter((k) => k !== "attorneys");
const SIZE_SCHEDULE_KEYS: readonly InvestorV5Key[] = [
  ...Object.values(SIGN_KEYS).flat(),
  ...Object.values(ONBOARD_KEYS),
  ...Object.values(RAMP_KEYS),
  ...QUARTER_KEYS,
  "signingsMode",
  ...Object.values(GROWTH_KEYS).flat(),
];
const LATER_SIGN_KEYS: readonly InvestorV5Key[] = Object.values(SIGN_KEYS).flatMap((k) => k.slice(1));
const GROWTH_RATE_KEYS: readonly InvestorV5Key[] = Object.values(GROWTH_KEYS).flat();

/** The rules in order; the first that names a key gives its reason. */
function rules(a: InvestorV5Inputs): [boolean, readonly InvestorV5Key[], string][] {
  const levers = a.leverMode === 1;
  const tiers = a.launchDriver === 3;
  return [
    [true, RETIRED_PORTFOLIO_KEYS, "Not used: the portfolio reads the firm sizes"],
    [levers, ["pricingBasis", "priceAdjustment", ...CATALOG_PRICE_KEYS], "Not used while the three levers set the price"],
    // Release 05.12: with the levers on, the personnel cost still sets the personnel share of operations for delivery FTEs.
    [levers, PLANNED_COST_KEYS.filter((k) => !(k === "costPersonnel" && a.deliveryFteCost > 0)), "Not used while the three levers set the delivery cost"],
    [!levers, LEVER_KEYS, "Not used unless the three levers are on"],
    [levers && a.capabilityCost > 0, ["capabilityCostShare"], "Not used while the annual cost of new capabilities is set"],
    [levers && a.capabilityPremium <= 0, ["capabilityGrowth", "capabilityCap"], "Not used without a Value Capture Premium"],
    [levers && a.pooledShare <= 0, ["pooledEfficiency", "poolStart"], "Not used until a pooled share is set"],
    [a.contractTerm <= 0, ["renewalRate"], "Not used without a fixed contract term"],
    [a.capacityMode !== 3, ["centralRevenueShare", "centralShareDecline"], "Not used unless central cost scales with revenue"],
    // Release 05.22: with central cost scaling with revenue, only the Year 1 budget (the floor) is read.
    [a.capacityMode === 3, ["direct2", "centralGrowth"], "Not used while central cost scales with revenue: the Year 1 budget is the floor"],
    // Central capacity steps hold the Year 2 budget and add the steps from Year 3, so the budget growth is not read.
    [a.capacityMode === 1, ["centralGrowth"], "Not used with capacity steps after Year 2: the Year 2 budget holds and the steps add capacity"],
    [a.onboardingTeam <= 0, ["onboardingCapacity1", "onboardingCapacity2", "onboardingCapacity3", "onboardingCapacity4", "onboardingCapacity5"], "Not used until the onboarding team per firm is set"],
    [!levers && a.pricingBasis === 0, CATALOG_PRICE_KEYS, "Not used with the relative price basis"],
    [a.attorneys > 0, DERIVED_DOLLAR_KEYS, "Not used while attorneys is above 0: derived from the firm's people"],
    [a.attorneys <= 0, DERIVATION_KEYS, "Not used while attorneys is 0: the dollar inputs stand"],
    [tiers, [...LAUNCH_KEYS, ...MIX_KEYS], "Not used while signings by firm size set the launches"],
    [!tiers, SIZE_SCHEDULE_KEYS, "Not used unless signings by firm size set the launches"],
    [a.signingsMode === 1, LATER_SIGN_KEYS, "Not used while growth rates set Years 2 to 5"],
    [a.signingsMode !== 1, GROWTH_RATE_KEYS, "Not used while the signings are typed by year"],
  ];
}

/** Each input the scenario's modes leave unread, with the reason. */
export function inactiveInputs(a: InvestorV5Inputs): Map<InvestorV5Key, string> {
  const out = new Map<InvestorV5Key, string>();
  for (const [on, keys, why] of rules(a)) {
    if (!on) continue;
    for (const k of keys) if (!out.has(k)) out.set(k, why);
  }
  return out;
}
