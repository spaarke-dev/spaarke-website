/** The executive summary's additive outputs (2026-12-13), removed so the earlier releases' digests still prove their figures unchanged. */
export function withoutSummaryOutputs<T extends Record<string, unknown>>(out: T): T {
  const o = { ...out } as Record<string, unknown>;
  delete o.ledger;
  // Release 05.08: the levers summary (null unless leverMode is 1).
  delete o.levers;
  const net = o.network as { annual: Record<string, unknown>[]; funding: Record<string, unknown> } | undefined;
  if (net) {
    const funding = { ...net.funding };
    for (const k of ["capitalSelected", "openingCash", "minimumLiquidity", "reservePercent", "fundingToSustainability"]) delete funding[k];
    o.network = { ...net, funding, annual: net.annual.map(({ fullScope: _f, exits: _e, ...y }) => (void _f, void _e, y)) };
  }
  return o as T;
}
