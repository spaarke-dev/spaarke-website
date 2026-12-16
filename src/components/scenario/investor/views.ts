// v4-only: the investor-v4 lab, served to programs until their v5 set is approved (BP-02 FR-80, FR-81).
import { LAUNCH_MAX } from "@/lib/scenario/levers";
import type { FieldSpec } from "../parts";
import type { InvestorKey } from "@/lib/scenario/investor";

/**
 * The investor lab's views and the assumptions each one shows, from the v07
 * reference package (investor-v4). Assumptions are shared: the same key on two
 * views is one value. Investor workspace only: the Firm-MSO is described as a
 * Spaarke-owned entity, which never appears on public pages. Network firms are
 * "members"; "partner" means a member firm's own equity partners. The dilution
 * illustration is not here: it is a separate, staff-only view
 * (InvestorDilution) that the host adds through `extraViews`.
 */

export type Unit = "$K" | "$" | "%" | "min" | "months" | "days" | "years" | "";
export type Field = FieldSpec & { key: InvestorKey; unit: Unit };

const f = (key: InvestorKey, label: string, min: number, max: number, step = 1, unit: Unit = ""): Field => ({
  key,
  label,
  min,
  max,
  step,
  unit,
});

const feeFields = [
  f("transferable", "Current transferable spend", 100, 10000, 10, "$K"),
  f("discount", "Initial fee discount", 0, 40, 1, "%"),
  f("feeDecline", "Annual fee reduction", 0, 15, 0.5, "%"),
];
const maturityFields = [
  ...feeFields,
  f("initialMargin", "Initial gross margin", 0, 50, 1, "%"),
  f("costDecline", "Annual delivery cost reduction", 0, 25, 0.5, "%"),
];
const budgetFields = [
  f("direct1", "Year 1 direct budget", 500, 5000, 25, "$K"),
  f("direct2", "Year 2 direct budget", 500, 8000, 25, "$K"),
  f("indirectShare", "Indirect expenses as a share of total", 0, 65, 1, "%"),
  f("centralGrowth", "Annual central budget growth after Year 2", 0, 60, 1, "%"),
];
// The same yearly limits as the levers: room for 500 member firms by Year 5 (Ralph, 2026-12-09).
const launchFields = [
  f("launches1", "New Firm-MSOs in Year 1", 0, LAUNCH_MAX[0]),
  f("launches2", "New Firm-MSOs in Year 2", 0, LAUNCH_MAX[1]),
  f("launches3", "New Firm-MSOs in Year 3", 0, LAUNCH_MAX[2]),
  f("launches4", "New Firm-MSOs in Year 4", 0, LAUNCH_MAX[3]),
  f("launches5", "New Firm-MSOs in Year 5", 0, LAUNCH_MAX[4]),
];
const fundingFields = [
  f("launchExpense", "Incremental launch expense per MSO", 0, 750, 25, "$K"),
  f("otherWorkingCapital", "Other working capital per MSO (excluding receivables)", 0, 500, 25, "$K"),
  f("collectionLag", "Collection lag", 0, 4, 1, "months"),
  f("reserve", "Reserve on peak cash need", 0, 40, 1, "%"),
  f("openingCash", "Available opening cash", 0, 10000, 100, "$K"),
];
const capacityFields = [
  f("baseCapacity", "Firm-MSOs the base central budget supports", 1, 30),
  f("capacityIncrement", "Firm-MSOs added per capacity step", 1, 30),
  f("capacityCost", "Annual cost per capacity step", 0, 5000, 50, "$K"),
];
const rampFields = [
  f("activationRamp", "Months for services to reach full scope", 1, 18, 1, "months"),
  f("launchDelay", "Delay to every launch", 0, 24, 1, "months"),
  f("deliveryFloor", "Delivery cost incurred during the ramp, at minimum", 0, 100, 5, "%"),
  f("capacityMode", "Stepped central capacity after Year 2 (1 on, 0 off)", 0, 1),
  ...capacityFields,
];
const networkFields = [...launchFields, ...maturityFields, ...budgetFields, ...fundingFields, ...rampFields];

/** In the order of the four groups (Ralph, 2026-12-09); the ids themselves never change. */
export const INVESTOR_VIEW_IDS = [
  "member",
  "acquisition",
  "maturity",
  "workflow",
  "portfolio",
  "network",
  "scale",
  "budget",
  "capacity",
  "funding",
  "sensitivity",
] as const;
export type InvestorViewId = (typeof INVESTOR_VIEW_IDS)[number];

/**
 * The four groups the models fall into (Ralph, 2026-12-09), from the member
 * firm to the Spaarke enterprise. Each heads its models in the model menu.
 */
export const LAB_GROUPS = {
  member: { title: "Member value", question: "Why would a law firm join Spaarke?" },
  mso: { title: "Firm-MSO economics", question: "How does Spaarke deliver services profitably?" },
  scale: { title: "Enterprise scale", question: "How does Spaarke become a scalable enterprise?" },
  capital: { title: "Capital and returns", question: "What capital is required, and what value could it create?" },
} as const;
export type LabGroup = keyof typeof LAB_GROUPS;

const VIEW_GROUP: Record<InvestorViewId, LabGroup> = {
  member: "member",
  acquisition: "member",
  maturity: "mso",
  workflow: "mso",
  portfolio: "mso",
  network: "scale",
  scale: "scale",
  budget: "scale",
  capacity: "scale",
  funding: "capital",
  sensitivity: "capital",
};

export type InvestorView = { id: InvestorViewId; title: string; description: string; fields: Field[]; group: LabGroup };

const VIEWS: Omit<InvestorView, "group">[] = [
  {
    id: "member",
    title: "Member economics",
    description: "How a defined MLO service fee changes a member firm's economics over five years.",
    fields: [
      f("firmRevenue", "Firm annual revenue", 1000, 50000, 250, "$K"),
      f("partnerProfit", "Current annual partner profit", 0, 20000, 50, "$K"),
      f("partners", "Equity partners", 1, 50),
      ...feeFields,
      f("baselineGrowth", "Annual growth of baseline spend", 0, 10, 0.5, "%"),
    ],
  },
  {
    id: "workflow",
    title: "Workflow productivity",
    description: "Human effort, technology cost and potential realized savings for one repeatable process.",
    fields: [
      f("workflowVolume", "Annual transactions", 1000, 100000, 1000),
      f("beforeMinutes", "Current minutes per transaction", 1, 60, 1, "min"),
      f("afterMinutes", "Minutes per transaction with MLO, including review", 0, 60, 1, "min"),
      f("hourly", "Fully loaded hourly labor cost", 20, 200, 5, "$"),
      f("techPerUnit", "Incremental technology cost per transaction", 0, 10, 0.25, "$"),
      f("realization", "Share of positive labor savings realized", 0, 100, 5, "%"),
    ],
  },
  {
    id: "maturity",
    title: "Firm-MSO economics",
    description: "The first-year delivery cost structure of one Firm-MSO, and how its margin matures at constant volume.",
    fields: [
      ...maturityFields,
      f("directLaborShare", "Year 1 delivery labor as a share of the fee", 0, 100, 1, "%"),
      f("techShare", "Year 1 technology as a share of the fee", 0, 100, 1, "%"),
      f("incrementalOverhead", "Illustrative annual allocated overhead", 0, 1000, 25, "$K"),
      f("initialCapital", "Illustrative initial capital", 0, 1500, 25, "$K"),
    ],
  },
  {
    id: "portfolio",
    title: "Member portfolio",
    description: "A diversified steady-state portfolio. The mid-sized fee comes from the shared member economics.",
    fields: [
      f("small", "Small member firms", 0, 500),
      f("smallFee", "Small firm annual contract", 100, 5000, 100, "$K"),
      f("mid", "Mid-sized member firms", 0, 500),
      ...feeFields.slice(0, 2),
      f("large", "Larger member firms", 0, 500),
      f("largeFee", "Larger firm annual contract", 100, 20000, 100, "$K"),
      f("portfolioMargin", "Portfolio gross margin", 0, 60, 1, "%"),
      f("targetFirms", "Target firms (planning estimate)", 1, 50000, 1),
    ],
  },
  {
    id: "scale",
    title: "Central operating leverage",
    description: "Central infrastructure cost per Firm-MSO at different network sizes. Delivery headcount is not modeled here.",
    fields: [
      ...feeFields.slice(0, 2),
      f("scaleMembers", "Operating Firm-MSOs", 0, 500),
      f("scaleBudget", "Annual central operating budget", 0, 20000, 125, "$K"),
      f("portfolioMargin", "Illustrative delivery gross margin", 0, 60, 1, "%"),
    ],
  },
  {
    id: "budget",
    title: "Central budget detail",
    description: "The detail behind central operating leverage: the two-year Spaarke operating plan, and its sensitivity to indirect costs.",
    fields: budgetFields,
  },
  {
    id: "network",
    title: "Five-year network",
    description: "A monthly cohort model of launches, service activation, fees, delivery costs, central expenses and cash.",
    fields: networkFields,
  },
  {
    id: "funding",
    title: "24-month funding",
    description: "The modeled financing need, taken from monthly cash shortfalls rather than total spending.",
    fields: networkFields,
  },
  {
    id: "acquisition",
    title: "Member acquisition economics",
    description: "The expected funnel from qualified opportunity to signed member. The spend is an allocation of central cost, not an added charge.",
    fields: [
      ...feeFields.slice(0, 2),
      f("qualified", "Qualified opportunities", 0, 200),
      f("designRate", "Share that advance to design", 0, 100, 1, "%"),
      f("signRate", "Share of designs that sign", 0, 100, 1, "%"),
      f("acquisitionSpend", "Allocated acquisition spend", 0, 5000, 25, "$K"),
    ],
  },
  {
    id: "capacity",
    title: "Capacity-based scale",
    description: "Central staffing and infrastructure that grow in steps as the network grows.",
    fields: [
      ...feeFields.slice(0, 2),
      f("scaleMembers", "Operating Firm-MSOs", 0, 500),
      f("scaleBudget", "Base central budget", 0, 20000, 125, "$K"),
      f("portfolioMargin", "Blended gross margin", 0, 60, 1, "%"),
      ...capacityFields,
    ],
  },
  {
    id: "sensitivity",
    title: "Risk and sensitivities",
    description: "The 24-month financing need when one assumption at a time moves against the plan.",
    fields: networkFields,
  },
];

/** The models in group order, each with its group. */
export const investorViews: InvestorView[] = INVESTOR_VIEW_IDS.map((id) => {
  const v = VIEWS.find((x) => x.id === id);
  if (!v) throw new Error(`No investor view ${id}`);
  return { ...v, group: VIEW_GROUP[id] };
});

/** Every field once, in view order, for readable error messages. */
export const allInvestorFields: Field[] = investorViews
  .flatMap((v) => v.fields)
  .filter((fl, i, list) => list.findIndex((x) => x.key === fl.key) === i);

export const investorCopy = {
  assumptions: "Assumptions",
  resetAll: "Reset all",
  resetVisible: "Reset these assumptions",
  presets: "Scenario presets",
  shared:
    "Assumptions are shared across views. Member economics, Firm-MSO economics, the network and funding use the same fee and maturity inputs, so resetting them here resets them there too. Workflow, portfolio, central operating leverage, acquisition and capacity are side models.",
  invalid: "Adjust the assumptions that conflict, or reset all.",
  footer:
    "Illustrative modeling only. This is not a securities offering, valuation, investment return projection or financial advice, and actual results may differ materially. Your changes stay private to you until you choose to share them.",
} as const;
