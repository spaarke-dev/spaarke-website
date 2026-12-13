import type { InvestorV5Key } from "./commercial/types";

/**
 * Parameter catalog (BP-03 task 004, decisions T5 and T6).
 *
 * Metadata for every investor-v5 input: its name, a plain definition, its
 * type and unit, the axis that owns its value, the reports whose results move
 * when it changes, and the wizard step that asks for it. The layout follows
 * projects/scenario-lab-reporting/notes/parameter-catalog.md.
 *
 * Metadata only: no defaults, no preset values and no bounds with figures.
 * Those live in the private assumption set (commercial-v2 NFR-52) and the
 * lab's slider ranges (components/scenario/investor/views-v5.ts).
 */

export type ParameterType = "money" | "rate" | "count" | "months" | "minutes" | "choice" | "multiple" | "years";

/**
 * Who owns an input's value. The three axes own disjoint inputs, so any firm
 * profile combines with any business scenario and any investment case; `base`
 * inputs come from the approved set only.
 */
export type Axis = "profile" | "scenario" | "investment" | "base";

/** The axes a set may carry option lists for. */
export type OptionAxis = Exclude<Axis, "base">;

export const REPORT_IDS = [
  "summary",
  "member-value",
  "mso-profitability",
  "enterprise-scale",
  "financial-performance",
  "capital-requirements",
  "investment-value",
] as const;
export type CatalogReportId = (typeof REPORT_IDS)[number];

export type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | "advanced";

export type CatalogEntry = {
  id: InvestorV5Key;
  name: string;
  definition: string;
  type: ParameterType;
  unit: string;
  axis: Axis;
  reports: CatalogReportId[];
  wizardStep: WizardStep;
  /** True when a missing value must stop approval. */
  blocking?: boolean;
};

// Report groups by family (the "Reports" column of the catalog note).
const MEMBER: CatalogReportId[] = ["member-value", "summary"];
const QUOTE: CatalogReportId[] = ["member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements", "summary"];
const ALTERNATIVES: CatalogReportId[] = ["member-value"];
const DELIVERY: CatalogReportId[] = ["mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements", "summary"];
const READINESS: CatalogReportId[] = ["mso-profitability", "financial-performance", "capital-requirements"];
const WORKFLOW: CatalogReportId[] = ["mso-profitability"];
const NETWORK: CatalogReportId[] = ["enterprise-scale", "financial-performance", "capital-requirements", "investment-value", "summary"];
const FUNNEL: CatalogReportId[] = ["enterprise-scale"];
const CENTRAL: CatalogReportId[] = ["enterprise-scale", "financial-performance", "capital-requirements", "summary"];
const BILLING: CatalogReportId[] = ["financial-performance", "capital-requirements"];
const FUNDING: CatalogReportId[] = ["financial-performance", "capital-requirements", "investment-value", "summary"];
const PORTFOLIO: CatalogReportId[] = ["mso-profitability"];
const SCALE: CatalogReportId[] = ["enterprise-scale"];
const MIX: CatalogReportId[] = ["member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements", "summary"];
const DRIVER: CatalogReportId[] = ["enterprise-scale", "financial-performance", "capital-requirements", "summary"];

const K_YEAR = "USD K a year";
const K_ONCE = "USD K";
const PCT = "%";

type Row = [id: InvestorV5Key, name: string, definition: string, type: ParameterType, unit: string, axis: Axis, reports: CatalogReportId[], step: WizardStep];

const ROWS: Row[] = [
  // Firm mix (profile, release 05.04): the per-size terms come from the set's `firmSizes` (FIRM_SIZES_INPUT)
  ["mixSmall", "Small firms in the mix", "The share of Firm-MSOs launched for small member firms, on the small firm terms.", "rate", PCT, "profile", MIX, 1],
  ["mixMedium", "Medium firms in the mix", "The share of Firm-MSOs launched for medium member firms, on the base terms.", "rate", PCT, "profile", MIX, 1],
  ["mixLarge", "Large firms in the mix", "The share of Firm-MSOs launched for large member firms, on the large firm terms.", "rate", PCT, "profile", MIX, 1],

  // Member and scope (profile)
  ["firmRevenue", "Firm annual revenue", "The member firm's total annual revenue.", "money", K_YEAR, "profile", MEMBER, 2],
  ["partnerProfit", "Current annual partner profit", "The profit the firm's equity partners share today, before the MLO.", "money", K_YEAR, "profile", MEMBER, 2],
  ["partners", "Equity partners", "The number of equity partners in the member firm.", "count", "partners", "profile", MEMBER, 2],
  ["comparableBaseline", "Comparable baseline spend", "What the firm spends today on the work the MLO takes over.", "money", K_YEAR, "profile", MEMBER, 2],
  ["baselineGrowth", "Annual growth of the comparable baseline", "How fast the comparable baseline spend would grow without the MLO.", "rate", PCT, "profile", MEMBER, 2],

  // Commercial quote: components (profile), price position (scenario)
  ["pricingBasis", "Pricing basis", "Whether the fee is priced relative to the comparable baseline or built from catalog components.", "choice", "code", "profile", QUOTE, 2],
  ["priceAdjustment", "Price against the comparable baseline", "The target price position: the fee above or below the comparable baseline.", "rate", PCT, "scenario", QUOTE, 2],
  ["baseFee", "Catalog base fee", "The annual base fee in a catalog-priced quote.", "money", K_YEAR, "profile", QUOTE, 2],
  ["optionFees", "Annual option fees", "The annual fees for optional services in the quote.", "money", K_YEAR, "profile", QUOTE, 2],
  ["includedUnits", "Included units per month", "The monthly volume the base fee covers.", "count", "units a month", "profile", QUOTE, 2],
  ["expectedUnits", "Expected units per month", "The monthly volume the member is expected to use.", "count", "units a month", "profile", QUOTE, 2],
  ["overageRate", "Overage rate", "The charge per unit used above the included units.", "money", "USD a unit", "profile", QUOTE, 2],
  ["dedicatedLoadedCost", "Dedicated resource loaded cost", "The loaded annual cost of a resource dedicated to the member.", "money", K_YEAR, "profile", QUOTE, 2],
  ["dedicatedMarkup", "Dedicated resource markup", "The markup charged on the dedicated resource's cost, shown as a sensitivity.", "rate", PCT, "profile", QUOTE, 2],
  ["dedicatedInCost", "Dedicated cost already in the cost lines", "Whether the dedicated resource is already counted in the delivery cost lines.", "choice", "code", "profile", QUOTE, 2],
  ["reimbursables", "Annual reimbursables", "Costs passed through to the member each year.", "money", K_YEAR, "profile", QUOTE, 2],
  ["credits", "Annual credits", "Credits granted to the member each year.", "money", K_YEAR, "profile", QUOTE, 2],
  ["feeEscalation", "Annual contractual escalation", "The yearly change applied to committed fees under the contract.", "rate", PCT, "profile", QUOTE, 2],
  ["targetVcpMode", "Catalog base fee from a target VCP", "Whether a catalog quote's base fee is set from the target VCP (1) or entered directly as a quote (0).", "choice", "code", "profile", QUOTE, 2],
  ["targetVcp", "Target VCP", "The target price position of a catalog quote against the comparable baseline; it sets the base fee when the target VCP is used (analysis, never revenue).", "rate", PCT, "scenario", QUOTE, 2],

  // Member alternatives (profile)
  ["avoidedInvestment", "Capability Dividend: avoided annual investment", "What the firm no longer has to invest each year to build the capability itself (analysis, never revenue).", "money", K_YEAR, "profile", ALTERNATIVES, "advanced"],
  ["buildUpfront", "Internal build: upfront cost", "The one-time cost for the firm to build the capability itself; zero means not entered.", "money", K_ONCE, "profile", ALTERNATIVES, "advanced"],
  ["buildIncremental", "Internal build: annual running cost", "The added annual cost of running a capability the firm built itself; zero means not entered.", "money", K_YEAR, "profile", ALTERNATIVES, "advanced"],
  ["transitionCost", "Transition cost to the MLO", "The member's one-time cost of moving the work to the MLO; zero means not entered.", "money", K_ONCE, "profile", ALTERNATIVES, "advanced"],
  ["newServiceRevenue", "New service revenue", "Annual revenue from services the firm can offer only with the capability; zero means not entered.", "money", K_YEAR, "profile", ALTERNATIVES, "advanced"],
  ["newServiceMargin", "New service margin", "The margin the firm earns on that new service revenue.", "rate", PCT, "profile", ALTERNATIVES, "advanced"],
  ["realizedMarginGain", "Realized margin gain", "Annual margin the firm actually realizes on existing work from the capability; zero means not entered.", "money", K_YEAR, "profile", ALTERNATIVES, "advanced"],
  ["variableShareBaseline", "Variable share of today's spend", "The share of the comparable baseline spend that grows with demand.", "rate", PCT, "profile", ALTERNATIVES, "advanced"],
  ["variableShareMlo", "Variable share of the MLO fee", "The share of the MLO fee that grows with demand.", "rate", PCT, "profile", ALTERNATIVES, "advanced"],

  // Delivery cost: levels (profile), decline and floor (scenario)
  ["costPersonnel", "Delivery personnel cost per year", "The annual cost of the people who deliver the service.", "money", K_YEAR, "profile", DELIVERY, 3],
  ["costTechnology", "Technology and AI cost per year", "The annual technology and AI cost of delivery.", "money", K_YEAR, "profile", DELIVERY, 3],
  ["costOther", "Other delivery cost per year", "Annual delivery cost outside personnel and technology.", "money", K_YEAR, "profile", DELIVERY, 3],
  ["costDecline", "Annual delivery cost change from productivity", "How much delivery cost changes each year as productivity improves.", "rate", PCT, "scenario", DELIVERY, 3],
  ["resourceFloor", "Minimum delivery cost per year", "The level below which delivery cost does not fall.", "money", K_YEAR, "profile", DELIVERY, 3],
  ["deliveryFloor", "Delivery cost during the ramp, at minimum", "The share of full delivery cost incurred while a Firm-MSO ramps up.", "rate", PCT, "scenario", DELIVERY, 3],
  ["assuranceCost", "Assurance cost per year", "The annual cost of quality assurance and review.", "money", K_YEAR, "profile", DELIVERY, 3],

  // Readiness and retirement (scenario, decision M15)
  ["readinessLag", "Months before productivity savings start", "The time before productivity savings begin to reduce delivery cost.", "months", "months", "scenario", READINESS, 3],
  ["retirementLag", "Months before legacy cost retires", "The time before the firm's legacy cost is removed.", "months", "months", "scenario", READINESS, 3],

  // Workflow and productivity (profile)
  ["workflowVolume", "Annual transactions", "The number of transactions a year in one repeatable process.", "count", "a year", "profile", WORKFLOW, "advanced"],
  ["beforeMinutes", "Current minutes per transaction", "The time each transaction takes today.", "minutes", "minutes", "profile", WORKFLOW, "advanced"],
  ["afterMinutes", "Minutes per transaction with MLO", "The time each transaction takes with the MLO, review included.", "minutes", "minutes", "profile", WORKFLOW, "advanced"],
  ["hourly", "Fully loaded hourly labor cost", "The fully loaded cost of an hour of the labor released.", "money", "USD an hour", "profile", WORKFLOW, "advanced"],
  ["techPerUnit", "Incremental technology cost per transaction", "The added technology cost of each transaction.", "money", "USD a unit", "profile", WORKFLOW, "advanced"],
  ["realization", "Share of released labor spend removed", "The share of released labor spend that is actually removed.", "rate", PCT, "profile", WORKFLOW, "advanced"],

  // Network (scenario)
  ["launches1", "New Firm-MSOs in Year 1", "The number of Firm-MSOs launched in Year 1.", "count", "Firm-MSOs", "scenario", NETWORK, 4],
  ["launches2", "New Firm-MSOs in Year 2", "The number of Firm-MSOs launched in Year 2.", "count", "Firm-MSOs", "scenario", NETWORK, 4],
  ["launches3", "New Firm-MSOs in Year 3", "The number of Firm-MSOs launched in Year 3.", "count", "Firm-MSOs", "scenario", NETWORK, 4],
  ["launches4", "New Firm-MSOs in Year 4", "The number of Firm-MSOs launched in Year 4.", "count", "Firm-MSOs", "scenario", NETWORK, 4],
  ["launches5", "New Firm-MSOs in Year 5", "The number of Firm-MSOs launched in Year 5.", "count", "Firm-MSOs", "scenario", NETWORK, 4],
  ["activationRamp", "Months for services to reach full scope", "How long a new Firm-MSO takes to reach its full scope of services.", "months", "months", "scenario", NETWORK, 4],
  ["launchDelay", "Delay to every launch", "A delay applied to every launch in the schedule.", "months", "months", "scenario", NETWORK, 4],
  ["exitAfterMonths", "Months before a Firm-MSO exits (attrition)", "How long each Firm-MSO stays live before it exits the network; zero means no exits.", "months", "months", "scenario", NETWORK, 4],

  // Launch driver and the top-down revenue target (scenario, release 05.04)
  ["launchDriver", "What sets the launches", "Whether the launches come from the launch plan (0), the acquisition funnel's expected signings (1) or the plan scaled to reach the Year 5 revenue target (2).", "choice", "code", "scenario", DRIVER, 4],
  ["revenueTarget5", "Year 5 revenue target", "The Year 5 recognized revenue the network aims for; it sets the launches when the revenue target drives them and is a top-down check otherwise. Zero means not set.", "money", K_YEAR, "scenario", DRIVER, 4],

  // Funnel (scenario)
  ["qualified", "Qualified opportunities", "The number of qualified member opportunities.", "count", "opportunities", "scenario", FUNNEL, 4],
  ["designRate", "Share that advance to design", "The share of qualified opportunities that advance to design.", "rate", PCT, "scenario", FUNNEL, 4],
  ["signRate", "Share of designs that sign", "The share of designs that sign as members.", "rate", PCT, "scenario", FUNNEL, 4],
  ["acquisitionSpend", "Allocated acquisition spend", "Central cost allocated to acquiring members, not an added charge.", "money", K_YEAR, "scenario", FUNNEL, 4],

  // Central cost (base)
  ["capacityMode", "Stepped central capacity after Year 2", "Whether central capacity grows in steps after Year 2.", "choice", "code", "base", CENTRAL, 4],
  ["direct1", "Year 1 direct budget", "The central direct budget for Year 1.", "money", K_YEAR, "base", CENTRAL, 4],
  ["direct2", "Year 2 direct budget", "The central direct budget for Year 2.", "money", K_YEAR, "base", CENTRAL, 4],
  ["indirectShare", "Indirect expenses as a share of total", "The share of the central budget that is indirect expense.", "rate", PCT, "base", CENTRAL, 4],
  ["centralGrowth", "Annual central budget growth after Year 2", "How fast the central budget grows each year after Year 2.", "rate", PCT, "base", CENTRAL, 4],
  ["baseCapacity", "Firm-MSOs the base central budget supports", "The number of Firm-MSOs the base central budget can support.", "count", "Firm-MSOs", "base", CENTRAL, 4],
  ["capacityIncrement", "Firm-MSOs added per capacity step", "The number of Firm-MSOs each capacity step adds.", "count", "Firm-MSOs", "base", CENTRAL, 4],
  ["capacityCost", "Annual cost per capacity step", "The annual central cost of each capacity step.", "money", K_YEAR, "base", CENTRAL, 4],

  // Billing (base) and collection (scenario)
  ["baseBilling", "Base fee billing", "When the base fee is billed: in the month, in advance or in arrears.", "choice", "code", "base", BILLING, 5],
  ["optionBilling", "Option fee billing", "When option fees are billed: in the month, in advance or in arrears.", "choice", "code", "base", BILLING, 5],
  ["advanceMonths", "Months billed per advance invoice", "The number of months each advance invoice covers.", "months", "months", "base", BILLING, 5],
  ["collectionLag", "Collection lag", "The time between billing and collecting cash.", "months", "months", "scenario", BILLING, 5],

  // Funding and cash (base; the scenario owns reserve and launch expense)
  ["fundingMode", "Funding", "Whether the plan uses a fixed seed or a raise sized to the cash need.", "choice", "code", "base", FUNDING, 5],
  ["seedAmount", "Seed amount", "The amount of the fixed seed.", "money", K_ONCE, "base", FUNDING, 5],
  ["seedMonth", "Month the seed arrives", "The month in which the seed is received.", "months", "month", "base", FUNDING, 5],
  ["openingCash", "Available opening cash", "The cash available at the start of the plan.", "money", K_ONCE, "base", FUNDING, 5],
  ["minimumLiquidity", "Minimum cash balance", "The cash balance the plan keeps at all times.", "money", K_ONCE, "base", FUNDING, 5],
  ["reserve", "Reserve on peak cash need", "The reserve added to the peak cash need when the raise is sized.", "rate", PCT, "scenario", FUNDING, 5],
  ["launchExpense", "Incremental launch expense per MSO", "The one-time expense of launching each Firm-MSO.", "money", K_ONCE, "scenario", FUNDING, 5],
  ["otherWorkingCapital", "Other working capital per MSO", "Working capital each Firm-MSO needs, excluding receivables.", "money", K_ONCE, "base", FUNDING, 5],

  // Steady-state illustrations outside the axes (base)
  ["small", "Small member firms", "The number of small member firms in the steady-state portfolio.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["mid", "Mid-sized member firms", "The number of mid-sized member firms in the steady-state portfolio.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["large", "Larger member firms", "The number of larger member firms in the steady-state portfolio.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["smallFee", "Small firm annual contract", "The annual contract of a small member firm in the portfolio.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["largeFee", "Larger firm annual contract", "The annual contract of a larger member firm in the portfolio.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["smallCost", "Small firm annual delivery cost", "The annual delivery cost of a small member firm in the portfolio.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["largeCost", "Larger firm annual delivery cost", "The annual delivery cost of a larger member firm in the portfolio.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["targetFirms", "Target firms", "A planning estimate of the firms the network could serve.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["incrementalOverhead", "Illustrative annual allocated overhead", "Central overhead allocated to one Firm-MSO, for illustration.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["initialCapital", "Illustrative initial capital", "The capital one Firm-MSO needs at launch, for illustration.", "money", K_ONCE, "base", PORTFOLIO, "advanced"],
  ["scaleMembers", "Operating Firm-MSOs", "The network size at which central operating leverage is shown.", "count", "Firm-MSOs", "base", SCALE, "advanced"],
  ["scaleBudget", "Annual central operating budget", "The central operating budget at that network size.", "money", K_YEAR, "base", SCALE, "advanced"],
];

export const CATALOG: readonly CatalogEntry[] = ROWS.map(([id, name, definition, type, unit, axis, reports, wizardStep]) => ({
  id,
  name,
  definition,
  type,
  unit,
  axis,
  reports,
  wizardStep,
}));

const BY_ID = new Map<string, CatalogEntry>(CATALOG.map((e) => [e.id, e]));

/** The catalog entry for an input, or undefined for an unknown key. */
export const catalogEntry = (id: string): CatalogEntry | undefined => BY_ID.get(id);

/** The axis that owns an input, or undefined for an unknown key. */
export const axisOf = (id: string): Axis | undefined => BY_ID.get(id)?.axis;

/**
 * The one structured input (release 05.04), outside the numeric catalog so no
 * numeric control or change list ever reads it: the Small and Large firm
 * terms of the firm mix, each a patch of profile-owned inputs over the base
 * (Medium) inputs. It comes from the set's `firmSizes` field (base: the
 * approved set owns it), never from an axis option or the investor.
 */
export const FIRM_SIZES_INPUT = {
  id: "firmSizes",
  name: "Small and large firm terms",
  definition: "The fee, cost and member terms of small and large member firms, each as changes to the base (medium) terms. Only firm profile inputs may change.",
  type: "terms",
  unit: "patches of profile inputs",
  axis: "base",
  reports: ["member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements", "summary"],
  wizardStep: "advanced",
} as const;

/** The inputs an axis owns, in catalog order. */
export const keysOfAxis = (axis: Axis): InvestorV5Key[] => CATALOG.filter((e) => e.axis === axis).map((e) => e.id);
