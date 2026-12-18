/**
 * Version labels people read (Ralph, 2026-12-12): "Engine v05.04 | Model v05.01".
 *
 * - The engine is the calculation code. Its major number is the generation
 *   (investor-v4, investor-v5); its minor number goes up with each release that
 *   changes how figures are calculated. Raise the minor here in that release.
 * - The model is the assumption set: the inputs and presets Spaarke approves.
 *   A set names its own release in `modelVersion`; without one, its version
 *   string stands in.
 *
 * Pure: no figures, safe on the client.
 */
export const ENGINE_RELEASES: Record<string, string> = {
  // Frozen: the model investors used before commercial v2.
  "investor-v4": "04.00",
  // Commercial v2: release 1 (independent price and cost, funding modes) and
  // release 2 (readiness, capacity and the productivity ledger), 2026-12-11;
  // 05.03 (BP-03): profiles per cohort, catalog pricing with a target VCP,
  // attrition, funnel feasibility, the ranked tornado and member alternatives.
  // Every 05.03 input defaults to the 05.02 result.
  // 05.04 (2026-12-13): the firm mix (Small, Medium and Large cohorts), the
  // launch driver (plan, funnel or Year 5 revenue target) and the top-down
  // check. Every 05.04 input defaults to the 05.03 result.
  // 05.05 (2026-12-14): signings by firm size, with onboarding and ramp by
  // size and a quarterly signing spread. Every 05.05 input defaults to the
  // 05.04 result.
  // 05.06 (2026-12-14): launch cost as a share of each firm's comparable
  // spend, by firm size. Every 05.06 input defaults to the 05.05 result.
  // 05.07 (2026-12-14): operating spend derived per firm size from attorneys,
  // revenue per attorney and the cost shares. Attorneys 0 reproduces 05.06.
  // 05.08 (2026-12-14): the three levers, operating savings, the Value Capture
  // Premium and delivery efficiency from the firm's own spend. leverMode 0 reproduces 05.07.
  // 05.09 (2026-12-15, model review): signings from Year 1 and growth rates by
  // size and year, and central capacity steps from month 1 that each cost less
  // than the last (capacityMode 2). signingsMode 0 and capacityStepDecline 0
  // reproduce 05.08's inputs. The review's corrections apply to every release:
  // the levers' existing operations cost follows activation, launch cost is
  // spent over onboarding, the sensitivities move the inputs each mode reads
  // across every firm size, the tornado ranks the 60-month funding need, and
  // the portfolio and steady-state views read the firm sizes in contract Year 5.
  // 05.10 (2026-12-15, financial spec Phase B): an own annual capability cost
  // per firm size (capabilityCost; 0 keeps the share of the fee and reproduces
  // 05.09), and additive investor metrics: CRR, ARR and backlog, member
  // investment and payback by size, margin by contract age, burn multiple and
  // capital productivity.
  // 05.11 (2026-12-15, financial spec Phase C): contract term, renewal rate,
  // termination notice and fee per firm size (defaults: no fixed term, full
  // renewal, none; they reproduce 05.10), and additive contract durability
  // metrics: TCV and remaining commitment, weighted term, termination
  // exposure, GRR, NRR, the ARR bridge, retention and renewal, concentration.
  // 05.12 (2026-12-15, financial spec Phase D): loaded cost per delivery FTE
  // and per central FTE and the onboarding team per firm (0, not entered,
  // reproduces 05.11), and additive operating leverage metrics: delivery,
  // onboarding and central FTEs, FTEs by contract year and avoided, revenue
  // and gross profit per FTE, concurrent onboarding and members per central FTE.
  // 05.13 (2026-12-15): the transformation can start during onboarding
  // (transformationLead, months before go-live, per firm size); 0 reproduces 05.12.
  // 05.14 (2026-12-15): central SG&A as the Year 1 budget, then a share of
  // revenue that falls as revenue doubles (capacityMode 3, centralRevenueShare,
  // centralShareDecline); modes 0 to 2 reproduce 05.13.
  // 05.15 (2026-12-15, financial spec Phase E): the sales cycle per firm size
  // and onboarding FTEs available by year (0, not entered or no limit,
  // reproduces 05.14), and additive, report-only metrics: conversion, the
  // opportunities the signings need and the pipeline in progress, and the
  // gaps against the funnel, onboarding capacity and central capacity.
  // 05.16 (2026-12-16): advance billing continues past month 60 for firms
  // still under contract, so the last advance invoice is not lost at the
  // horizon. No new inputs; same-month and arrears billing are unchanged.
  // 05.17 (2026-12-16, Builder Step 2): growth in operating demand
  // (demandGrowth, member side only) and levers.growth, the conventional and
  // MLO spend and the gap at that growth and on a 0 to 100% curve. 0
  // reproduces 05.16; Spaarke's revenue, cost, network and capital never move.
  // 05.18 (2026-12-16, Builder Step 4): the acquisition pace
  // (acquisitionPace), a timing profile that moves a share of each year's
  // signings one year earlier or later, keeping the five-year total unless
  // firms move past Year 5; acquisitionPace in the result reports the move
  // and the years over onboarding capacity or the funnel. 0 reproduces 05.17.
  // 05.19 (2026-12-16, the reports' missing financial inputs): capital
  // expenditure by year with a depreciation life, an income tax rate with
  // losses carried forward, days payable outstanding, bad debt on billed
  // revenue and a yearly onboarding limit; additive outputs for depreciation,
  // EBIT, tax, net income, capex, free cash flow after capex and tax, the FCF
  // margin and the Rule of 40. Every input at 0 reproduces 05.18.
  // 05.20 (owner, 2026-12-16): the sized funding requirement holds the minimum
  // cash balance on top of the reserve: peak need x (1 + reserve) + minimum
  // cash - opening cash. Every other output is unchanged.
  // 05.21 (owner, 2026-12-16, Q11): commercial capacity inputs: sales headcount
  // by year and opportunities per seller (sales capacity), the secured pipeline,
  // and the member's capacity tiers for the economics of growth. Additive
  // outputs only; every input at 0 reproduces 05.20.
  // 05.22 (owner, 2026-12-16): capitalization in components (additive
  // outputs): required operating capital (the peak cumulative operating
  // funding need, before reserves), the liquidity reserve (minimum cash), the
  // contingency reserve (the reserve percentage, 0 in the Plan Case) and
  // strategic headroom (capital raised above the requirement). Capital
  // metrics in three categories: investment capital productivity (outputs over
  // external capital raised), operating capital efficiency (over the operating
  // funding need) and capital utilization. Central budget inputs beyond Year 1
  // are inactive while central cost scales with revenue. Additive only.
  // 05.23 (owner, 2026-12-18): member revenue growth and pooled delivery. The
  // member's growth steps the fees up on each anniversary (delivery cost grows
  // by its variable share only), capability growth with an optional cap, and a
  // pooled delivery center. Every new input at 0 reproduces 05.22.
  // 05.24 (owner, 2026-12-18): the growth pass-through, a contract term. The
  // fees pass on memberGrowth x growthPassThrough each anniversary; delivery
  // cost still grows by memberGrowth x variableShareMlo. The member view grows
  // the member's own cost by memberGrowth x variableShareBaseline, and the
  // growth view's fee line uses the pass-through. 100 reproduces 05.23.
  "investor-v5": "05.24",
  "mlo-v3": "03.00",
};

export function engineLabel(engineVersion: string): string {
  const r = ENGINE_RELEASES[engineVersion];
  return r ? `Engine v${r}` : `Engine ${engineVersion}`;
}

export function modelLabel(model: { modelVersion?: string; version?: string } | null | undefined): string | null {
  if (!model) return null;
  if (model.modelVersion) return `Model v${model.modelVersion}`;
  return model.version ? `Model ${model.version}` : null;
}

/** "Engine v05.04 | Model v05.01", or the engine alone when there is no model. */
export function versionLabel(engineVersion: string, model?: { modelVersion?: string; version?: string } | null): string {
  const m = modelLabel(model);
  return m ? `${engineLabel(engineVersion)} | ${m}` : engineLabel(engineVersion);
}
