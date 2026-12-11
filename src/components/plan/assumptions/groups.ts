import { allInvestorFields } from "@/components/scenario/investor/views";
import type { InvestorKey } from "@/lib/scenario/investor";
import { getAt } from "@/lib/plan/edit";
import type { OpeningBalances, PlanInputs } from "@/lib/plan/types";

/**
 * The Assumptions view's groups (BP-01 FR-61, U2). The network drivers keep
 * the Scenario Lab's labels, so one assumption reads the same in both labs.
 * The lab's own reserve and opening cash are not shown: a plan takes them
 * from its reserve policy and opening balances. Lists (roles, expense lines,
 * launch months) are edited in the Operating plan view.
 */

export type Option = { value: string; label: string };

export type FieldDef = {
  path: string;
  label: string;
  /** Shown after the value. */
  unit?: "$K" | "%" | "months" | "month" | "";
  kind: "number" | "select" | "boolean" | "fiscal-month" | "month-list";
  options?: Option[];
  /** The edits one new value makes, when it is more than the field itself (a share and its balance, say). */
  edits?: (value: unknown, inputs: PlanInputs) => [string, unknown][];
  /** Read-only here: calculated from other inputs. */
  derived?: true;
  /** Entered as a set and applied together (opening balances must balance). */
  batch?: "openingBalances";
  hint?: string;
};

export type GroupDef = {
  id: string;
  title: string;
  description: string;
  fields: FieldDef[];
  /** What Reset group restores, when not the fields one by one. */
  resetPaths?: string[];
  empty?: string;
};

const driverField = (key: InvestorKey, label?: string): FieldDef => {
  const f = allInvestorFields.find((x) => x.key === key);
  if (!f) throw new Error(`No investor field ${key}`);
  const unit = f.unit === "min" || f.unit === "$" ? "" : f.unit;
  return { path: `operating.drivers.${key}`, label: label ?? f.label, unit, kind: "number" };
};

const num = (path: string, label: string, unit: FieldDef["unit"] = "", hint?: string): FieldDef => ({ path, label, unit, kind: "number", ...(hint ? { hint } : {}) });

const OPENING: [keyof OpeningBalances, string][] = [
  ["cash", "Cash"],
  ["ar", "Accounts receivable"],
  ["otherWC", "Other working capital"],
  ["fixedGross", "Fixed assets, gross"],
  ["accumDep", "Accumulated depreciation"],
  ["otherAssets", "Other assets"],
  ["ap", "Accounts payable"],
  ["taxPayable", "Tax payable"],
  ["interestPayable", "Interest payable"],
  ["debt", "Debt"],
  ["otherLiabilities", "Other liabilities"],
  ["paidIn", "Paid-in capital"],
  ["retained", "Retained earnings"],
];

const share = (path: string, label: string, set: string[]): FieldDef => {
  const balances = set[set.length - 1];
  if (path === balances) return { path, label, unit: "%", kind: "number", derived: true, hint: "Balances the shares to 100" };
  return {
    path,
    label,
    unit: "%",
    kind: "number",
    edits: (value, inputs) => {
      const others = set.filter((p) => p !== path && p !== balances).reduce((sum, p) => sum + Number(getAt(inputs, p)), 0);
      return [
        [path, value],
        [balances, Math.round((100 - others - Number(value)) * 1e6) / 1e6],
      ];
    },
  };
};

const DELIVERY = ["operating.deliverySplit.personnel", "operating.deliverySplit.technology", "operating.deliverySplit.other"];
const LAUNCH = ["launchCosts.categories.setup", "launchCosts.categories.transition", "launchCosts.categories.migration"];

const STATUS: Option[] = [
  { value: "proposed", label: "Proposed" },
  { value: "committed", label: "Committed" },
  { value: "received", label: "Received" },
];

/** The groups for these inputs: per-item rows follow the plan's own events. */
export function assumptionGroups(inputs: PlanInputs): GroupDef[] {
  const reserve: FieldDef[] = [
    {
      path: "reserve.kind",
      label: "Reserve basis",
      kind: "select",
      options: [
        { value: "percent-of-peak", label: "Share of peak cash need" },
        { value: "fixed", label: "Fixed amount" },
      ],
      // A new basis starts at zero; enter its value next.
      edits: (value) => [["reserve", value === "fixed" ? { kind: "fixed", amount: 0 } : { kind: "percent-of-peak", pct: 0 }]],
    },
    inputs.reserve.kind === "fixed" ? num("reserve.amount", "Reserve amount", "$K") : num("reserve.pct", "Reserve on peak cash need", "%"),
  ];
  const events = inputs.financing.events.flatMap((e, i): FieldDef[] => {
    const p = `financing.events.${i}`;
    const name = e.label || `Event ${i + 1}`;
    return [
      { path: `${p}.included`, label: `${name}: included in cash`, kind: "boolean" },
      { path: `${p}.status`, label: `${name}: status`, kind: "select", options: STATUS },
      num(`${p}.month`, `${name}: month`, "month"),
      num(`${p}.proceeds`, `${name}: proceeds`, "$K"),
      num(`${p}.issuanceCosts`, `${name}: issuance costs`, "$K"),
      ...(e.instrument === "debt" ? [num(`${p}.ratePct`, `${name}: interest rate`, "%")] : []),
    ];
  });
  const capex = inputs.capex.events.flatMap((e, i): FieldDef[] => {
    const p = `capex.events.${i}`;
    const name = e.label || `Item ${i + 1}`;
    return [num(`${p}.month`, `${name}: month`, "month"), num(`${p}.amount`, `${name}: amount`, "$K"), num(`${p}.inServiceMonth`, `${name}: in service`, "month"), num(`${p}.lifeMonths`, `${name}: useful life`, "months")];
  });

  return [
    {
      id: "general",
      title: "General and opening balances",
      description: "The fiscal calendar, accounting policies and the balance sheet the plan opens with.",
      fields: [
        { path: "fiscalStart", label: "Fiscal start (month 1)", kind: "fiscal-month" },
        {
          path: "policies.revenueBasis",
          label: "Revenue reported",
          kind: "select",
          options: [
            { value: "unresolved", label: "Not decided" },
            { value: "gross", label: "Gross" },
            { value: "net", label: "Net" },
          ],
        },
        {
          path: "policies.issuanceCosts",
          label: "Equity issuance costs",
          kind: "select",
          options: [
            { value: "reduce-paid-in", label: "Reduce paid-in capital" },
            { value: "expense", label: "Expensed" },
          ],
        },
        ...OPENING.map(([k, label]): FieldDef => ({ ...num(`openingBalances.${k}`, label, "$K", k === "accumDep" ? "A positive amount, deducted from fixed assets" : undefined), batch: "openingBalances" })),
      ],
      resetPaths: ["fiscalStart", "policies.revenueBasis", "policies.issuanceCosts", "openingBalances"],
    },
    {
      id: "network",
      title: "Network and fees",
      description: "New Firm-MSOs by year and the fee and maturity assumptions every cohort starts from.",
      fields: [
        ...(["launches1", "launches2", "launches3", "launches4", "launches5"] as const).map((k) => driverField(k)),
        ...(["transferable", "discount", "feeDecline", "initialMargin", "costDecline"] as const).map((k) => driverField(k)),
        share(DELIVERY[0], "Delivery cost: personnel", DELIVERY),
        share(DELIVERY[1], "Delivery cost: technology", DELIVERY),
        share(DELIVERY[2], "Delivery cost: other", DELIVERY),
      ],
    },
    {
      id: "central",
      title: "Central budget",
      description: "How the central budget is built, and the drivers of the aggregate and stepped modes.",
      fields: [
        {
          path: "centralBudget.mode",
          label: "Budget mode",
          kind: "select",
          options: [
            { value: "legacy-aggregate", label: "Aggregate (as the Scenario Lab)" },
            { value: "stepped-capacity", label: "Stepped capacity" },
            { value: "detailed", label: "Detailed roles and expenses" },
          ],
        },
        num("centralBudget.burdenPct", "Payroll burden on base salary", "%", "Payroll taxes and benefits; never applied to nonpayroll lines"),
        num("centralBudget.unallocatedGrowth", "Unallocated growth, Years 3 to 5", "%"),
        ...[0, 1, 2, 3, 4].filter((i) => i < inputs.centralBudget.referenceAdjustment.length).map((i) => num(`centralBudget.referenceAdjustment.${i}`, `Reconciliation to the reference, Year ${i + 1}`, "$K")),
        ...(["direct1", "direct2", "indirectShare", "centralGrowth", "capacityMode", "baseCapacity", "capacityIncrement", "capacityCost"] as const).map((k) => driverField(k)),
      ],
    },
    {
      id: "launch",
      title: "Launch and working capital",
      description: "What each launch costs, how services ramp, and when cash is collected and paid.",
      fields: [
        ...(["launchExpense", "activationRamp", "launchDelay", "deliveryFloor"] as const).map((k) => driverField(k)),
        share(LAUNCH[0], "Launch expense: setup", LAUNCH),
        share(LAUNCH[1], "Launch expense: transition", LAUNCH),
        share(LAUNCH[2], "Launch expense: migration", LAUNCH),
        driverField("collectionLag", "Collection lag (receivables)"),
        num("workingCapital.payableLag.delivery", "Payment lag, delivery costs", "months"),
        num("workingCapital.payableLag.nonpayroll", "Payment lag, nonpayroll central costs", "months"),
        num("workingCapital.payableLag.launch", "Payment lag, launch costs", "months"),
        driverField("otherWorkingCapital"),
      ],
    },
    {
      id: "capex-tax",
      title: "Capex and tax",
      description: "Nothing is capitalized until the policy is approved; tax stays off until finance reviews it.",
      fields: [
        { path: "capex.policyApproved", label: "Capitalization policy approved", kind: "boolean" },
        ...capex,
        { path: "tax.enabled", label: "Income tax modeled", kind: "boolean" },
        { path: "tax.reviewed", label: "Tax approach reviewed by finance", kind: "boolean" },
        num("tax.ratePct", "Tax rate", "%"),
        { path: "tax.paymentMonths", label: "Tax paid in months of the year", kind: "month-list", hint: "Months 1 to 12, separated by commas" },
        { path: "tax.lossCarryforward", label: "Losses carried forward", kind: "boolean" },
      ],
    },
    {
      id: "financing",
      title: "Financing and reserves",
      description: "Funding events and the cash reserve the plan holds. Only included events enter cash.",
      fields: [...reserve, ...events],
      resetPaths: ["reserve", ...events.map((f) => f.path)],
      ...(events.length === 0 ? { empty: "No funding events. Events are added in the Funding view." } : {}),
    },
  ];
}

/** Every path a group shows, for change tracking. */
export const groupPaths = (g: GroupDef): string[] => g.fields.map((f) => f.path);
