/**
 * Illustrative MSO network economics (owner, 2026-12-08): Spaarke's view as
 * the operator of the network, for investors. Not the law firm's savings
 * estimate (src/components/services/estimate), which answers a different
 * question.
 *
 * Consolidated external service revenue and gross profit only: no law firm
 * legal fees, EBITDA, valuation or investor returns. A full-year steady
 * state, not a ramp. The defaults are hypothetical scenario inputs, not
 * forecasts: $2.3M comes from the deck's illustrative 12-lawyer firm, and 10
 * MSOs at a 30% blended gross margin are scenario values. The revenue and
 * margin definitions are to be confirmed with finance before this is shown.
 *
 * All amounts are US dollars, not millions; the UI formats them.
 */

export type NetworkInputs = {
  /** Operating MSOs, a whole number. */
  members: number;
  /** Average annual external revenue per MSO, in dollars. */
  annualRevenuePerMember: number;
  /** Assumed blended network gross margin, in percent. */
  grossMarginPercent: number;
};

export type NetworkResult = {
  revenue: number;
  grossProfit: number;
  deliveryCost: number;
};

export const DEFAULTS: NetworkInputs = {
  members: 10,
  annualRevenuePerMember: 2_300_000,
  grossMarginPercent: 30,
};

/** Slider bounds and steps; the model rejects anything outside them. */
export const BOUNDS = {
  members: { min: 1, max: 100, step: 1 },
  annualRevenuePerMember: { min: 500_000, max: 5_000_000, step: 100_000 },
  grossMarginPercent: { min: 5, max: 60, step: 1 },
} as const satisfies Record<keyof NetworkInputs, { min: number; max: number; step: number }>;

function within(v: number, b: { min: number; max: number }): boolean {
  return Number.isFinite(v) && v >= b.min && v <= b.max;
}

/** Whether the inputs are inside the illustrative bounds. */
export function isValid(i: NetworkInputs): boolean {
  return (
    Number.isInteger(i.members) &&
    within(i.members, BOUNDS.members) &&
    within(i.annualRevenuePerMember, BOUNDS.annualRevenuePerMember) &&
    within(i.grossMarginPercent, BOUNDS.grossMarginPercent)
  );
}

/**
 * Revenue = MSOs × average external revenue per MSO; gross profit = revenue ×
 * margin; delivery cost = revenue − gross profit. Full precision; the UI
 * rounds. Throws on inputs outside the bounds.
 */
export function calculateNetwork(i: NetworkInputs): NetworkResult {
  if (!isValid(i)) throw new RangeError("Inputs outside illustrative model bounds");
  const revenue = i.members * i.annualRevenuePerMember;
  const grossProfit = (revenue * i.grossMarginPercent) / 100;
  return { revenue, grossProfit, deliveryCost: revenue - grossProfit };
}
