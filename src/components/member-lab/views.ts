import type { FieldSpec } from "../scenario-lab/parts";
import { LAW_ONLY, type Audience, type InputKey } from "./model";

/**
 * The member lab's five views and the assumptions each one shows, from the
 * MSO_Scenario_Lab.html reference and the customer engagement brief
 * (2026-12-08). Assumptions are shared: the same key on two views is one value.
 *
 * Customer-facing wording: no operator margins, raise economics, member
 * equity or entity ownership. Network firms are "members"; "partner" means a
 * law firm's own equity partners.
 */

export type Unit = "$K" | "$" | "%" | "min" | "months" | "";
export type Field = FieldSpec & { key: InputKey; unit: Unit };

const f = (key: InputKey, label: string, min: number, max: number, step = 1, unit: Unit = ""): Field => ({
  key,
  label,
  min,
  max,
  step,
  unit,
});

const firm = [
  f("revenue", "Annual firm revenue", 0, 100000, 50, "$K"),
  f("profit", "Current annual partner profit", 0, 50000, 10, "$K"),
  f("partners", "Equity partners", 1, 200),
];
const spend = [
  f("total", "Total annual operating expenses", 0, 100000, 10, "$K"),
  f("eligible", "Operating expenses within MLO scope", 0, 50000, 10, "$K"),
];
const fees = [
  f("discount", "Initial fee reduction against in-scope spend", 0, 50, 1, "%"),
  f("feeDecline", "Annual MLO fee reduction", -10, 15, 0.5, "%"),
  f("retirement", "In-scope costs retired at full scope", 0, 100, 1, "%"),
];
const growth = f("baselineGrowth", "Annual growth in baseline costs", -10, 15, 0.5, "%");
const timing = [
  f("goLive", "Go-live month", 1, 24),
  f("ramp", "Months from go-live to full scope", 1, 24, 1, "months"),
];
const transition = [
  f("transition", "One-time transition cost", 0, 5000, 5, "$K"),
  f("overlap", "Monthly overlap cost while scope is partial", 0, 500, 1, "$K"),
  f("paymentMonths", "Transition cost paid over (no interest)", 1, 60, 1, "months"),
];

export type ViewId = "summary" | "annual" | "transition" | "compare" | "workflow";

export type View = { id: ViewId; title: string; description: string; fields: Field[] };

export const views: View[] = [
  {
    id: "summary",
    title: "Decision summary",
    description: "The headline cash outcome of moving defined operations to Managed Legal Operations, and the full-year view used in the presentations.",
    fields: [...firm, ...spend, ...fees, growth, ...timing, ...transition],
  },
  {
    id: "annual",
    title: "Five-year economics",
    description: "Annual cash cost before and with MLO: retained costs, residual in-scope costs, fees, overlap and transition.",
    fields: [...spend, ...fees, growth, transition[0], transition[1]],
  },
  {
    id: "transition",
    title: "Transition and cash flow",
    description: "How agreed services phase in from the go-live month, and the monthly cash position against today's costs.",
    fields: [...timing, fees[2], ...transition],
  },
  {
    id: "compare",
    title: "Scenario comparison",
    description: "The assumptions as entered beside a slower, higher-cost transition and a faster, lower-cost one.",
    fields: [...timing, fees[2], transition[0], transition[1]],
  },
  {
    id: "workflow",
    title: "Workflow productivity",
    description: "Labor time, technology cost and realized cash savings for one repeatable process. A separate sensitivity, never added to MLO savings.",
    fields: [
      f("volume", "Annual transactions", 0, 500000, 1000),
      f("before", "Current labor minutes per transaction", 0, 120, 0.5, "min"),
      f("after", "Labor minutes per transaction with MLO, including review", 0, 120, 0.5, "min"),
      f("hourly", "Fully loaded hourly labor cost", 0, 500, 1, "$"),
      f("tech", "Incremental technology cost per transaction", 0, 20, 0.05, "$"),
      f("realization", "Share of labor savings realized as cash", 0, 100, 1, "%"),
    ],
  },
];

/** A view's fields for this audience: corporate departments have no revenue, partner profit or partners. */
export const fieldsFor = (view: View, audience: Audience) =>
  audience === "law" ? view.fields : view.fields.filter((fl) => !(LAW_ONLY as InputKey[]).includes(fl.key));

/** Every field once, in view order, for the assumptions export. */
export const allFields: Field[] = views
  .flatMap((v) => v.fields)
  .filter((fl, i, list) => list.findIndex((x) => x.key === fl.key) === i);

export const labCopy = {
  path: "/member/scenarios",
  eyebrow: "Illustrative economics",
  title: "Member scenario lab.",
  lede: "Model your current operating costs, a phased move to Managed Legal Operations, recurring fees and the cash outcome over five years. Every scenario is illustrative planning: not a quote, a forecast or approved commercial terms.",
  audience: "Member type",
  audienceNames: { law: "Law firm", corp: "Corporate legal department" },
  resetAll: "Reset all",
  exportAssumptions: "Export assumptions",
  exportMonthly: "Export monthly CSV",
  assumptions: "Assumptions",
  resetVisible: "Reset these assumptions",
  shared:
    "Assumptions are shared across views: the same input on two views is one value. Dollar inputs are USD thousands, except workflow costs, which are dollars. Switching member type loads that type's example.",
  invalid: "Adjust the assumptions that conflict, or reset all.",
  footer:
    "Illustrative planning only: not a quote, forecast or offer. Actual scope, fees, implementation costs, employment, governance and legal arrangements require separate agreement and review. Inputs and exports stay in this browser: nothing is sent or stored. Do not enter confidential client or personnel information.",
} as const;
