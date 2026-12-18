import { LAUNCH_MAX } from "@/lib/scenario/levers";
import type { InvestorV5Key } from "@/lib/scenario/commercial/types";
import type { FieldSpec } from "../parts";
import { INVESTOR_VIEW_IDS, LAB_GROUPS, type InvestorViewId, type LabGroup, type Unit } from "./views";

/**
 * The investor lab's views on the commercial-v2 model (investor-v5, BP-02
 * tasks 078 and 079). The same eleven view ids and four groups as v4, so a
 * link or a saved view carries over; the assumptions are the v5 ones: a fee
 * priced against the comparable baseline or built from a catalog, delivery
 * cost planned by line and independent of price, billing terms, and a choice
 * of a fixed seed or the auto-sized raise. There is no fee decline. Network
 * firms are "members"; "partner" means a member firm's own equity partners.
 * Ranges are slider bounds only, never set figures.
 */

export type FieldV5 = FieldSpec & { key: InvestorV5Key; unit: Unit };

const f = (key: InvestorV5Key, label: string, min: number, max: number, step = 1, unit: Unit = ""): FieldV5 => ({
  key,
  label,
  min,
  max,
  step,
  unit,
});

const feeFields = [
  f("comparableBaseline", "Comparable baseline spend", 100, 10000, 10, "$K"),
  // Release 05.08: the three levers (read when the set's leverMode is 1)
  f("operatingSavings", "Operating savings on existing operations", 0, 60, 0.5, "%"),
  f("capabilityPremium", "Premium for new capabilities (Value Capture Premium)", 0, 60, 0.5, "%"),
  f("pricingBasis", "Pricing basis (0 relative to the baseline, 1 catalog)", 0, 1),
  f("priceAdjustment", "Price against the comparable baseline", -40, 40, 0.5, "%"),
  f("feeEscalation", "Annual contractual escalation", -10, 10, 0.5, "%"),
  // Engine 05.23: member revenue growth (read when the set's leverMode is 1)
  f("memberGrowth", "Member's annual growth (the fees step up by its passed-on share each anniversary)", 0, 30, 0.5, "%"),
  // Engine 05.24: the share of that growth the fees pass on (a contract term)
  f("growthPassThrough", "Growth pass-through (share of the member's growth the fees pass on)", 0, 100, 5, "%"),
  f("capabilityGrowth", "Annual growth in capabilities", 0, 30, 0.5, "%"),
  f("capabilityCap", "Ceiling on the capability fee, share of today's spend (0 no ceiling)", 0, 100, 1, "%"),
];
const catalogFields = [
  f("baseFee", "Catalog base fee", 0, 20000, 10, "$K"),
  f("optionFees", "Annual option fees", 0, 5000, 10, "$K"),
  f("includedUnits", "Included units per month", 0, 500000, 100),
  f("expectedUnits", "Expected units per month", 0, 500000, 100),
  f("overageRate", "Overage rate per unit above the included units", 0, 100, 0.01, "$"),
  f("dedicatedLoadedCost", "Dedicated resource loaded cost", 0, 5000, 10, "$K"),
  f("dedicatedMarkup", "Dedicated resource markup", 0, 100, 1, "%"),
  f("dedicatedInCost", "Dedicated cost already in the cost lines (1 yes, 0 no)", 0, 1),
  f("reimbursables", "Annual reimbursables", 0, 2000, 10, "$K"),
  f("credits", "Annual credits", 0, 2000, 10, "$K"),
  f("targetVcpMode", "Catalog base fee from the target VCP (1 yes, 0 direct quote)", 0, 1),
  f("targetVcp", "Target VCP against the comparable baseline (analysis)", -40, 40, 0.5, "%"),
];
const costFields = [
  // Release 05.08: delivery efficiency (read when the set's leverMode is 1)
  f("transformationReduction", "Process efficiency gain", 0, 80, 1, "%"),
  f("transformationMonths", "Transformation period", 0, 48, 1, "months"),
  f("ongoingEfficiency", "Ongoing efficiency after the transformation, a year", 0, 20, 0.5, "%"),
  f("transformationLead", "Transformation months before go-live", 0, 12, 1, "months"),
  f("capabilityCostShare", "Cost of new capabilities, share of their fee", 0, 100, 1, "%"),
  f("capabilityCost", "Annual cost of new capabilities", 0, 10000, 10, "$K"),
  // Engine 05.23: pooled delivery
  f("pooledShare", "Pooled share of existing operations (0 no pooling)", 0, 100, 1, "%"),
  f("pooledEfficiency", "Saving from pooling", 0, 90, 1, "%"),
  f("poolStart", "Months after go-live before work pools (0 at the end of the transformation)", 0, 60, 1, "months"),
  f("costPersonnel", "Delivery personnel cost per year", 0, 10000, 10, "$K"),
  f("costTechnology", "Technology and AI cost per year", 0, 5000, 10, "$K"),
  f("costOther", "Other delivery cost per year", 0, 5000, 10, "$K"),
  f("costDecline", "Annual delivery cost change from productivity", -10, 25, 0.5, "%"),
  f("resourceFloor", "Minimum delivery cost per year", 0, 10000, 10, "$K"),
  f("assuranceCost", "Assurance cost per year", 0, 2000, 10, "$K"),
  f("readinessLag", "Months before productivity savings start", 0, 36, 1, "months"),
  f("retirementLag", "Months before legacy cost retires", 0, 36, 1, "months"),
];
const memberFields = [
  f("firmRevenue", "Firm annual revenue", 1000, 50000, 250, "$K"),
  f("partnerProfit", "Current annual partner profit", 0, 20000, 50, "$K"),
  f("partners", "Equity partners", 1, 50),
  ...feeFields,
  f("baselineGrowth", "Annual growth of the comparable baseline", 0, 10, 0.5, "%"),
  f("avoidedInvestment", "Capability Dividend (analysis): avoided annual investment", 0, 5000, 10, "$K"),
  f("buildUpfront", "Internal build: upfront cost (0 not entered)", 0, 20000, 50, "$K"),
  f("buildIncremental", "Internal build: annual running cost (0 not entered)", 0, 10000, 25, "$K"),
  f("transitionCost", "Transition cost to the MLO (0 not entered)", 0, 5000, 25, "$K"),
  f("newServiceRevenue", "New service revenue a year (0 not entered)", 0, 20000, 50, "$K"),
  f("newServiceMargin", "New service margin", 0, 100, 1, "%"),
  f("realizedMarginGain", "Realized margin gain a year (0 not entered)", 0, 10000, 25, "$K"),
  f("variableShareBaseline", "Variable share of today's spend", 0, 100, 1, "%"),
  f("variableShareMlo", "Variable share of the MLO fee", 0, 100, 1, "%"),
  f("memberCapacityStep", "Member capacity step: demand growth per tier (0 not entered)", 0, 100, 5, "%"),
  f("memberCapacityStepCost", "Cost of each member capacity tier, share of comparable spend", 0, 100, 1, "%"),
  f("demandGrowth", "Growth in operating demand", 0, 200, 5, "%"),
];
const budgetFields = [
  f("direct1", "Year 1 direct budget", 500, 5000, 25, "$K"),
  f("direct2", "Year 2 direct budget", 500, 8000, 25, "$K"),
  f("indirectShare", "Indirect expenses as a share of total", 0, 65, 1, "%"),
  f("centralGrowth", "Annual central budget growth after Year 2", 0, 60, 1, "%"),
];
const launchFields = [
  f("acquisitionPace", "Acquisition pace (+ earlier, − later)", -50, 50, 5, "%"),
  f("launches1", "New Firm-MSOs in Year 1", 0, LAUNCH_MAX[0]),
  f("launches2", "New Firm-MSOs in Year 2", 0, LAUNCH_MAX[1]),
  f("launches3", "New Firm-MSOs in Year 3", 0, LAUNCH_MAX[2]),
  f("launches4", "New Firm-MSOs in Year 4", 0, LAUNCH_MAX[3]),
  f("launches5", "New Firm-MSOs in Year 5", 0, LAUNCH_MAX[4]),
];
const billingFields = [
  f("baseBilling", "Base fee billing (0 in the month, 1 in advance, 2 in arrears)", 0, 2),
  f("optionBilling", "Option fee billing (0 in the month, 1 in advance, 2 in arrears)", 0, 2),
  f("advanceMonths", "Months billed per advance invoice", 1, 12, 1, "months"),
  f("collectionLag", "Collection lag", 0, 4, 1, "months"),
];
const fundingFields = [
  f("fundingMode", "Funding (0 fixed seed, 1 auto-sized raise)", 0, 1),
  f("seedAmount", "Seed amount", 0, 30000, 100, "$K"),
  f("seedMonth", "Month the seed arrives", 1, 24, 1, "months"),
  f("minimumLiquidity", "Minimum cash balance", 0, 5000, 50, "$K"),
  f("reserve", "Reserve on peak cash need (auto-sized raise)", 0, 40, 1, "%"),
  f("openingCash", "Available opening cash", 0, 10000, 100, "$K"),
  f("launchExpense", "Incremental launch expense per MSO", 0, 750, 25, "$K"),
  f("launchShareSmall", "Launch cost, small firms (share of spend today)", 0, 25, 0.5, "%"),
  f("launchShareMedium", "Launch cost, medium firms (share of spend today)", 0, 25, 0.5, "%"),
  f("launchShareLarge", "Launch cost, large firms (share of spend today)", 0, 25, 0.5, "%"),
  f("otherWorkingCapital", "Other working capital per MSO (excluding receivables)", 0, 500, 25, "$K"),
];
// Engine 05.19: capital expenditure, depreciation, income tax, payables, bad debt and the onboarding limit.
const financeFields = [
  f("capex1", "Capital expenditure, Year 1", 0, 5000, 25, "$K"),
  f("capex2", "Capital expenditure, Year 2", 0, 5000, 25, "$K"),
  f("capex3", "Capital expenditure, Year 3", 0, 5000, 25, "$K"),
  f("capex4", "Capital expenditure, Year 4", 0, 5000, 25, "$K"),
  f("capex5", "Capital expenditure, Year 5", 0, 5000, 25, "$K"),
  f("depreciationLife", "Depreciation life (0 not entered)", 0, 30, 1, "years"),
  f("taxRate", "Income tax rate, after losses carried forward", 0, 50, 0.5, "%"),
  f("payablesDays", "Days payable outstanding on operating costs", 0, 120, 5, "days"),
  f("badDebtRate", "Bad debt, share of billed revenue", 0, 20, 0.5, "%"),
  f("onboardingLimit", "Most members onboarded in a year (0 no limit)", 0, 100),
  // Engine 05.21: commercial capacity.
  f("sellers1", "Sales headcount, Year 1 (0 not entered)", 0, 50),
  f("sellers2", "Sales headcount, Year 2 (0 not entered)", 0, 50),
  f("sellers3", "Sales headcount, Year 3 (0 not entered)", 0, 50),
  f("sellers4", "Sales headcount, Year 4 (0 not entered)", 0, 50),
  f("sellers5", "Sales headcount, Year 5 (0 not entered)", 0, 50),
  f("opportunitiesPerSeller", "Qualified opportunities one seller works a year (0 not entered)", 0, 200),
  f("securedPipeline", "Secured pipeline: qualified opportunities in hand (0 none)", 0, 500),
];
const capacityFields = [
  f("baseCapacity", "Firm-MSOs the base central budget supports", 1, 30),
  f("capacityIncrement", "Firm-MSOs added per capacity step", 1, 30),
  f("capacityCost", "Annual cost per capacity step", 0, 5000, 50, "$K"),
  f("capacityStepDecline", "Scale economies: each capacity step costs less by", 0, 50, 1, "%"),
  f("centralRevenueShare", "Central cost as a share of revenue", 0, 30, 0.5, "%"),
  f("centralShareDecline", "Fall in the central share per doubling of revenue", 0, 49, 1, "%"),
];
const rampFields = [
  f("activationRamp", "Months for services to reach full scope", 1, 18, 1, "months"),
  f("launchDelay", "Delay to every launch", 0, 24, 1, "months"),
  f("exitAfterMonths", "Months before a Firm-MSO exits (0 no exits)", 0, 60, 1, "months"),
  // Engine 05.11: contract term, renewal and early termination
  f("contractTerm", "Contract term from go-live (0 no fixed term)", 0, 120, 1, "months"),
  f("renewalRate", "Renewal rate at term end", 0, 100, 5, "%"),
  f("terminationNotice", "Termination notice", 0, 24, 1, "months"),
  f("terminationFee", "Early termination fee, months of fee", 0, 24, 1, "months"),
  // Engine 05.12: staffing, for the operating leverage metrics
  f("deliveryFteCost", "Loaded cost per delivery FTE (0 not entered)", 0, 500, 5, "$K"),
  f("onboardingTeam", "Onboarding team per firm, FTEs", 0, 20, 0.5),
  f("centralFteCost", "Loaded cost per central FTE (0 not entered)", 0, 500, 5, "$K"),
  // Engine 05.15: the sales cycle and onboarding capacity, report only
  f("salesCycle", "Sales cycle, qualified opportunity to signing (0 not entered)", 0, 24, 1, "months"),
  f("onboardingCapacity1", "Onboarding FTEs available, Year 1 (0 no limit)", 0, 100),
  f("onboardingCapacity2", "Onboarding FTEs available, Year 2 (0 no limit)", 0, 100),
  f("onboardingCapacity3", "Onboarding FTEs available, Year 3 (0 no limit)", 0, 100),
  f("onboardingCapacity4", "Onboarding FTEs available, Year 4 (0 no limit)", 0, 100),
  f("onboardingCapacity5", "Onboarding FTEs available, Year 5 (0 no limit)", 0, 100),
  f("deliveryFloor", "Delivery cost incurred during the ramp, at minimum", 0, 100, 5, "%"),
  // Stepped central capacity is no longer offered (Ralph, 2026-12-14): the central team grows by its budget growth.
];
// Engine 05.04: the firm mix and the launch driver with its revenue target.
const mixFields = [
  f("mixSmall", "Small firms in the mix", 0, 100, 1, "%"),
  f("mixMedium", "Medium firms in the mix", 0, 100, 1, "%"),
  f("mixLarge", "Large firms in the mix", 0, 100, 1, "%"),
];
const driverFields = [
  f("launchDriver", "What sets the launches (0 launch plan, 1 funnel, 2 revenue target, 3 signings by firm size)", 0, 3),
  f("revenueTarget5", "Year 5 revenue target (0 not set)", 0, 500000, 500, "$K"),
];
// Engine 05.05: signings by firm size, with onboarding and ramp by size.
const tierFields = [
  f("signSmall1", "Small firms signed in Year 1", 0, 100),
  f("signSmall2", "Small firms signed in Year 2", 0, 100),
  f("signSmall3", "Small firms signed in Year 3", 0, 100),
  f("signSmall4", "Small firms signed in Year 4", 0, 100),
  f("signSmall5", "Small firms signed in Year 5", 0, 100),
  f("signMedium1", "Medium firms signed in Year 1", 0, 100),
  f("signMedium2", "Medium firms signed in Year 2", 0, 100),
  f("signMedium3", "Medium firms signed in Year 3", 0, 100),
  f("signMedium4", "Medium firms signed in Year 4", 0, 100),
  f("signMedium5", "Medium firms signed in Year 5", 0, 100),
  f("signLarge1", "Large firms signed in Year 1", 0, 100),
  f("signLarge2", "Large firms signed in Year 2", 0, 100),
  f("signLarge3", "Large firms signed in Year 3", 0, 100),
  f("signLarge4", "Large firms signed in Year 4", 0, 100),
  f("signLarge5", "Large firms signed in Year 5", 0, 100),
  f("onboardSmall", "Small firm onboarding (signing to go-live)", 0, 24, 1, "months"),
  f("onboardMedium", "Medium firm onboarding (signing to go-live)", 0, 24, 1, "months"),
  f("onboardLarge", "Large firm onboarding (signing to go-live)", 0, 24, 1, "months"),
  f("rampSmall", "Small firm ramp to full run-rate (0 the activation ramp)", 0, 24, 1, "months"),
  f("rampMedium", "Medium firm ramp to full run-rate (0 the activation ramp)", 0, 24, 1, "months"),
  f("rampLarge", "Large firm ramp to full run-rate (0 the activation ramp)", 0, 24, 1, "months"),
  f("signQ1", "Share of signings in quarter 1", 0, 100, 5, "%"),
  f("signQ2", "Share of signings in quarter 2", 0, 100, 5, "%"),
  f("signQ3", "Share of signings in quarter 3", 0, 100, 5, "%"),
  f("signQ4", "Share of signings in quarter 4", 0, 100, 5, "%"),
  // Release 05.09: signings from Year 1 and growth rates by size and year
  f("signingsMode", "Signings set from Year 1 and growth rates (1) or entered by year (0)", 0, 1),
  f("growthSmall2", "Small firm signings growth in Year 2", -50, 200, 5, "%"),
  f("growthSmall3", "Small firm signings growth in Year 3", -50, 200, 5, "%"),
  f("growthSmall4", "Small firm signings growth in Year 4", -50, 200, 5, "%"),
  f("growthSmall5", "Small firm signings growth in Year 5", -50, 200, 5, "%"),
  f("growthMedium2", "Medium firm signings growth in Year 2", -50, 200, 5, "%"),
  f("growthMedium3", "Medium firm signings growth in Year 3", -50, 200, 5, "%"),
  f("growthMedium4", "Medium firm signings growth in Year 4", -50, 200, 5, "%"),
  f("growthMedium5", "Medium firm signings growth in Year 5", -50, 200, 5, "%"),
  f("growthLarge2", "Large firm signings growth in Year 2", -50, 200, 5, "%"),
  f("growthLarge3", "Large firm signings growth in Year 3", -50, 200, 5, "%"),
  f("growthLarge4", "Large firm signings growth in Year 4", -50, 200, 5, "%"),
  f("growthLarge5", "Large firm signings growth in Year 5", -50, 200, 5, "%"),
];
const networkFields = [...launchFields, ...driverFields, ...tierFields, ...feeFields, ...costFields, ...budgetFields, ...billingFields, ...fundingFields, ...financeFields, ...rampFields, ...mixFields];

export type InvestorViewV5 = { id: InvestorViewId; title: string; description: string; fields: FieldV5[]; group: LabGroup };

const VIEWS: Record<InvestorViewId, Omit<InvestorViewV5, "id" | "group">> = {
  member: {
    title: "Member economics",
    description: "A member firm's comparable baseline against the contracted fee, with the capability it no longer has to build itself.",
    fields: memberFields,
  },
  acquisition: {
    title: "Member acquisition economics",
    description: "The expected funnel from qualified opportunity to signed member. The spend is an allocation of central cost, not an added charge.",
    fields: [
      ...feeFields.slice(0, 3),
      f("qualified", "Qualified opportunities", 0, 200),
      f("designRate", "Share that advance to design", 0, 100, 1, "%"),
      f("signRate", "Share of designs that sign", 0, 100, 1, "%"),
      f("acquisitionSpend", "Allocated acquisition spend", 0, 5000, 25, "$K"),
    ],
  },
  maturity: {
    title: "Firm-MSO economics",
    description: "One Firm-MSO at constant volume: the contracted fee, delivery cost planned by line, and the margin that follows from them.",
    fields: [
      ...feeFields,
      ...catalogFields,
      ...costFields,
      f("incrementalOverhead", "Illustrative annual allocated overhead", 0, 1000, 25, "$K"),
      f("initialCapital", "Illustrative initial capital", 0, 1500, 25, "$K"),
    ],
  },
  workflow: {
    title: "Productivity ledger",
    description: "Released hours for one repeatable process, allocated once, and cash savings only where spend is actually removed.",
    fields: [
      f("workflowVolume", "Annual transactions", 1000, 100000, 1000),
      f("beforeMinutes", "Current minutes per transaction", 1, 60, 1, "min"),
      f("afterMinutes", "Minutes per transaction with MLO, including review", 0, 60, 1, "min"),
      f("hourly", "Fully loaded hourly labor cost", 20, 200, 5, "$"),
      f("techPerUnit", "Incremental technology cost per transaction", 0, 10, 0.25, "$"),
      f("realization", "Share of released labor spend actually removed", 0, 100, 5, "%"),
    ],
  },
  portfolio: {
    title: "Member portfolio",
    description: "A diversified steady-state portfolio, each segment with its own fee and delivery cost. The mid-sized segment uses the shared member economics.",
    fields: [
      f("small", "Small member firms", 0, 500),
      f("smallFee", "Small firm annual contract", 100, 5000, 100, "$K"),
      f("smallCost", "Small firm annual delivery cost", 0, 5000, 50, "$K"),
      f("mid", "Mid-sized member firms", 0, 500),
      ...feeFields.slice(0, 3),
      f("large", "Larger member firms", 0, 500),
      f("largeFee", "Larger firm annual contract", 100, 20000, 100, "$K"),
      f("largeCost", "Larger firm annual delivery cost", 0, 20000, 50, "$K"),
      f("targetFirms", "Target firms (planning estimate)", 1, 50000, 1),
    ],
  },
  network: {
    title: "Five-year network",
    description: "A monthly cohort model of launches, activation, fees earned, billed and collected, delivery cost, central expense and cash.",
    fields: networkFields,
  },
  scale: {
    title: "Central operating leverage",
    description: "Central infrastructure cost per Firm-MSO at different network sizes, with delivery cost from the cost lines.",
    fields: [...feeFields.slice(0, 3), ...costFields.slice(0, 3), f("scaleMembers", "Operating Firm-MSOs", 0, 500), f("scaleBudget", "Annual central operating budget", 0, 20000, 125, "$K")],
  },
  budget: {
    title: "Central budget detail",
    description: "The detail behind central operating leverage: the two-year Spaarke operating plan, and its sensitivity to indirect costs.",
    fields: budgetFields,
  },
  capacity: {
    title: "Capacity-based scale",
    description: "Central staffing and infrastructure that grow in steps as the network grows.",
    fields: [
      ...feeFields.slice(0, 3),
      ...costFields.slice(0, 3),
      f("scaleMembers", "Operating Firm-MSOs", 0, 500),
      f("scaleBudget", "Base central budget", 0, 20000, 125, "$K"),
      ...capacityFields,
    ],
  },
  funding: {
    title: "Funding",
    description: "Cash under a fixed seed or the auto-sized raise, with the trough, any shortfall and the first sustained positive month.",
    fields: networkFields,
  },
  sensitivity: {
    title: "Risk and sensitivities",
    description: "The cash trough and the auto-sized raise when one assumption at a time moves against the plan, with the same seed in every case.",
    fields: networkFields,
  },
};

export const investorViewsV5: InvestorViewV5[] = INVESTOR_VIEW_IDS.map((id) => ({ id, ...VIEWS[id], group: groupOf(id) }));

function groupOf(id: InvestorViewId): LabGroup {
  if (id === "member" || id === "acquisition") return "member";
  if (id === "maturity" || id === "workflow" || id === "portfolio") return "mso";
  if (id === "funding" || id === "sensitivity") return "capital";
  return "scale";
}

export { LAB_GROUPS };

/** Every field once, in view order, for readable error messages. */
/**
 * Off the lab's views but still fields, for the staff Business Planning Lab
 * and older records. Stepped central capacity is off the lab's views (Ralph, 2026-12-14) but
 * stays a field, for the staff Business Planning Lab and older records.
 */
const offViewFields = [
  f("capacityMode", "Central capacity (0 budget, 1 steps after Year 2, 2 steps from Year 1 with scale economies, 3 share of revenue)", 0, 3),
  // Release 05.08: the set's pricing and cost model
  f("leverMode", "Three levers (1) or price position and planned cost (0)", 0, 1),
  // Release 05.07: the firm's cost structure, set-owned; attorneys above 0 derives revenue, partner profit and the comparable baseline
  f("attorneys", "Attorneys (0 uses the dollar inputs)", 0, 500),
  f("revenuePerAttorney", "Revenue per attorney", 0, 2000, 10, "$K"),
  f("directCostShare", "Direct costs (share of revenue)", 0, 100, 0.5, "%"),
  f("profitShare", "Partner profit (share of revenue)", 0, 100, 0.5, "%"),
  f("transferableShare", "Transferable share of overhead", 0, 100, 1, "%"),
];

export const allInvestorFieldsV5: FieldV5[] = [...investorViewsV5.flatMap((v) => v.fields), ...offViewFields].filter(
  (fl, i, list) => list.findIndex((x) => x.key === fl.key) === i,
);
