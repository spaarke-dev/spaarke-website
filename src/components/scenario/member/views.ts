import type { FieldSpec } from "../parts";
import type { MemberKey, ServiceKey } from "@/lib/scenario/member";
import type { Audience } from "@/lib/scenario/types";

/**
 * The MLO lab's views (mlo-v3) and their assumptions. Customer-facing wording:
 * no operator margins, raise economics, member equity or entity ownership.
 * "Partner" means a law firm's own equity partners.
 */

export type Unit = "$K" | "%" | "months" | "";
export type MemberField = FieldSpec & { key: MemberKey; unit: Unit };
export type ServiceField = FieldSpec & { key: ServiceKey; unit: Unit };

const m = (key: MemberKey, label: string, min: number, max: number, step = 1, unit: Unit = ""): MemberField => ({
  key,
  label,
  min,
  max,
  step,
  unit,
});
const s = (key: ServiceKey, label: string, min: number, max: number, step = 1, unit: Unit = ""): ServiceField => ({
  key,
  label,
  min,
  max,
  step,
  unit,
});

export const baselineFields: MemberField[] = [
  m("revenue", "Annual firm revenue", 0, 100000, 50, "$K"),
  m("partners", "Equity partners", 1, 200),
  m("retained", "Other annual expenses outside MLO scope", 0, 100000, 10, "$K"),
  m("inflation", "Annual growth in baseline costs", 0, 15, 0.5, "%"),
  m("feeDecline", "Annual MLO fee reduction", 0, 15, 0.5, "%"),
];

export const selfFields: MemberField[] = [
  m("selfInvestment", "One-time investment", 0, 5000, 5, "$K"),
  m("selfAnnualCost", "Added recurring cost per year", 0, 5000, 5, "$K"),
  m("selfSavings", "Annual savings once running", 0, 10000, 5, "$K"),
  m("selfStart", "Month the savings start", 1, 60, 1, "months"),
];

export const serviceFields: ServiceField[] = [
  s("annualCost", "Annual expense today", 0, 20000, 10, "$K"),
  s("scope", "Share in MLO scope", 0, 100, 5, "%"),
  s("discount", "Initial fee reduction against today's cost", 0, 100, 1, "%"),
  s("start", "Go-live month", 1, 60, 1),
  s("ramp", "Months from go-live to full scope", 1, 60, 1, "months"),
  s("retireLag", "Months before today's cost retires", 0, 60, 1, "months"),
  s("retirement", "Share of today's cost retired", 0, 100, 5, "%"),
  s("transition", "One-time transition cost", 0, 5000, 5, "$K"),
  s("overlap", "Extra overlap cost per month during transition", 0, 500, 1, "$K"),
  s("paymentMonths", "Transition cost paid over (no interest)", 1, 60, 1, "months"),
];

export const MEMBER_INTEGER_KEYS: readonly string[] = ["partners", "selfStart", "start", "ramp", "retireLag", "paymentMonths"];

/** Revenue and partners apply to law firms only. */
export const baselineFieldsFor = (audience: Audience) =>
  audience === "law" ? baselineFields : baselineFields.filter((f) => f.key !== "revenue" && f.key !== "partners");

export const MEMBER_VIEW_IDS = ["summary", "services", "alternative"] as const;
export type MemberViewId = (typeof MEMBER_VIEW_IDS)[number];

export const memberViews: { id: MemberViewId; title: string; description: string }[] = [
  {
    id: "summary",
    title: "Decision summary",
    description: "The cash outcome over five years of moving defined operations to Managed Legal Operations, beside today's costs and a self-directed alternative.",
  },
  {
    id: "services",
    title: "Services and transition",
    description: "Each service's scope, go-live, ramp, cost retirement and transition plan, and the monthly cash position against today's costs.",
  },
  {
    id: "alternative",
    title: "Self-directed alternative",
    description: "What the same organization might achieve on its own: a one-time investment, added running cost and the savings it expects.",
  },
];

export const memberCopy = {
  assumptions: "Assumptions",
  resetAll: "Reset all",
  resetVisible: "Reset these assumptions",
  service: "Service",
  shared:
    "Assumptions are shared across views: the same input on two views is one value. Dollar inputs are USD thousands.",
  invalid: "Adjust the assumptions that conflict, or reset all.",
  footer:
    "Illustrative planning only: not a quote, forecast or offer. Selected full-scope fees are hypothetical, not signed agreements, and every cost is modeled, not a commitment. Cash savings are not accounting profit. No tax, financing or discounting is modeled, and released capacity is not counted as cash. Your changes stay private to you until you choose to share them. Do not enter confidential client or personnel information.",
} as const;
