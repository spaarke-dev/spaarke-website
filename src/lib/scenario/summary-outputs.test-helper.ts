/** Engine 05.19: the monthly network fields it added. */
export const ENGINE_0519_ROW_FIELDS: readonly string[] = ["badDebt", "depreciation", "ebit", "tax", "netIncome", "capex", "taxPaid", "costsPaid", "payables"];
/** Engine 05.19: the annual network fields it added. */
export const ENGINE_0519_ANNUAL_FIELDS: readonly string[] = [...ENGINE_0519_ROW_FIELDS, "lossCarryforward", "ebitdaMargin", "fcfMargin", "revenueGrowth", "ruleOf40", "ruleOf40Fcf"];

/** Engine 05.21: the commercial capacity outputs it added, wherever they sit (metrics years, alternatives, per size). */
// Engine 05.22 adds centralRule and the capital measures; additive, proven in investor-v5-0522.test.ts.
export const ENGINE_0521_FIELDS: readonly string[] = ["salesCapacity", "salesCapacityGap", "securedCovered", "stillToFind", "capacitySchedule", "centralRule", "externalCapitalRaised", "investmentProductivity", "operatingEfficiency", "capitalUtilization", "oneFirm"];
const withoutFields = (x: unknown, keys: readonly string[]): unknown =>
  Array.isArray(x)
    ? x.map((v) => withoutFields(v, keys))
    : x && typeof x === "object"
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).filter(([k]) => !keys.includes(k)).map(([k, v]) => [k, withoutFields(v, keys)]))
      : x;

/** The executive summary's additive outputs (2026-12-13), removed so the earlier releases' digests still prove their figures unchanged. */
export function withoutSummaryOutputs<T extends Record<string, unknown>>(out: T): T {
  // Engine 05.21: its fields are additive and absent (null) at the defaults, which reproduce 05.20.
  const o = withoutFields(out, ENGINE_0521_FIELDS) as Record<string, unknown>;
  delete o.ledger;
  // Release 05.08: the levers summary (null unless leverMode is 1).
  delete o.levers;
  // Model review 2026-12-15: the corrected views (the portfolio and steady-state views on the firm sizes, the tornado on the
  // 60-month funding need) are tested on their own; their additive fields are removed so every other figure stays proven.
  delete o.portfolio;
  delete o.scale;
  delete o.capacity;
  delete o.tornado;
  if (Array.isArray(o.sensitivities))
    // 2026-12-16: troughMonth and autoRaise60 are additive too.
    o.sensitivities = o.sensitivities.map(({ fundingNeed60: _n, needDelta: _d, troughMonth: _t, autoRaise60: _r, autoRaise24: _r24, ...x }) => (void _n, void _d, void _t, void _r, void _r24, x));
  const acq = o.acquisition as
    { launchFeasibility: { years: Record<string, unknown>[] } } | undefined;
  if (acq) {
    const years = acq.launchFeasibility.years.map(({ casesNeeded: _c, qualifiedNeeded: _q, cacInYear: _k, ...y }) => (void _c, void _q, void _k, y));
    o.acquisition = { ...acq, launchFeasibility: { ...acq.launchFeasibility, years } };
  }
  const net = o.network as
    | { rows: Record<string, unknown>[]; annual: Record<string, unknown>[]; funding: Record<string, unknown>; financials?: unknown }
    | undefined;
  if (net) {
    const funding = { ...net.funding };
    for (const k of ["capitalSelected", "openingCash", "minimumLiquidity", "reservePercent", "fundingToSustainability"]) delete funding[k];
    // Engine 05.22: the components of capitalization are additive, proven in investor-v5-0522.test.ts.
    for (const k of ["requiredOperatingCapital", "liquidityReserve", "contingencyReserve", "openingCashCredit", "minimumCapitalization", "externalCapitalRaised", "strategicHeadroom"]) delete funding[k];
    // Engine 05.20: the sized requirement holds the minimum cash balance, a deliberate change to every release, so the
    // sizing and the cash it finances are proven in investor-v5-0520.test.ts; the operating cash flows stay proven here.
    for (const k of ["autoRaise24", "autoRaise60", "troughMonth", "troughCash", "firstBreachMonth", "gapToZero", "gapToMinimum", "minimumBreaches"]) delete funding[k];
    // Engine 05.19: the capex, tax, payables and bad debt fields are additive (0 at the defaults, which reproduce 05.18).
    const without = (x: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k)));
    const { financials: _fin, ...rest } = net;
    void _fin;
    o.network = {
      ...rest,
      rows: net.rows.map((r) => without(r, [...ENGINE_0519_ROW_FIELDS, "financing", "cash"])),
      funding,
      annual: net.annual.map(({ fullScope: _f, exits: _e, ...y }) => (void _f, void _e, without(y, ENGINE_0519_ANNUAL_FIELDS))),
    };
  }
  return o as T;
}
