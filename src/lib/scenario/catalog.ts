import type { InvestorV5Key } from "./commercial/types";

/**
 * Parameter catalog (BP-03 task 004, decisions T5 and T6).
 *
 * Metadata for every investor-v5 input: its name, a plain definition, its
 * type and unit, the axis that owns its value, the reports whose results move
 * when it changes, the wizard step that asks for it, and (task 110) its
 * Scenario Builder placement: stage, tier, scope, control, group, choice
 * labels and visibility. The layout follows
 * projects/scenario-lab-reporting/notes/parameter-catalog.md; the Builder
 * stages and their helpers are in builder.ts.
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

// ----- Scenario Builder metadata (BP-03 task 110) -----

/** The Builder stage that asks for an input. Stage 7 (the review) has no inputs; stage 6 has none until investment terms join the catalog. */
export type BuilderStageNumber = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * How prominent an input is in the Builder: a strategic decision, a material
 * assumption (both under Configure) or a detailed assumption (under Explore
 * further, grouped by economic purpose). Calculated outputs are never inputs.
 */
export type BuilderTier = "decision" | "material" | "detailed";

/**
 * What an input describes: one representative firm's terms (`profile`; a
 * firm mix applies them per size), the member portfolio as a whole
 * (`portfolio`, e.g. the mix and the launches), or Spaarke's central
 * operations and capital (`enterprise`).
 */
export type BuilderScope = "profile" | "portfolio" | "enterprise";

/** The control the Builder renders for an input. */
export type BuilderControl = "percent" | "currency" | "choice" | "schedule" | "count" | "months" | "number";

/** One value of a code input, in business language. */
export type BuilderChoice = { value: number; label: string; description: string };

/**
 * Shown only while another input holds one of the listed values. Conditions
 * chain: an input is hidden whenever the input its condition names is hidden.
 */
export type BuilderVisibility = { key: InvestorV5Key; in: number[] };

export type BuilderMeta = {
  stage: BuilderStageNumber;
  tier: BuilderTier;
  scope: BuilderScope;
  control: BuilderControl;
  /** The economic purpose an input is grouped under (always set for the detailed tier). */
  group?: string;
  /** Every value of a code input, labeled; replaces the numeric code in the Builder. */
  choices?: BuilderChoice[];
  visibleWhen?: BuilderVisibility;
  /** A short plain-language prompt, for decision and material inputs. */
  question?: string;
  /** Never shown in the Builder: an assumption the set owns and the engine calculates from (release 05.07). */
  hidden?: boolean;
};

export type CatalogEntry = {
  id: InvestorV5Key;
  name: string;
  definition: string;
  type: ParameterType;
  unit: string;
  axis: Axis;
  reports: CatalogReportId[];
  /**
   * @deprecated The six-step Wizard's step. The Wizard still reads it until
   * the Builder replaces it (task 113); new code reads `builder.stage`.
   */
  wizardStep: WizardStep;
  /** Where the Scenario Builder asks for the input. */
  builder: BuilderMeta;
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
const STAFFING: CatalogReportId[] = ["mso-profitability", "enterprise-scale"];
const DURABILITY: CatalogReportId[] = ["financial-performance", "capital-requirements", "summary"];
const CAPEX: CatalogReportId[] = ["financial-performance", "capital-requirements", "investment-value", "summary"];
const BILLING_RISK: CatalogReportId[] = ["financial-performance", "capital-requirements", "summary"];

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
  // Release 05.07: the dollar profile derived from people and cost shares while attorneys is above 0
  ["attorneys", "Attorneys", "The firm's attorneys (full-time equivalents). Above 0, the firm's revenue, partner profit and comparable baseline are calculated from the shares below.", "count", "attorneys", "profile", MEMBER, "advanced"],
  ["revenuePerAttorney", "Revenue per attorney", "The firm's annual revenue per attorney.", "money", K_YEAR, "profile", MEMBER, "advanced"],
  ["directCostShare", "Direct costs", "Attorney and timekeeper compensation as a share of the firm's revenue.", "rate", PCT, "profile", MEMBER, "advanced"],
  ["profitShare", "Partner profit", "Equity partner profit as a share of the firm's revenue. Overhead is what remains after direct costs and partner profit.", "rate", PCT, "profile", MEMBER, "advanced"],
  ["transferableShare", "Transferable share of overhead", "The share of the firm's overhead that is the work its Firm-MSO takes over: the comparable baseline.", "rate", PCT, "profile", MEMBER, "advanced"],
  ["baselineGrowth", "Annual growth of the comparable baseline", "How fast the comparable baseline spend would grow without the MLO.", "rate", PCT, "profile", MEMBER, 2],

  // Commercial quote: components (profile), price position (scenario)
  // Release 05.08: the three levers
  ["leverMode", "Pricing and cost model", "Whether the fee and delivery cost follow the three levers (operating savings, the Value Capture Premium and process efficiency) or the price position and planned cost lines.", "choice", "code", "profile", QUOTE, "advanced"],
  ["operatingSavings", "Operating savings", "How much less the member pays for its existing operations than it spends on them today.", "rate", PCT, "profile", QUOTE, "advanced"],
  ["capabilityPremium", "Value Capture Premium", "The fee for new capabilities, as a share of the member's spend today.", "rate", PCT, "profile", QUOTE, "advanced"],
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
  // Release 05.11: contract term, renewal and early termination (financial spec Phase C)
  ["contractTerm", "Contract term", "The initial contract term in months, counted from go-live; each renewal runs another term. Zero means no fixed term: the firm stays until it exits.", "months", "months", "profile", DURABILITY, 2],
  ["renewalRate", "Renewal rate at term end", "The share of firms that renew at the end of each term; the rest exit then. Not used without a fixed term.", "rate", PCT, "profile", DURABILITY, 2],
  ["terminationNotice", "Termination notice", "The months of notice a firm must give to end its contract early. Used for the termination exposure, not revenue.", "months", "months", "profile", DURABILITY, 2],
  // Release 05.12: staffing, for the operating leverage metrics only (financial spec Phase D)
  ["deliveryFteCost", "Loaded cost per delivery FTE", "The loaded annual cost of one delivery FTE. Delivery FTEs are the delivery personnel cost over it; with the levers on, the personnel cost is the existing operations' cost times the firm's personnel share today. Zero means not entered.", "money", K_YEAR, "profile", STAFFING, 3],
  ["onboardingTeam", "Onboarding team per firm", "The FTEs working on each firm while it onboards, from signing to go-live. Zero means not entered.", "count", "FTEs", "profile", STAFFING, 4],
  ["centralFteCost", "Loaded cost per central FTE", "The loaded annual cost of one central FTE. Central FTEs are central cost over it. Zero means not entered.", "money", K_YEAR, "base", STAFFING, 4],
  ["terminationFee", "Early termination fee", "The fee due on early termination, in months of the contracted fee. Used for the termination exposure, not revenue.", "months", "months of fee", "profile", DURABILITY, 2],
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
  ["variableShareMlo", "Variable share of the MLO fee", "The share of the delivery cost for a member that grows with its demand (release 05.24: the fee's growth is the growth pass-through).", "rate", PCT, "profile", ALTERNATIVES, "advanced"],
  // Release 05.21: the member's capacity schedule (owner, 2026-12-16)
  ["memberCapacityStep", "Member capacity step", "The demand growth at which the member's own operation adds a capacity tier (a hire, a team, a system), with a tier at each multiple of it. Zero means not entered.", "rate", PCT, "profile", ALTERNATIVES, "advanced"],
  ["memberCapacityStepCost", "Cost of each member capacity tier", "What each capacity tier adds to the member's comparable spend, as a share of that spend.", "rate", PCT, "profile", ALTERNATIVES, "advanced"],
  // Release 05.23: member revenue growth (owner, 2026-12-18)
  ["memberGrowth", "Member's annual growth", "How much the member's operating demand grows each year within the contracted services: more matters, more volume, more attorneys. Both fees step up by it times the growth pass-through on each contract anniversary (the annual scope true-up), on top of contractual escalation; the existing operations' delivery cost grows by it times the variable share of the MLO fee. Zero means no growth.", "rate", PCT, "scenario", ALTERNATIVES, "advanced"],
  ["capabilityGrowth", "Annual growth in capabilities", "How fast the capability fee grows each year as the member adopts more capabilities and new services, on top of the member's growth. Its delivery cost stays at its share of the fee. Zero means no growth.", "rate", PCT, "scenario", QUOTE, "advanced"],
  ["growthPassThrough", "Growth pass-through", "The share of the member's growth that the fees pass on at each contract anniversary, on top of contractual escalation: a negotiated contract term. 100% passes on all of it; 50% raises the fee by half the member's growth. It also sets how fast the fee grows with demand in the member's growth view.", "rate", PCT, "profile", QUOTE, "advanced"],
  ["capabilityCap", "Ceiling on the capability fee", "The most the capability fee can reach, as a share of the member's spend today grown by the fee's share of the member's growth, so long contracts do not compound past what a member would buy. Zero means no ceiling.", "rate", PCT, "profile", QUOTE, "advanced"],
  // Release 05.17: member side only; it never moves Spaarke's revenue, cost or capital.
  ["demandGrowth", "Growth in operating demand", "How much the member's operating demand grows over the analysis period, in total. Today's spend grows by its variable share and the MLO fee by its own, so the gap between them shows what growth is worth to the member. Illustrative and linear; it does not change Spaarke's revenue, cost or capital.", "rate", PCT, "profile", ALTERNATIVES, "advanced"],

  // Delivery cost: levels (profile), decline and floor (scenario)
  // Release 05.08: delivery efficiency
  ["capabilityCostShare", "Cost of new capabilities", "The cost of delivering new capabilities, as a share of their fee; not used when the annual cost of new capabilities is set.", "rate", PCT, "profile", DELIVERY, "advanced"],
  ["capabilityCost", "Annual cost of new capabilities", "The annual cost of delivering the new capabilities to one Firm-MSO at full scope, set on its own so a change to the fee does not change the cost. Zero uses the share of the fee instead.", "money", K_YEAR, "profile", DELIVERY, "advanced"],
  // Release 05.23: pooled delivery (owner, 2026-12-18)
  ["pooledShare", "Pooled share of existing operations", "The share of each member's existing-operations delivery cost that is shared or standard work, moved to a central delivery center. Zero means no pooling.", "rate", PCT, "scenario", DELIVERY, "advanced"],
  ["pooledEfficiency", "Saving from pooling", "How much cheaper the pooled work is when the delivery center serves it, as a share of its cost in the Firm-MSO.", "rate", PCT, "scenario", DELIVERY, "advanced"],
  ["poolStart", "Months after go-live before work pools", "When the pooled work moves to the delivery center, in months after the member goes live. Zero means at the end of the transformation period.", "months", "months", "scenario", DELIVERY, "advanced"],
  ["transformationReduction", "Process efficiency gain", "How far the cost of existing operations falls from the firm's own cost by the end of the transformation.", "rate", PCT, "profile", DELIVERY, "advanced"],
  ["transformationMonths", "Transformation period", "The months from launch to reach the process efficiency gain, falling evenly each month.", "months", "months", "scenario", DELIVERY, "advanced"],
  ["transformationLead", "Transformation months before go-live", "How many months of the transformation are done during onboarding, before the firm goes live, so its existing operations start at go-live already that far along. At most the months from signing to go-live; zero starts the transformation at go-live.", "months", "months", "profile", DELIVERY, "advanced"],
  ["ongoingEfficiency", "Ongoing efficiency after the transformation", "How much the cost of existing operations keeps falling each year after the transformation, from continuing productivity.", "rate", PCT, "profile", DELIVERY, "advanced"],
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
  ["launchDriver", "What sets the launches", "Whether the launches come from the launch plan (0), the acquisition funnel's expected signings (1), the plan scaled to reach the Year 5 revenue target (2) or the signings by firm size (3).", "choice", "code", "scenario", DRIVER, 4],
  ["revenueTarget5", "Year 5 revenue target", "The Year 5 revenue the network aims for; it sets the launches when the revenue target drives them and is a top-down check otherwise. Zero means not set.", "money", K_YEAR, "scenario", DRIVER, 4],

  // Signings by firm size, with onboarding and ramp by size (scenario, release 05.05)
  ["signSmall1", "Small firms signed in Year 1", "The number of small member firms that sign in Year 1; each goes live after the small onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signSmall2", "Small firms signed in Year 2", "The number of small member firms that sign in Year 2; each goes live after the small onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signSmall3", "Small firms signed in Year 3", "The number of small member firms that sign in Year 3; each goes live after the small onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signSmall4", "Small firms signed in Year 4", "The number of small member firms that sign in Year 4; each goes live after the small onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  // Release 05.18: a timing profile on the signings (or launches), keeping the five-year total.
  ["acquisitionPace", "Acquisition pace", "Moves member signings earlier (positive) or later (negative) while keeping the five-year total: at +20%, a fifth of each year's signings move one year earlier. Signings moved later than Year 5 drop out of the plan and are reported. A timing profile, not a growth rate.", "rate", PCT, "scenario", NETWORK, 4],
  ["signSmall5", "Small firms signed in Year 5", "The number of small member firms that sign in Year 5; each goes live after the small onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signMedium1", "Medium firms signed in Year 1", "The number of medium member firms that sign in Year 1; each goes live after the medium onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signMedium2", "Medium firms signed in Year 2", "The number of medium member firms that sign in Year 2; each goes live after the medium onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signMedium3", "Medium firms signed in Year 3", "The number of medium member firms that sign in Year 3; each goes live after the medium onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signMedium4", "Medium firms signed in Year 4", "The number of medium member firms that sign in Year 4; each goes live after the medium onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signMedium5", "Medium firms signed in Year 5", "The number of medium member firms that sign in Year 5; each goes live after the medium onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signLarge1", "Large firms signed in Year 1", "The number of large member firms that sign in Year 1; each goes live after the large onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signLarge2", "Large firms signed in Year 2", "The number of large member firms that sign in Year 2; each goes live after the large onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signLarge3", "Large firms signed in Year 3", "The number of large member firms that sign in Year 3; each goes live after the large onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signLarge4", "Large firms signed in Year 4", "The number of large member firms that sign in Year 4; each goes live after the large onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signLarge5", "Large firms signed in Year 5", "The number of large member firms that sign in Year 5; each goes live after the large onboarding time.", "count", "firms", "scenario", NETWORK, 4],
  ["signingsMode", "How the signings by year are set", "Whether each size's signings in Years 2 to 5 are entered as counts (0) or set from its Year 1 signings and a growth rate for each year (1).", "choice", "code", "scenario", NETWORK, 4],
  ["growthSmall2", "Small firm signings growth in Year 2", "How much small firm signings grow in Year 2 over Year 1, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthSmall3", "Small firm signings growth in Year 3", "How much small firm signings grow in Year 3 over Year 2, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthSmall4", "Small firm signings growth in Year 4", "How much small firm signings grow in Year 4 over Year 3, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthSmall5", "Small firm signings growth in Year 5", "How much small firm signings grow in Year 5 over Year 4, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthMedium2", "Medium firm signings growth in Year 2", "How much medium firm signings grow in Year 2 over Year 1, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthMedium3", "Medium firm signings growth in Year 3", "How much medium firm signings grow in Year 3 over Year 2, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthMedium4", "Medium firm signings growth in Year 4", "How much medium firm signings grow in Year 4 over Year 3, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthMedium5", "Medium firm signings growth in Year 5", "How much medium firm signings grow in Year 5 over Year 4, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthLarge2", "Large firm signings growth in Year 2", "How much large firm signings grow in Year 2 over Year 1, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthLarge3", "Large firm signings growth in Year 3", "How much large firm signings grow in Year 3 over Year 2, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthLarge4", "Large firm signings growth in Year 4", "How much large firm signings grow in Year 4 over Year 3, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["growthLarge5", "Large firm signings growth in Year 5", "How much large firm signings grow in Year 5 over Year 4, in percent; read when signings are set from Year 1 and growth rates.", "rate", PCT, "scenario", NETWORK, 4],
  ["onboardSmall", "Small firm onboarding", "Months from a small firm signing to its Firm-MSO going live; revenue starts at go-live.", "months", "months", "scenario", NETWORK, 4],
  ["onboardMedium", "Medium firm onboarding", "Months from a medium firm signing to its Firm-MSO going live; revenue starts at go-live.", "months", "months", "scenario", NETWORK, 4],
  ["onboardLarge", "Large firm onboarding", "Months from a large firm signing to its Firm-MSO going live; revenue starts at go-live.", "months", "months", "scenario", NETWORK, 4],
  ["rampSmall", "Small firm ramp to full run-rate", "Months from go-live until a small firm's Firm-MSO reaches full run-rate, rising evenly; zero uses the activation ramp.", "months", "months", "scenario", NETWORK, 4],
  ["rampMedium", "Medium firm ramp to full run-rate", "Months from go-live until a medium firm's Firm-MSO reaches full run-rate, rising evenly; zero uses the activation ramp.", "months", "months", "scenario", NETWORK, 4],
  ["rampLarge", "Large firm ramp to full run-rate", "Months from go-live until a large firm's Firm-MSO reaches full run-rate, rising evenly; zero uses the activation ramp.", "months", "months", "scenario", NETWORK, 4],
  ["signQ1", "Signings in quarter 1", "The share of each year's signings that fall in quarter 1; the four quarters add up to 100%.", "rate", PCT, "scenario", NETWORK, 4],
  ["signQ2", "Signings in quarter 2", "The share of each year's signings that fall in quarter 2; the four quarters add up to 100%.", "rate", PCT, "scenario", NETWORK, 4],
  ["signQ3", "Signings in quarter 3", "The share of each year's signings that fall in quarter 3; the four quarters add up to 100%.", "rate", PCT, "scenario", NETWORK, 4],
  ["signQ4", "Signings in quarter 4", "The share of each year's signings that fall in quarter 4; the four quarters add up to 100%.", "rate", PCT, "scenario", NETWORK, 4],

  // Funnel (scenario)
  // Release 05.15: the sales cycle and onboarding capacity, report only (financial spec Phase E)
  ["salesCycle", "Sales cycle", "The months from a qualified opportunity to signing, by firm size. Used for the pipeline in progress, not revenue. Zero means not entered.", "months", "months", "profile", FUNNEL, 4],
  ["onboardingCapacity1", "Onboarding FTEs available, Year 1", "The onboarding FTEs available in Year 1, against the onboarding team the firms onboarding need. Zero means no limit.", "count", "FTEs", "base", FUNNEL, 4],
  ["onboardingCapacity2", "Onboarding FTEs available, Year 2", "The onboarding FTEs available in Year 2. Zero means no limit.", "count", "FTEs", "base", FUNNEL, 4],
  ["onboardingCapacity3", "Onboarding FTEs available, Year 3", "The onboarding FTEs available in Year 3. Zero means no limit.", "count", "FTEs", "base", FUNNEL, 4],
  ["onboardingCapacity4", "Onboarding FTEs available, Year 4", "The onboarding FTEs available in Year 4. Zero means no limit.", "count", "FTEs", "base", FUNNEL, 4],
  ["onboardingCapacity5", "Onboarding FTEs available, Year 5", "The onboarding FTEs available in Year 5. Zero means no limit.", "count", "FTEs", "base", FUNNEL, 4],
  // Release 05.19: a limit on the members that start operating each year
  ["onboardingLimit", "Most members onboarded in a year", "The most new members that can start operating (go live) in a year. Members over the limit start at the beginning of the next year, ahead of that year's own. Zero means no limit.", "count", "members a year", "scenario", NETWORK, 4],
  // Release 05.21: commercial capacity (owner, 2026-12-16)
  ["sellers1", "Sales headcount, Year 1", "The people working member opportunities in Year 1. With the opportunities each can work, it sets the sales capacity tested against the opportunities the plan requires. Zero means not entered.", "count", "people", "scenario", FUNNEL, 4],
  ["sellers2", "Sales headcount, Year 2", "The people working member opportunities in Year 2. With the opportunities each can work, it sets the sales capacity tested against the opportunities the plan requires. Zero means not entered.", "count", "people", "scenario", FUNNEL, 4],
  ["sellers3", "Sales headcount, Year 3", "The people working member opportunities in Year 3. With the opportunities each can work, it sets the sales capacity tested against the opportunities the plan requires. Zero means not entered.", "count", "people", "scenario", FUNNEL, 4],
  ["sellers4", "Sales headcount, Year 4", "The people working member opportunities in Year 4. With the opportunities each can work, it sets the sales capacity tested against the opportunities the plan requires. Zero means not entered.", "count", "people", "scenario", FUNNEL, 4],
  ["sellers5", "Sales headcount, Year 5", "The people working member opportunities in Year 5. With the opportunities each can work, it sets the sales capacity tested against the opportunities the plan requires. Zero means not entered.", "count", "people", "scenario", FUNNEL, 4],
  ["opportunitiesPerSeller", "Opportunities per seller", "The qualified opportunities one seller can work through to a decision in a year. Zero means not entered.", "count", "opportunities a year", "scenario", FUNNEL, 4],
  ["securedPipeline", "Secured pipeline", "Qualified opportunities actually in hand at the start of the plan: evidence, not an assumption. Used against the opportunities the plan requires, in year order. Zero means none entered.", "count", "opportunities", "scenario", FUNNEL, 4],
  ["qualified", "Qualified opportunities", "The number of qualified member opportunities.", "count", "opportunities", "scenario", FUNNEL, 4],
  ["designRate", "Share that advance to design", "The share of qualified opportunities that advance to design.", "rate", PCT, "scenario", FUNNEL, 4],
  ["signRate", "Share of designs that sign", "The share of designs that sign as members.", "rate", PCT, "scenario", FUNNEL, 4],
  ["acquisitionSpend", "Allocated acquisition spend", "Central cost allocated to acquiring members, not an added charge.", "money", K_YEAR, "scenario", FUNNEL, 4],

  // Central cost (base)
  // No longer offered in the lab (Ralph, 2026-12-14); kept at 0 for older records.
  ["capacityMode", "Stepped central capacity", "Whether central cost is the budget only (0), the Year 2 budget plus capacity steps after Year 2 (1), or each year's core budget plus capacity steps from Year 1 that each cost less than the one before (2), or the Year 1 budget until it is the central share of revenue, then that share of revenue (3).", "choice", "code", "base", CENTRAL, "advanced"],
  ["centralRevenueShare", "Central cost as a share of revenue", "With central cost scaling with revenue, the share of annualized Firm-MSO revenue that central SG&A follows once the Year 1 budget is outgrown.", "rate", PCT, "base", CENTRAL, "advanced"],
  ["centralShareDecline", "Fall in the central share per doubling of revenue", "With central cost scaling with revenue, how much the share falls, in percent of itself, each time revenue doubles beyond the point where it took over from the Year 1 budget.", "rate", PCT, "base", CENTRAL, "advanced"],
  ["direct1", "Year 1 direct budget", "The central direct budget for Year 1.", "money", K_YEAR, "base", CENTRAL, 4],
  ["direct2", "Year 2 direct budget", "The central direct budget for Year 2.", "money", K_YEAR, "base", CENTRAL, 4],
  ["indirectShare", "Indirect expenses as a share of total", "The share of the central budget that is indirect expense.", "rate", PCT, "base", CENTRAL, 4],
  ["centralGrowth", "Annual central budget growth after Year 2", "How fast the central budget grows each year after Year 2.", "rate", PCT, "base", CENTRAL, 4],
  ["baseCapacity", "Firm-MSOs the base central budget supports", "The number of Firm-MSOs the base central budget can support.", "count", "Firm-MSOs", "base", CENTRAL, 4],
  ["capacityIncrement", "Firm-MSOs added per capacity step", "The number of Firm-MSOs each capacity step adds.", "count", "Firm-MSOs", "base", CENTRAL, 4],
  ["capacityCost", "Annual cost per capacity step", "The annual central cost of each capacity step; with steps from Year 1 and scale economies, the cost of the first step.", "money", K_YEAR, "base", CENTRAL, 4],
  ["capacityStepDecline", "Scale economies per capacity step", "How much less each capacity step costs than the one before, in percent, with capacity steps.", "rate", PCT, "base", CENTRAL, 4],

  // Billing (base) and collection (scenario)
  ["baseBilling", "Base fee billing", "When the base fee is billed: in the month, in advance or in arrears.", "choice", "code", "base", BILLING, 5],
  ["optionBilling", "Option fee billing", "When option fees are billed: in the month, in advance or in arrears.", "choice", "code", "base", BILLING, 5],
  ["advanceMonths", "Months billed per advance invoice", "The number of months each advance invoice covers.", "months", "months", "base", BILLING, 5],
  ["collectionLag", "Collection lag", "The time between billing and collecting cash.", "months", "months", "scenario", BILLING, 5],
  // Release 05.19: collection risk and payables timing
  ["badDebtRate", "Bad debt", "The share of billed revenue that is never collected: an expense in the month billed, inside EBITDA, and the same share of each collection lost. Zero means every invoice is paid.", "rate", PCT, "scenario", BILLING_RISK, 5],
  ["payablesDays", "Days payable outstanding", "The days between incurring an operating cost (delivery, central and launch cost) and paying it. Cash timing only: costs and EBITDA do not change. Zero means costs are paid in the month incurred.", "count", "days", "scenario", BILLING, 5],

  // Funding and cash (base; the scenario owns reserve and launch expense)
  ["fundingMode", "Funding", "Whether the plan uses a fixed seed or a raise sized to the cash need.", "choice", "code", "base", FUNDING, 5],
  ["seedAmount", "Seed amount", "The amount of the fixed seed.", "money", K_ONCE, "base", FUNDING, 5],
  ["seedMonth", "Month the seed arrives", "The month in which the seed is received.", "months", "month", "base", FUNDING, 5],
  ["openingCash", "Available opening cash", "The cash available at the start of the plan.", "money", K_ONCE, "base", FUNDING, 5],
  ["minimumLiquidity", "Minimum cash balance", "The cash balance the plan keeps at all times.", "money", K_ONCE, "base", FUNDING, 5],
  ["reserve", "Reserve on peak cash need", "The reserve added to the peak cash need when the raise is sized.", "rate", PCT, "scenario", FUNDING, 5],
  ["launchExpense", "Incremental launch expense per MSO", "The one-time expense of launching each Firm-MSO.", "money", K_ONCE, "scenario", FUNDING, 5],
  // Release 05.06: launch cost by firm size, as a share of the firm's comparable spend today
  ["launchShareSmall", "Launch cost, small firms", "The one-time cost of launching a small firm's Firm-MSO, as a share of that firm's operating spend today.", "rate", PCT, "scenario", FUNDING, 5],
  ["launchShareMedium", "Launch cost, medium firms", "The one-time cost of launching a medium firm's Firm-MSO, as a share of that firm's operating spend today.", "rate", PCT, "scenario", FUNDING, 5],
  ["launchShareLarge", "Launch cost, large firms", "The one-time cost of launching a large firm's Firm-MSO, as a share of that firm's operating spend today.", "rate", PCT, "scenario", FUNDING, 5],
  ["otherWorkingCapital", "Other working capital per MSO", "Working capital each Firm-MSO needs, excluding receivables.", "money", K_ONCE, "base", FUNDING, 5],
  // Release 05.19: capital expenditure, depreciation and income tax
  ["capex1", "Capital expenditure, Year 1", "Central capital expenditure in Year 1, spent evenly over the year: a cash outflow below operating cash flow, depreciated over the depreciation life. Zero means none.", "money", K_YEAR, "base", CAPEX, 5],
  ["capex2", "Capital expenditure, Year 2", "Central capital expenditure in Year 2, spent evenly over the year and depreciated over the depreciation life. Zero means none.", "money", K_YEAR, "base", CAPEX, 5],
  ["capex3", "Capital expenditure, Year 3", "Central capital expenditure in Year 3, spent evenly over the year and depreciated over the depreciation life. Zero means none.", "money", K_YEAR, "base", CAPEX, 5],
  ["capex4", "Capital expenditure, Year 4", "Central capital expenditure in Year 4, spent evenly over the year and depreciated over the depreciation life. Zero means none.", "money", K_YEAR, "base", CAPEX, 5],
  ["capex5", "Capital expenditure, Year 5", "Central capital expenditure in Year 5, spent evenly over the year and depreciated over the depreciation life. Zero means none.", "money", K_YEAR, "base", CAPEX, 5],
  ["depreciationLife", "Depreciation life", "The years over which capital expenditure is depreciated, straight line from the month it is spent. Depreciation is a non-cash expense below EBITDA. Needed when any capital expenditure is entered; zero means not entered.", "years", "years", "base", CAPEX, 5],
  ["taxRate", "Income tax rate", "The tax rate on positive pre-tax income, after losses from earlier years are used. Computed for each model year and paid in the year's last month. Zero means tax is not modeled.", "rate", PCT, "base", CAPEX, 5],

  // Steady-state illustrations outside the axes (base). Model review 2026-12-15 (F3): the portfolio reads the firm sizes now,
  // so the seven count, fee and cost illustrations below are retired; they stay in the schema so older sets still parse.
  ["small", "Small member firms", "The number of small member firms in the steady-state portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["mid", "Mid-sized member firms", "The number of mid-sized member firms in the steady-state portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["large", "Larger member firms", "The number of larger member firms in the steady-state portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["smallFee", "Small firm annual contract", "The annual contract of a small member firm in the portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["largeFee", "Larger firm annual contract", "The annual contract of a larger member firm in the portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["smallCost", "Small firm annual delivery cost", "The annual delivery cost of a small member firm in the portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["largeCost", "Larger firm annual delivery cost", "The annual delivery cost of a larger member firm in the portfolio. Retired in engine 05.09: the portfolio now reads the firm sizes, so this input is not used.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["targetFirms", "Target firms", "A planning estimate of the firms the network could serve.", "count", "firms", "base", PORTFOLIO, "advanced"],
  ["incrementalOverhead", "Illustrative annual allocated overhead", "Central overhead allocated to one Firm-MSO, for illustration.", "money", K_YEAR, "base", PORTFOLIO, "advanced"],
  ["initialCapital", "Illustrative initial capital", "The capital one Firm-MSO needs at launch, for illustration.", "money", K_ONCE, "base", PORTFOLIO, "advanced"],
  ["scaleMembers", "Operating Firm-MSOs", "The network size at which central operating leverage is shown.", "count", "Firm-MSOs", "base", SCALE, "advanced"],
  ["scaleBudget", "Annual central operating budget", "The central operating budget at that network size.", "money", K_YEAR, "base", SCALE, "advanced"],
];

// ----- Builder placement: one per input (task 110) -----

type Extra = Pick<BuilderMeta, "group" | "choices" | "visibleWhen" | "question" | "hidden">;
const at = (stage: BuilderStageNumber, tier: BuilderTier, scope: BuilderScope, control: BuilderControl, extra: Extra = {}): BuilderMeta => ({ stage, tier, scope, control, ...extra });

// Choice lists, read from the engine (investor-v5.ts and commercial/terms.ts).
const PRICING_BASIS_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Priced against today's spend", description: "The fee is the firm's comparable baseline spend moved by the price position. A single base fee carries it." },
  {
    value: 1,
    label: "Built from the service catalog",
    description: "The fee is the sum of the quote's components: the base fee, option fees, overage above the included units, any dedicated resource and reimbursables, less credits.",
  },
];
const DEDICATED_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Added as its own cost line", description: "In a catalog quote, the dedicated resource's loaded cost is added to delivery cost as a separate line." },
  { value: 1, label: "Already in the delivery cost lines", description: "The dedicated resource is part of the personnel cost entered, so no cost is added for it." },
];
const TARGET_VCP_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Base fee entered directly", description: "The catalog base fee is the quote as entered." },
  { value: 1, label: "Base fee set from the target VCP", description: "The base fee is set so the whole quote sits at the target price position against the comparable baseline." },
];
const BILLING_CHOICES: BuilderChoice[] = [
  { value: 0, label: "In the month earned", description: "Invoiced in the month the fee is earned." },
  { value: 1, label: "In advance", description: "One invoice for each block of months, issued the month before the block starts." },
  { value: 2, label: "In arrears", description: "Invoiced after the work is delivered; at monthly detail, in the month it is earned." },
];
const FUNDING_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Fixed seed", description: "A seed of the amount entered arrives in the chosen month. Any shortfall is shown, never filled." },
  {
    value: 1,
    label: "Auto-sized 24-month raise",
    description: "A raise in the first month, sized to the deepest cash need of the first 24 months plus the reserve, less the opening cash.",
  },
];
const LAUNCH_DRIVER_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Launch schedule", description: "Launches follow the plan entered for each year." },
  { value: 1, label: "Acquisition funnel", description: "Each year launches the whole number of members the funnel is expected to sign." },
  { value: 2, label: "Year 5 revenue target", description: "The launch plan is scaled, keeping its shape by year, until the network reaches the Year 5 revenue target." },
  {
    value: 3,
    label: "Signings by firm size",
    description: "Small, Medium and Large firms signed each year. Each goes live after its size's onboarding time and ramps to full run-rate over its size's ramp.",
  },
];
const CAPACITY_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Budget only", description: "Central cost follows the Year 1 and Year 2 budgets, then grows at the central budget growth rate." },
  {
    value: 1,
    label: "Stepped capacity after Year 2",
    description: "From Year 3, central cost is the Year 2 budget plus the cost of each capacity step the operating Firm-MSOs need beyond the base capacity.",
  },
  {
    value: 2,
    label: "Core budget plus steps with scale economies",
    description:
      "From Year 1, central cost is the year's core budget plus a capacity step for each block of operating Firm-MSOs beyond the base capacity, each step costing less than the one before.",
  },
  {
    value: 3,
    label: "Year 1 budget, then a share of revenue",
    description:
      "Central cost holds at the Year 1 budget until that budget is the central share of annualized Firm-MSO revenue, then follows that share of revenue, the share falling each time revenue doubles.",
  },
];
const SHARE_MODE = { key: "capacityMode", in: [3] } as const satisfies BuilderVisibility;

const RELATIVE = { key: "pricingBasis", in: [0] } as const satisfies BuilderVisibility;
const LEVERS_OFF = { key: "leverMode", in: [0] } as const satisfies BuilderVisibility;
const LEVERS_ON = { key: "leverMode", in: [1] } as const satisfies BuilderVisibility;
const LEVER_CHOICES: BuilderChoice[] = [
  { value: 0, label: "Price position and planned cost", description: "The fee is set against today's spend or built from the service catalog; delivery cost is planned line by line." },
  { value: 1, label: "Three levers", description: "Operating savings and the Value Capture Premium set the fee; delivery starts at the firm's own cost and becomes more efficient over the transformation." },
];
const CATALOGUE = { key: "pricingBasis", in: [1] } as const satisfies BuilderVisibility;
const PLAN_SHAPE = { key: "launchDriver", in: [0, 2] } as const satisfies BuilderVisibility;
const BY_SIZE = { key: "launchDriver", in: [3] } as const satisfies BuilderVisibility;
const NOT_BY_SIZE = { key: "launchDriver", in: [0, 1, 2] } as const satisfies BuilderVisibility;
const FIXED_SEED = { key: "fundingMode", in: [0] } as const satisfies BuilderVisibility;
const STEPPED = { key: "capacityMode", in: [1, 2] } as const satisfies BuilderVisibility;
// Scale economies apply to capacity steps in both stepped modes: after Year 2 (1) and from Year 1 (2).
const STEP_ECONOMIES = { key: "capacityMode", in: [1, 2] } as const satisfies BuilderVisibility;
const SIGNINGS_TYPED = { key: "signingsMode", in: [0] } as const satisfies BuilderVisibility;
const SIGNINGS_GROWTH = { key: "signingsMode", in: [1] } as const satisfies BuilderVisibility;
const SIGNINGS_MODE_CHOICES: BuilderChoice[] = [
  {
    value: 0,
    label: "Counts by year",
    description: "The firms signed each year are entered for each size.",
  },
  {
    value: 1,
    label: "Year 1 and growth rates",
    description: "Each size's Year 1 signings grow by a rate entered for each later year.",
  },
];

const G_PORTFOLIO = "Steady-state portfolio illustration";
const G_QUOTE = "Quote components";
const G_ALTERNATIVES = "Alternatives to Spaarke";
const G_DIVIDEND = "Capability Dividend";
const G_FLOORS = "Delivery cost floors";
const G_POOLED = "Pooled delivery";
const G_ASSURANCE = "Assurance";
const G_LEDGER = "Productivity ledger";
const G_CONTRIBUTION = "Firm-MSO contribution";
const G_PLAN = "Launch plan";
const G_FUNNEL = "Acquisition funnel";
const G_TIMING = "Launch timing and exits";
const G_LAUNCH_COST = "Launch costs";
const G_DERIVED = "Firm cost structure";
const G_BUDGET = "Central operating budget";
const G_CAPACITY = "Central operating capacity";
const G_LEVERAGE = "Operating leverage illustration";
const G_BILLING = "Billing and collections";
const G_WORKING = "Working capital";
const G_ILLUSTRATIONS = "Illustrations outside the cash plan";
const G_CAPEX = "Capital expenditure and depreciation";
const G_TAX = "Income tax";

const MIX_Q = "What share of the Firm-MSOs serve small, medium and large member firms?";
const LAUNCH_Q = "How many Firm-MSOs launch in each year?";
const SIGN_Q = "How many firms of each size sign in each year?";
const G_SIGN = { Small: "Small firms signed", Medium: "Medium firms signed", Large: "Large firms signed" } as const;
const G_ONBOARD = "Onboarding and ramp by firm size";
const G_QUARTERS = "Signings by quarter";
const G_CONTRACT = "Contract term and renewal";
const G_STAFFING = "Staffing (operating leverage metrics)";
const BUDGET_Q = "What does the central team cost in Years 1 and 2?";

/** Every input's Builder placement. A Record, so the compiler proves each input has exactly one. */
const BUILDER: Record<InvestorV5Key, BuilderMeta> = {
  // 1 Market & Member Profile
  mixSmall: at(1, "decision", "portfolio", "percent", { question: MIX_Q, visibleWhen: NOT_BY_SIZE }),
  mixMedium: at(1, "decision", "portfolio", "percent", { question: MIX_Q, visibleWhen: NOT_BY_SIZE }),
  mixLarge: at(1, "decision", "portfolio", "percent", { question: MIX_Q, visibleWhen: NOT_BY_SIZE }),
  firmRevenue: at(1, "material", "profile", "currency", { question: "How large is a typical member firm, by annual revenue?" }),
  partnerProfit: at(1, "material", "profile", "currency", { question: "What profit do the firm's equity partners share today?" }),
  partners: at(1, "material", "profile", "count", { question: "How many equity partners does the firm have?" }),
  // Release 05.07: set-owned, not in the Builder
  attorneys: at(1, "detailed", "profile", "count", { group: G_DERIVED, hidden: true }),
  revenuePerAttorney: at(1, "detailed", "profile", "currency", { group: G_DERIVED, hidden: true }),
  directCostShare: at(1, "detailed", "profile", "percent", { group: G_DERIVED, hidden: true }),
  profitShare: at(1, "detailed", "profile", "percent", { group: G_DERIVED, hidden: true }),
  transferableShare: at(1, "detailed", "profile", "percent", { group: G_DERIVED, hidden: true }),
  small: at(1, "detailed", "portfolio", "count", { group: G_PORTFOLIO }),
  mid: at(1, "detailed", "portfolio", "count", { group: G_PORTFOLIO }),
  large: at(1, "detailed", "portfolio", "count", { group: G_PORTFOLIO }),
  smallFee: at(1, "detailed", "portfolio", "currency", { group: G_PORTFOLIO }),
  largeFee: at(1, "detailed", "portfolio", "currency", { group: G_PORTFOLIO }),
  smallCost: at(1, "detailed", "portfolio", "currency", { group: G_PORTFOLIO }),
  largeCost: at(1, "detailed", "portfolio", "currency", { group: G_PORTFOLIO }),
  targetFirms: at(1, "detailed", "portfolio", "count", { group: G_PORTFOLIO }),

  // 2 Commercial Model
  comparableBaseline: at(2, "material", "profile", "currency", { question: "What does the firm spend today on the work its Firm-MSO takes over?" }),
  baselineGrowth: at(2, "material", "profile", "percent", { question: "How fast would that spend grow without the MLO?" }),
  // Release 05.08: the model is the set's choice; the levers show under it, the price position and planned cost lines under the other.
  leverMode: at(2, "decision", "profile", "choice", { choices: LEVER_CHOICES, hidden: true, question: "How are the fee and delivery cost set?" }),
  operatingSavings: at(2, "decision", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How much should the member save on its existing operations?" }),
  capabilityPremium: at(2, "decision", "profile", "percent", { visibleWhen: LEVERS_ON, question: "What premium does the member pay for new capabilities?" }),
  demandGrowth: at(2, "decision", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How much could the member's operating demand grow?" }),
  // Release 05.23: member revenue growth.
  memberGrowth: at(2, "decision", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How much does the member's business grow each year?" }),
  capabilityGrowth: at(2, "decision", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How fast do members add capabilities?" }),
  capabilityCap: at(2, "detailed", "profile", "percent", { group: G_QUOTE, visibleWhen: LEVERS_ON }),
  growthPassThrough: at(2, "material", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How much of the member's growth does the fee pass on?" }),
  pricingBasis: at(2, "decision", "profile", "choice", { choices: PRICING_BASIS_CHOICES, visibleWhen: LEVERS_OFF, question: "How is the fee set?" }),
  priceAdjustment: at(2, "decision", "profile", "percent", { visibleWhen: RELATIVE, question: "Where does the fee sit against today's spend?" }),
  feeEscalation: at(2, "material", "profile", "percent", { question: "How do committed fees change each year under the contract?" }),
  contractTerm: at(2, "detailed", "profile", "months", { group: G_CONTRACT }),
  renewalRate: at(2, "detailed", "profile", "percent", { group: G_CONTRACT }),
  terminationNotice: at(2, "detailed", "profile", "months", { group: G_CONTRACT }),
  terminationFee: at(2, "detailed", "profile", "months", { group: G_CONTRACT }),
  deliveryFteCost: at(3, "detailed", "profile", "currency", { group: G_STAFFING }),
  onboardingTeam: at(4, "detailed", "profile", "count", { group: G_STAFFING }),
  centralFteCost: at(4, "detailed", "enterprise", "currency", { group: G_STAFFING }),
  targetVcpMode: at(2, "material", "profile", "choice", { choices: TARGET_VCP_CHOICES, visibleWhen: CATALOGUE, question: "Is the base fee quoted directly or set from a target price position?" }),
  targetVcp: at(2, "material", "profile", "percent", { visibleWhen: { key: "targetVcpMode", in: [1] }, question: "Where should the quote sit against today's spend?" }),
  baseFee: at(2, "material", "profile", "currency", { visibleWhen: { key: "targetVcpMode", in: [0] }, question: "What is the catalog base fee?" }),
  optionFees: at(2, "detailed", "profile", "currency", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  includedUnits: at(2, "detailed", "profile", "count", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  expectedUnits: at(2, "detailed", "profile", "count", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  overageRate: at(2, "detailed", "profile", "currency", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  dedicatedLoadedCost: at(2, "detailed", "profile", "currency", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  dedicatedMarkup: at(2, "detailed", "profile", "percent", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  dedicatedInCost: at(2, "detailed", "profile", "choice", { group: G_QUOTE, choices: DEDICATED_CHOICES, visibleWhen: CATALOGUE }),
  reimbursables: at(2, "detailed", "profile", "currency", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  credits: at(2, "detailed", "profile", "currency", { group: G_QUOTE, visibleWhen: CATALOGUE }),
  buildUpfront: at(2, "detailed", "profile", "currency", { group: G_ALTERNATIVES }),
  buildIncremental: at(2, "detailed", "profile", "currency", { group: G_ALTERNATIVES }),
  transitionCost: at(2, "detailed", "profile", "currency", { group: G_ALTERNATIVES }),
  variableShareBaseline: at(2, "detailed", "profile", "percent", { group: G_ALTERNATIVES }),
  variableShareMlo: at(2, "detailed", "profile", "percent", { group: G_ALTERNATIVES }),
  // Release 05.21
  memberCapacityStep: at(2, "detailed", "profile", "percent", { group: G_ALTERNATIVES }),
  memberCapacityStepCost: at(2, "detailed", "profile", "percent", { group: G_ALTERNATIVES }),
  avoidedInvestment: at(2, "detailed", "profile", "currency", { group: G_DIVIDEND }),
  newServiceRevenue: at(2, "detailed", "profile", "currency", { group: G_DIVIDEND }),
  newServiceMargin: at(2, "detailed", "profile", "percent", { group: G_DIVIDEND }),
  realizedMarginGain: at(2, "detailed", "profile", "currency", { group: G_DIVIDEND }),

  // 3 Service Economics
  transformationReduction: at(3, "decision", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How much more efficient does delivery of existing operations become?" }),
  transformationMonths: at(3, "material", "profile", "months", { visibleWhen: LEVERS_ON, question: "How many months from launch does the transformation take?" }),
  ongoingEfficiency: at(3, "material", "profile", "percent", { visibleWhen: LEVERS_ON, question: "How much does delivery keep improving each year after that?" }),
  transformationLead: at(3, "material", "profile", "months", { visibleWhen: LEVERS_ON, question: "How many months of the transformation happen during onboarding, before go-live?" }),
  capabilityCostShare: at(3, "material", "profile", "percent", { visibleWhen: LEVERS_ON, question: "What do new capabilities cost to deliver, as a share of their fee?" }),
  capabilityCost: at(3, "material", "profile", "currency", { visibleWhen: LEVERS_ON, question: "What do new capabilities cost to deliver each year, whatever their fee?" }),
  costPersonnel: at(3, "material", "profile", "currency", { visibleWhen: LEVERS_OFF, question: "What do the people who deliver the service cost each year?" }),
  costTechnology: at(3, "material", "profile", "currency", { visibleWhen: LEVERS_OFF, question: "What do technology and AI cost each year?" }),
  costOther: at(3, "material", "profile", "currency", { visibleWhen: LEVERS_OFF, question: "What other delivery cost is there each year?" }),
  costDecline: at(3, "decision", "profile", "percent", { visibleWhen: LEVERS_OFF, question: "How much does delivery cost fall each year as productivity improves?" }),
  readinessLag: at(3, "material", "profile", "months", { visibleWhen: LEVERS_OFF, question: "How long before productivity savings start?" }),
  retirementLag: at(3, "material", "profile", "months", { visibleWhen: LEVERS_OFF, question: "How long before the firm's legacy cost retires?" }),
  deliveryFloor: at(3, "detailed", "profile", "percent", { group: G_FLOORS }),
  // Release 05.23: pooled delivery.
  pooledShare: at(3, "detailed", "profile", "percent", { group: G_POOLED, visibleWhen: LEVERS_ON }),
  pooledEfficiency: at(3, "detailed", "profile", "percent", { group: G_POOLED, visibleWhen: LEVERS_ON }),
  poolStart: at(3, "detailed", "profile", "months", { group: G_POOLED, visibleWhen: LEVERS_ON }),
  resourceFloor: at(3, "detailed", "profile", "currency", { group: G_FLOORS, visibleWhen: LEVERS_OFF }),
  assuranceCost: at(3, "detailed", "profile", "currency", { group: G_ASSURANCE }),
  workflowVolume: at(3, "detailed", "profile", "count", { group: G_LEDGER }),
  beforeMinutes: at(3, "detailed", "profile", "number", { group: G_LEDGER }),
  afterMinutes: at(3, "detailed", "profile", "number", { group: G_LEDGER }),
  hourly: at(3, "detailed", "profile", "currency", { group: G_LEDGER }),
  techPerUnit: at(3, "detailed", "profile", "currency", { group: G_LEDGER }),
  realization: at(3, "detailed", "profile", "percent", { group: G_LEDGER }),
  incrementalOverhead: at(3, "detailed", "enterprise", "currency", { group: G_CONTRIBUTION }),

  // 4 Growth & Scale
  launchDriver: at(4, "decision", "portfolio", "choice", { choices: LAUNCH_DRIVER_CHOICES, question: "What sets the pace of launches?" }),
  launches1: at(4, "material", "portfolio", "schedule", { group: G_PLAN, visibleWhen: PLAN_SHAPE, question: LAUNCH_Q }),
  launches2: at(4, "material", "portfolio", "schedule", { group: G_PLAN, visibleWhen: PLAN_SHAPE, question: LAUNCH_Q }),
  launches3: at(4, "material", "portfolio", "schedule", { group: G_PLAN, visibleWhen: PLAN_SHAPE, question: LAUNCH_Q }),
  launches4: at(4, "material", "portfolio", "schedule", { group: G_PLAN, visibleWhen: PLAN_SHAPE, question: LAUNCH_Q }),
  launches5: at(4, "material", "portfolio", "schedule", { group: G_PLAN, visibleWhen: PLAN_SHAPE, question: LAUNCH_Q }),
  // Release 05.18: not under the funnel driver, which sets its own launches.
  acquisitionPace: at(4, "material", "portfolio", "percent", { visibleWhen: { key: "launchDriver", in: [0, 2, 3] }, question: "Should members sign sooner or later than planned, keeping the same total?" }),
  // Release 05.05: signings by firm size, shown only when they drive the launches.
  signSmall1: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Small, visibleWhen: BY_SIZE, question: SIGN_Q }),
  signSmall2: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Small, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signSmall3: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Small, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signSmall4: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Small, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signSmall5: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Small, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signMedium1: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Medium, visibleWhen: BY_SIZE, question: SIGN_Q }),
  signMedium2: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signMedium3: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signMedium4: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signMedium5: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signLarge1: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Large, visibleWhen: BY_SIZE, question: SIGN_Q }),
  signLarge2: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Large, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signLarge3: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Large, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signLarge4: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Large, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  signLarge5: at(4, "material", "portfolio", "schedule", { group: G_SIGN.Large, visibleWhen: SIGNINGS_TYPED, question: SIGN_Q }),
  // Release 05.09: Year 1 signings and growth rates by size and year, shown when they set the signings.
  signingsMode: at(4, "material", "portfolio", "choice", { visibleWhen: BY_SIZE, choices: SIGNINGS_MODE_CHOICES, question: "How are the signings by year set?" }),
  growthSmall2: at(4, "material", "portfolio", "percent", { group: G_SIGN.Small, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthSmall3: at(4, "material", "portfolio", "percent", { group: G_SIGN.Small, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthSmall4: at(4, "material", "portfolio", "percent", { group: G_SIGN.Small, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthSmall5: at(4, "material", "portfolio", "percent", { group: G_SIGN.Small, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthMedium2: at(4, "material", "portfolio", "percent", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthMedium3: at(4, "material", "portfolio", "percent", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthMedium4: at(4, "material", "portfolio", "percent", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthMedium5: at(4, "material", "portfolio", "percent", { group: G_SIGN.Medium, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthLarge2: at(4, "material", "portfolio", "percent", { group: G_SIGN.Large, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthLarge3: at(4, "material", "portfolio", "percent", { group: G_SIGN.Large, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthLarge4: at(4, "material", "portfolio", "percent", { group: G_SIGN.Large, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  growthLarge5: at(4, "material", "portfolio", "percent", { group: G_SIGN.Large, visibleWhen: SIGNINGS_GROWTH, question: "How fast do signings grow each year?" }),
  onboardSmall: at(4, "material", "portfolio", "months", { group: G_ONBOARD, visibleWhen: BY_SIZE, question: "How long does each size of firm take from signing to go-live?" }),
  onboardMedium: at(4, "material", "portfolio", "months", { group: G_ONBOARD, visibleWhen: BY_SIZE, question: "How long does each size of firm take from signing to go-live?" }),
  onboardLarge: at(4, "material", "portfolio", "months", { group: G_ONBOARD, visibleWhen: BY_SIZE, question: "How long does each size of firm take from signing to go-live?" }),
  rampSmall: at(4, "material", "portfolio", "months", { group: G_ONBOARD, visibleWhen: BY_SIZE, question: "How long after go-live does each size reach full run-rate?" }),
  rampMedium: at(4, "material", "portfolio", "months", { group: G_ONBOARD, visibleWhen: BY_SIZE, question: "How long after go-live does each size reach full run-rate?" }),
  rampLarge: at(4, "material", "portfolio", "months", { group: G_ONBOARD, visibleWhen: BY_SIZE, question: "How long after go-live does each size reach full run-rate?" }),
  signQ1: at(4, "detailed", "portfolio", "percent", { group: G_QUARTERS, visibleWhen: BY_SIZE }),
  signQ2: at(4, "detailed", "portfolio", "percent", { group: G_QUARTERS, visibleWhen: BY_SIZE }),
  signQ3: at(4, "detailed", "portfolio", "percent", { group: G_QUARTERS, visibleWhen: BY_SIZE }),
  signQ4: at(4, "detailed", "portfolio", "percent", { group: G_QUARTERS, visibleWhen: BY_SIZE }),
  // Always shown: it sets the launches with the revenue target driver and is the top-down cross-check with the others.
  revenueTarget5: at(4, "material", "portfolio", "currency", { question: "What Year 5 revenue should the network reach?" }),
  // Always shown: the funnel sets the launches with the funnel driver and checks their feasibility with the others.
  salesCycle: at(4, "detailed", "profile", "months", { group: G_FUNNEL }),
  onboardingCapacity1: at(4, "detailed", "enterprise", "count", { group: G_STAFFING }),
  onboardingCapacity2: at(4, "detailed", "enterprise", "count", { group: G_STAFFING }),
  onboardingCapacity3: at(4, "detailed", "enterprise", "count", { group: G_STAFFING }),
  onboardingCapacity4: at(4, "detailed", "enterprise", "count", { group: G_STAFFING }),
  onboardingCapacity5: at(4, "detailed", "enterprise", "count", { group: G_STAFFING }),
  // Release 05.21: sales capacity and the secured pipeline.
  sellers1: at(4, "detailed", "enterprise", "count", { group: G_FUNNEL }),
  sellers2: at(4, "detailed", "enterprise", "count", { group: G_FUNNEL }),
  sellers3: at(4, "detailed", "enterprise", "count", { group: G_FUNNEL }),
  sellers4: at(4, "detailed", "enterprise", "count", { group: G_FUNNEL }),
  sellers5: at(4, "detailed", "enterprise", "count", { group: G_FUNNEL }),
  opportunitiesPerSeller: at(4, "detailed", "enterprise", "count", { group: G_FUNNEL }),
  securedPipeline: at(4, "detailed", "portfolio", "count", { group: G_FUNNEL }),
  qualified: at(4, "material", "portfolio", "count", { group: G_FUNNEL, question: "How many qualified member opportunities are there each year?" }),
  designRate: at(4, "material", "portfolio", "percent", { group: G_FUNNEL, question: "What share of them advance to design?" }),
  signRate: at(4, "material", "portfolio", "percent", { group: G_FUNNEL, question: "What share of designs sign?" }),
  acquisitionSpend: at(4, "detailed", "enterprise", "currency", { group: G_FUNNEL }),
  activationRamp: at(4, "material", "portfolio", "months", { question: "How long does a new Firm-MSO take to reach its full scope?" }),
  launchDelay: at(4, "detailed", "portfolio", "months", { group: G_TIMING }),
  exitAfterMonths: at(4, "detailed", "portfolio", "months", { group: G_TIMING }),
  // Release 05.19: a yearly limit on members starting to operate.
  onboardingLimit: at(4, "detailed", "portfolio", "count", { group: G_TIMING }),
  launchExpense: at(4, "detailed", "enterprise", "currency", { group: G_LAUNCH_COST }),
  launchShareSmall: at(4, "detailed", "enterprise", "percent", { group: G_LAUNCH_COST }),
  launchShareMedium: at(4, "detailed", "enterprise", "percent", { group: G_LAUNCH_COST }),
  launchShareLarge: at(4, "detailed", "enterprise", "percent", { group: G_LAUNCH_COST }),
  direct1: at(4, "material", "enterprise", "currency", { group: G_BUDGET, question: BUDGET_Q }),
  direct2: at(4, "material", "enterprise", "currency", { group: G_BUDGET, question: BUDGET_Q }),
  indirectShare: at(4, "detailed", "enterprise", "percent", { group: G_BUDGET }),
  centralGrowth: at(4, "detailed", "enterprise", "percent", { group: G_BUDGET }),
  capacityMode: at(4, "material", "enterprise", "choice", { choices: CAPACITY_CHOICES, question: "Does central capacity grow in steps with the network?" }),
  baseCapacity: at(4, "detailed", "enterprise", "count", { group: G_CAPACITY, visibleWhen: STEPPED }),
  capacityIncrement: at(4, "detailed", "enterprise", "count", { group: G_CAPACITY, visibleWhen: STEPPED }),
  capacityCost: at(4, "detailed", "enterprise", "currency", { group: G_CAPACITY, visibleWhen: STEPPED }),
  capacityStepDecline: at(4, "detailed", "enterprise", "percent", { group: G_CAPACITY, visibleWhen: STEP_ECONOMIES }),
  centralRevenueShare: at(4, "material", "enterprise", "percent", { group: G_CAPACITY, visibleWhen: SHARE_MODE, question: "Once the business outgrows the Year 1 budget, what share of revenue does central SG&A take?" }),
  centralShareDecline: at(4, "detailed", "enterprise", "percent", { group: G_CAPACITY, visibleWhen: SHARE_MODE }),
  scaleMembers: at(4, "detailed", "enterprise", "count", { group: G_LEVERAGE }),
  scaleBudget: at(4, "detailed", "enterprise", "currency", { group: G_LEVERAGE }),

  // 5 Capital & Sustainability
  fundingMode: at(5, "decision", "enterprise", "choice", { choices: FUNDING_CHOICES, question: "How is the business funded?" }),
  seedAmount: at(5, "decision", "enterprise", "currency", { visibleWhen: FIXED_SEED, question: "How large is the seed?" }),
  seedMonth: at(5, "material", "enterprise", "months", { visibleWhen: FIXED_SEED, question: "In which month does the seed arrive?" }),
  openingCash: at(5, "material", "enterprise", "currency", { question: "How much cash is available at the start?" }),
  minimumLiquidity: at(5, "material", "enterprise", "currency", { question: "What cash balance should the business keep at all times?" }),
  reserve: at(5, "material", "enterprise", "percent", { question: "What reserve is added to the peak cash need when a raise is sized?" }),
  collectionLag: at(5, "material", "portfolio", "months", { group: G_BILLING, question: "How long after billing is cash collected?" }),
  baseBilling: at(5, "detailed", "portfolio", "choice", { group: G_BILLING, choices: BILLING_CHOICES }),
  optionBilling: at(5, "detailed", "portfolio", "choice", { group: G_BILLING, choices: BILLING_CHOICES, visibleWhen: CATALOGUE }),
  advanceMonths: at(5, "detailed", "portfolio", "months", { group: G_BILLING }),
  otherWorkingCapital: at(5, "detailed", "portfolio", "currency", { group: G_WORKING }),
  // Release 05.19
  payablesDays: at(5, "detailed", "enterprise", "number", { group: G_WORKING }),
  badDebtRate: at(5, "detailed", "portfolio", "percent", { group: G_BILLING }),
  capex1: at(5, "detailed", "enterprise", "currency", { group: G_CAPEX }),
  capex2: at(5, "detailed", "enterprise", "currency", { group: G_CAPEX }),
  capex3: at(5, "detailed", "enterprise", "currency", { group: G_CAPEX }),
  capex4: at(5, "detailed", "enterprise", "currency", { group: G_CAPEX }),
  capex5: at(5, "detailed", "enterprise", "currency", { group: G_CAPEX }),
  depreciationLife: at(5, "detailed", "enterprise", "number", { group: G_CAPEX }),
  taxRate: at(5, "detailed", "enterprise", "percent", { group: G_TAX }),
  initialCapital: at(5, "detailed", "portfolio", "currency", { group: G_ILLUSTRATIONS }),
};

export const CATALOG: readonly CatalogEntry[] = ROWS.map(([id, name, definition, type, unit, axis, reports, wizardStep]) => ({
  id,
  name,
  definition,
  type,
  unit,
  axis,
  reports,
  wizardStep,
  builder: BUILDER[id],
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
 * approved set owns it). A case may replace it with its own terms (2026-12-15):
 * the Downside or Upside preset and the matching business scenario option
 * carry the same `firmSizes`. Never from another axis or the investor.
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
