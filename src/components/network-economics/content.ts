/**
 * Copy for the illustrative network economics calculator, from the calculator
 * handoff (2026-12-08). Not yet shown anywhere on the investor page: the owner
 * will decide when and how to surface it. The definitions are to be confirmed
 * with finance first. Never call the revenue SaaS ARR, and never present the
 * defaults as guidance.
 */
export const networkEconomics = {
  path: "/investor/network-economics",
  eyebrow: "Illustrative network economics",
  title: "Explore the economics of the MSO network.",
  lede: "Adjust the assumptions to explore annual revenue and gross profit. These are hypothetical inputs, not Spaarke projections.",
  labels: {
    members: "Operating MSOs",
    annualRevenuePerMember: "Average annual MSO revenue",
    grossMarginPercent: "Gross margin assumption",
  },
  results: {
    revenue: "Annual consolidated revenue",
    grossProfit: "Annual gross profit",
    deliveryCost: "Annual delivery cost",
  },
  reset: "Reset assumptions",
  disclaimer:
    "Illustrative scenario only; not a forecast or investment return estimate. Assumes full-year operation, uniform average external service revenue, and consolidation without double-counting intercompany fees. Gross profit excludes central corporate expenses not allocated to delivery, onboarding capital, financing costs and taxes. Actual results may differ materially.",
  assumptions: [
    "Annual consolidated revenue = operating MSOs × average annual external MSO revenue.",
    "Annual gross profit = revenue × the assumed blended gross margin.",
    "Annual delivery cost = revenue − gross profit.",
    "A full year at steady state, not a ramp. It does not estimate acquisition, transition, working capital or funding needs.",
    "The $2.3M default comes from the illustrative 12-lawyer firm in the investor deck; 10 MSOs and a 30% margin are hypothetical scenario values.",
  ],
} as const;
