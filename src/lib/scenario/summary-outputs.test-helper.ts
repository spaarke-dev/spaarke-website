/** The executive summary's additive outputs (2026-12-13), removed so the earlier releases' digests still prove their figures unchanged. */
export function withoutSummaryOutputs<T extends Record<string, unknown>>(out: T): T {
  const o = { ...out } as Record<string, unknown>;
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
    o.sensitivities = o.sensitivities.map(({ fundingNeed60: _n, needDelta: _d, troughMonth: _t, autoRaise60: _r, ...x }) => (void _n, void _d, void _t, void _r, x));
  const acq = o.acquisition as
    { launchFeasibility: { years: Record<string, unknown>[] } } | undefined;
  if (acq) {
    const years = acq.launchFeasibility.years.map(({ casesNeeded: _c, qualifiedNeeded: _q, cacInYear: _k, ...y }) => (void _c, void _q, void _k, y));
    o.acquisition = { ...acq, launchFeasibility: { ...acq.launchFeasibility, years } };
  }
  const net = o.network as
    | { annual: Record<string, unknown>[]; funding: Record<string, unknown> }
    | undefined;
  if (net) {
    const funding = { ...net.funding };
    for (const k of ["capitalSelected", "openingCash", "minimumLiquidity", "reservePercent", "fundingToSustainability"]) delete funding[k];
    o.network = { ...net, funding, annual: net.annual.map(({ fullScope: _f, exits: _e, ...y }) => (void _f, void _e, y)) };
  }
  return o as T;
}
