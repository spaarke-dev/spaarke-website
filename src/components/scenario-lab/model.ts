/**
 * The investor scenario lab: four independent sensitivity models, from the
 * scenario lab handoff (2026-12-08). Pure functions, no I/O: nothing a reader
 * enters leaves the page. These are sensitivities, not forecasts, results or
 * returns; the numbers are to be checked against the production financial
 * model before investors see them.
 */

/** The deck's planning estimate of target firms, the penetration denominator. */
export const TARGET_FIRMS = 7072;

/** Member portfolio. Fees in millions of dollars a year, margin in percent. */
export type PortfolioInputs = {
  small: number;
  mid: number;
  large: number;
  smallFee: number;
  midFee: number;
  largeFee: number;
  margin: number;
};

export function portfolio(v: PortfolioInputs) {
  const members = v.small + v.mid + v.large;
  const revenue = (v.small * v.smallFee + v.mid * v.midFee + v.large * v.largeFee) * 1e6;
  return {
    members,
    revenue,
    grossProfit: (revenue * v.margin) / 100,
    penetration: (members / TARGET_FIRMS) * 100,
  };
}

/** One dedicated MSO. Fee in millions, capital and overhead in thousands. */
export type CapitalInputs = { fee: number; margin: number; capital: number; overhead: number };

export function capital(v: CapitalInputs) {
  const revenue = v.fee * 1e6;
  const grossProfit = (revenue * v.margin) / 100;
  const contribution = grossProfit - v.overhead * 1000;
  return {
    grossProfit,
    contribution,
    contributionMargin: (contribution / revenue) * 100,
    /** Simple steady-state payback in months; null when contribution is not positive. */
    paybackMonths: contribution > 0 ? ((v.capital * 1000) / contribution) * 12 : null,
  };
}

/** A repeatable workflow. Minutes per transaction, dollars per hour and per transaction. */
export type WorkflowInputs = { volume: number; before: number; after: number; labor: number; tech: number };

export function workflow(v: WorkflowInputs) {
  const current = ((v.volume * v.before) / 60) * v.labor;
  const modeled = v.volume * ((v.after / 60) * v.labor + v.tech);
  const savings = current - modeled;
  return { current, modeled, savings, reduction: (savings / current) * 100 };
}

/** Five-year maturity. Fee in millions, rates in percent a year. */
export type MaturityInputs = { fee: number; margin: number; feeDecline: number; costDecline: number };

/** Year five is four annual steps after year one. */
const STEPS = 4;

export function maturity(v: MaturityInputs) {
  const fee = v.fee * 1e6 * Math.pow(1 - v.feeDecline / 100, STEPS);
  const cost = v.fee * 1e6 * (1 - v.margin / 100) * Math.pow(1 - v.costDecline / 100, STEPS);
  return { fee, cost, grossProfit: fee - cost, margin: ((fee - cost) / fee) * 100 };
}
