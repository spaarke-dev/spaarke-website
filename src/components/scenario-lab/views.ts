import type { InputKey } from "./model";

/**
 * The lab's eight views and the assumptions each one shows, from the v2
 * reference package (2026-12-08). Assumptions are shared: the same key on two
 * views is one value. Investor pages only: the Firm-MSO is described as a
 * Spaarke-owned entity, which never appears on public pages. Network firms are
 * "members"; "partner" means a member firm's own equity partners.
 */

export type Unit = "$K" | "$" | "%" | "min" | "months" | "";
export type Field = { key: InputKey; label: string; min: number; max: number; step: number; unit: Unit };

const f = (key: InputKey, label: string, min: number, max: number, step = 1, unit: Unit = ""): Field => ({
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
const launchFields = [
  f("launches1", "New Firm-MSOs in Year 1", 0, 12),
  f("launches2", "New Firm-MSOs in Year 2", 0, 24),
  f("launches3", "New Firm-MSOs in Year 3", 0, 36),
  f("launches4", "New Firm-MSOs in Year 4", 0, 48),
  f("launches5", "New Firm-MSOs in Year 5", 0, 60),
];
const fundingFields = [
  f("launchExpense", "Incremental launch expense per MSO", 0, 750, 25, "$K"),
  f("otherWorkingCapital", "Other working capital per MSO (excluding receivables)", 0, 500, 25, "$K"),
  f("collectionLag", "Collection lag", 0, 4, 1, "months"),
  f("reserve", "Reserve on peak cash need", 0, 40, 1, "%"),
  f("openingCash", "Available opening cash", 0, 10000, 100, "$K"),
];

export type ViewId = "member" | "workflow" | "maturity" | "portfolio" | "scale" | "budget" | "network" | "funding";

export type View = { id: ViewId; title: string; description: string; fields: Field[] };

export const views: View[] = [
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
      f("realization", "Share of positive savings realized", 0, 100, 5, "%"),
    ],
  },
  {
    id: "maturity",
    title: "Individual MSO",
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
      f("small", "Small member firms", 0, 100),
      f("smallFee", "Small firm annual contract", 100, 5000, 100, "$K"),
      f("mid", "Mid-sized member firms", 0, 100),
      ...feeFields.slice(0, 2),
      f("large", "Larger member firms", 0, 100),
      f("largeFee", "Larger firm annual contract", 100, 20000, 100, "$K"),
      f("portfolioMargin", "Portfolio gross margin", 0, 60, 1, "%"),
      f("targetFirms", "Target firms (planning estimate)", 1, 50000, 1),
    ],
  },
  {
    id: "scale",
    title: "Lean operator",
    description: "Central infrastructure cost per Firm-MSO at different network sizes. Delivery headcount is not modeled here.",
    fields: [
      ...feeFields.slice(0, 2),
      f("scaleMembers", "Operating Firm-MSOs", 0, 100),
      f("scaleBudget", "Annual central operating budget", 0, 20000, 125, "$K"),
      f("portfolioMargin", "Illustrative delivery gross margin", 0, 60, 1, "%"),
    ],
  },
  {
    id: "budget",
    title: "Central budget",
    description: "The two-year Spaarke operating plan, and its sensitivity to indirect costs.",
    fields: budgetFields,
  },
  {
    id: "network",
    title: "Five-year network",
    description: "A monthly cohort model of launches, fees, delivery costs, central expenses and cash.",
    fields: [...launchFields, ...maturityFields, ...budgetFields, ...fundingFields],
  },
  {
    id: "funding",
    title: "24-month funding",
    description: "The modeled financing need, taken from monthly cash shortfalls rather than total spending.",
    fields: [...launchFields.slice(0, 2), ...maturityFields, ...budgetFields.slice(0, 3), ...fundingFields],
  },
];

export const labCopy = {
  path: "/investor/scenarios",
  eyebrow: "Illustrative economics",
  title: "Investor scenario lab.",
  lede: "Explore the economics of Managed Legal Operations and the network of Firm-MSOs. Every scenario is hypothetical: not operating results, a forecast or an offering.",
  presets: "Scenario presets",
  presetNames: { base: "Base", conservative: "Conservative", accelerated: "Accelerated" },
  resetAll: "Reset all",
  exportAssumptions: "Export assumptions",
  assumptions: "Assumptions",
  resetVisible: "Reset these assumptions",
  shared:
    "Assumptions are shared across views. Member economics, the individual MSO, the network and funding use the same fee and maturity inputs, so resetting them here resets them there too. Workflow, portfolio and lean operator are side models.",
  invalid: "Adjust the assumptions that conflict, or reset all.",
  footer:
    "Illustrative modeling only. This is not a securities offering, valuation, investment return projection or financial advice, and actual results may differ materially. Inputs and exports stay in this browser: nothing is sent or stored.",
} as const;
