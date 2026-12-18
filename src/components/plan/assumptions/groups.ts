import { allInvestorFields } from "@/components/scenario/investor/views";
import { allInvestorFieldsV5 } from "@/components/scenario/investor/views-v5";
import type { InvestorKey } from "@/lib/scenario/investor";
import type { InvestorV5Key } from "@/lib/scenario/commercial/types";
import { getAt } from "@/lib/plan/edit";
import { AUTO_EVENT_ID, isCommercial, SEED_EVENT_ID, type OpeningBalances, type PlanInputs, type PlanInputsV2 } from "@/lib/plan/types";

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
  unit?: "$K" | "%" | "months" | "month" | "days" | "years" | "";
  kind: "number" | "select" | "boolean" | "fiscal-month" | "month-list";
  options?: Option[];
  /** The edits one new value makes, when it is more than the field itself (a share and its balance, say). */
  edits?: (value: unknown, inputs: PlanInputs) => [string, unknown][];
  /** Read-only here: calculated from other inputs. */
  derived?: true;
  /** Entered as a set and applied together (opening balances must balance). */
  batch?: "openingBalances";
  hint?: string;
  /** Commercial mode: a material input staff may flag illustrative; a flag blocks approval. */
  material?: true;
};

export type GroupDef = {
  id: string;
  title: string;
  description: string;
  fields: FieldDef[];
  /** What Reset group restores, when not the fields one by one. */
  resetPaths?: string[];
  empty?: string;
  /** A read-only analysis shown above the fields. */
  panel?: "fee-bridge";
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

const driverFieldV5 = (key: InvestorV5Key, label?: string): FieldDef => {
  const f = allInvestorFieldsV5.find((x) => x.key === key);
  if (!f) throw new Error(`No investor-v5 field ${key}`);
  const unit = f.unit === "min" || f.unit === "$" ? "" : f.unit;
  return { path: `operating.drivers.${key}`, label: label ?? f.label, unit, kind: "number" };
};
const material = (f: FieldDef): FieldDef => ({ ...f, material: true });

/** Edits the capacity record whole, so a plan seeded before it gains one (task 092). */
const assuranceEdit =
  (key: "requiredCapacity" | "providedCapacity" | "projected" | "qualityBreach") =>
  (value: unknown, inputs: PlanInputs): [string, unknown][] => {
    const current = isCommercial(inputs) ? inputs.commercial.assurance : undefined;
    return [["commercial.assurance", { requiredCapacity: 0, providedCapacity: 0, projected: true, qualityBreach: false, ...current, [key]: value }]];
  };

const BILLING: Option[] = [
  { value: "sameMonth", label: "In the month earned" },
  { value: "advance", label: "In advance" },
  { value: "arrears", label: "In arrears" },
];
const KIND_LABEL: Record<string, string> = { base: "Base fee", option: "Option fees", overage: "Volume above the included units", dedicated: "Dedicated capacity", reimbursable: "Reimbursables", credit: "Credits" };
const COST_DRIVER: Option[] = [
  { value: "activation", label: "Follows the ramp" },
  { value: "fixed", label: "Full from the start" },
];

/**
 * Commercial mode (BP-02 FR-78, task 085): the fee bridge, cost lines,
 * billing terms and funding choice in place of the v4 fee, discount, margin
 * and delivery split. The pricing basis is set when the plan is seeded; in
 * the relative basis the base fee follows the baseline and the adjustment.
 */
function commercialGroups(inputs: PlanInputsV2): GroupDef[] {
  const c = inputs.commercial;
  const relative = c.pricing.basis === "relative";
  const name = (i: number) => c.components[i].label || KIND_LABEL[c.components[i].kind] || c.components[i].id;
  const components = c.components.flatMap((x, i): FieldDef[] => {
    const p = `commercial.components.${i}`;
    switch (x.kind) {
      case "base":
        return relative ? [] : [material(num(`${p}.annual`, `${name(i)} per year`, "$K"))];
      case "overage":
        return [
          material(num(`${p}.includedUnits`, `${name(i)}: included units per month`)),
          material(num(`${p}.expectedUnits`, `${name(i)}: expected units per month`, "", "A forecast of accepted units, not actual acceptance")),
          material(num(`${p}.unitRate`, `${name(i)}: rate per unit`, "", "Dollars per unit above the included units")),
        ];
      case "dedicated":
        return [material(num(`${p}.loadedCost`, `${name(i)}: loaded cost per year`, "$K")), num(`${p}.markup`, `${name(i)}: markup`, "%")];
      default:
        return [material(num(`${p}.annual`, `${name(i)} per year`, "$K"))];
    }
  });
  const billing = c.components.flatMap((x, i): FieldDef[] => {
    const p = `commercial.components.${i}`;
    return [
      {
        path: `${p}.billing`,
        label: `${name(i)}: billed`,
        kind: "select",
        options: BILLING,
        // An advance term needs its block length; it starts at one month.
        edits: (value) => [[`${p}.billing`, value], ...(value === "advance" && x.advanceMonths === undefined ? ([[`${p}.advanceMonths`, 1]] as [string, unknown][]) : [])],
      },
      ...(x.billing === "advance" ? [num(`${p}.advanceMonths`, `${name(i)}: months per advance invoice`, "months")] : []),
    ];
  });
  const costs = c.costLines.flatMap((l, i): FieldDef[] => {
    const p = `commercial.costLines.${i}`;
    const what = `${l.label}${l.dedicated ? " (dedicated capacity)" : ""}`;
    return [
      material(num(`${p}.annual`, `${what}: cost per year`, "$K", l.note)),
      num(`${p}.annualChange`, `${what}: annual change`, "%", "Negative when productivity lowers the cost"),
      { path: `${p}.driver`, label: `${what}: incurred`, kind: "select", options: COST_DRIVER },
    ];
  });
  const fundingNote = inputs.financing.events.some((e) => e.id === SEED_EVENT_ID || e.id === AUTO_EVENT_ID) ? undefined : "No seed or initial equity event; add one in the Funding view";
  const seedIndex = inputs.financing.events.findIndex((e) => e.id === SEED_EVENT_ID);
  // The shared seed: the amount and month are entered once and move the seed event with them.
  const seedEdit = (key: "seedAmount" | "seedMonth", eventKey: "proceeds" | "month") => (value: unknown): [string, unknown][] => [
    [`commercial.funding.${key}`, value],
    ...(c.funding.mode === "fixedSeed" && seedIndex >= 0 ? ([[`financing.events.${seedIndex}.${eventKey}`, value]] as [string, unknown][]) : []),
  ];
  return [
    {
      id: "pricing",
      title: "Pricing and the fee bridge",
      description: relative
        ? "The fee is priced against the member firm's comparable baseline. The fee bridge and VCP below are analysis, never revenue."
        : "Catalog pricing: each fee component carries its own amount. The fee bridge and VCP below are analysis, never revenue.",
      panel: "fee-bridge",
      fields: [
        { path: "commercial.pricing.basis", label: "Pricing basis", kind: "select", derived: true, options: [{ value: "relative", label: "Relative to the baseline" }, { value: "catalogue", label: "Catalog" }], hint: "Set when the plan is seeded" },
        material(num("commercial.pricing.comparableBaseline", "Comparable baseline spend", "$K")),
        ...(relative ? [material(num("commercial.pricing.priceAdjustment", "Price against the comparable baseline", "%"))] : []),
        num("commercial.pricing.feeEscalation", "Annual contractual escalation", "%"),
        ...components,
        num("commercial.avoidedInvestment", "Capability Dividend (analysis): avoided annual investment", "$K"),
      ],
    },
    {
      id: "costs",
      title: "Delivery cost lines",
      description: "Delivery cost planned line by line. Cost never reads price: a fee change leaves these lines as they are.",
      fields: [...costs, num("commercial.floors.deliveryFloor", "Delivery cost incurred during the ramp, at minimum", "%"), material(num("commercial.floors.resourceFloor", "Minimum delivery cost per year", "$K")), material(num("commercial.floors.assuranceCost", "Assurance cost per year", "$K"))],
    },
    {
      // Release 2 (task 092): readiness gates and capacity for the delivery service.
      id: "assurance",
      title: "Readiness and capacity",
      description:
        "Cost retires only once readiness is accepted and a resource exit is scheduled, and only while capacity covers the contracted workload. A capacity shortfall blocks approval.",
      fields: [
        num("commercial.floors.readinessLag", "Months from launch to readiness acceptance", "months"),
        num("commercial.floors.retirementLag", "Months from launch to the scheduled resource exit", "months"),
        { ...material(num("commercial.assurance.requiredCapacity", "Capacity the contracted workload needs", "", "In workload units per month; leave both at zero until operations supply them.")), edits: assuranceEdit("requiredCapacity") },
        { ...material(num("commercial.assurance.providedCapacity", "Capacity provided", "")), edits: assuranceEdit("providedCapacity") },
        { path: "commercial.assurance.projected", label: "Readiness is projected, not evidenced", kind: "boolean", edits: assuranceEdit("projected") },
        { path: "commercial.assurance.qualityBreach", label: "A service quality or attorney-burden threshold is breached", kind: "boolean", edits: assuranceEdit("qualityBreach") },
      ],
    },
    {
      id: "billing",
      title: "Billing and collection",
      description: "When each fee component is invoiced, and how long collection takes. Billing moves cash and contract balances, never earned revenue.",
      fields: [...billing, driverFieldV5("collectionLag", "Collection lag (after invoice)")],
    },
    {
      id: "funding-choice",
      title: "Funding choice",
      description: "A fixed seed or the auto-sized raise, switched in the Funding view. The seed amount and month are entered once and drive the seed event.",
      fields: [
        { path: "commercial.funding.mode", label: "Funding", kind: "select", derived: true, options: [{ value: "fixedSeed", label: "Fixed seed" }, { value: "autoSized", label: "Auto-sized raise" }], hint: fundingNote ?? "Switched in the Funding view" },
        { ...material(num("commercial.funding.seedAmount", "Seed amount", "$K")), edits: seedEdit("seedAmount", "proceeds") },
        { ...num("commercial.funding.seedMonth", "Month the seed arrives", "month"), edits: seedEdit("seedMonth", "month") },
        num("commercial.funding.minimumLiquidity", "Minimum cash balance", "$K"),
      ],
    },
  ];
}

/** The groups for these inputs: per-item rows follow the plan's own events. */
export function assumptionGroups(inputs: PlanInputs): GroupDef[] {
  const v2 = isCommercial(inputs);
  const dField = (key: InvestorKey & InvestorV5Key, label?: string) => (v2 ? driverFieldV5(key, label) : driverField(key, label));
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
    // Commercial mode with a fixed seed: the seed event and the funding choice share one amount and month.
    const shared = v2 && e.id === SEED_EVENT_ID && inputs.commercial.funding.mode === "fixedSeed";
    return [
      { path: `${p}.included`, label: `${name}: included in cash`, kind: "boolean" },
      { path: `${p}.status`, label: `${name}: status`, kind: "select", options: STATUS },
      { ...num(`${p}.month`, `${name}: month`, "month"), ...(shared ? { edits: (v: unknown): [string, unknown][] => [[`${p}.month`, v], ["commercial.funding.seedMonth", v]] } : {}) },
      { ...num(`${p}.proceeds`, `${name}: proceeds`, "$K"), ...(shared ? { edits: (v: unknown): [string, unknown][] => [[`${p}.proceeds`, v], ["commercial.funding.seedAmount", v]] } : {}) },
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
      title: v2 ? "Network" : "Network and fees",
      description: v2 ? "New Firm-MSOs by year. Fees and delivery cost are in the commercial groups below." : "New Firm-MSOs by year and the fee and maturity assumptions every cohort starts from.",
      fields: v2
        ? (["launches1", "launches2", "launches3", "launches4", "launches5"] as const).map((k) => driverFieldV5(k))
        : [
            ...(["launches1", "launches2", "launches3", "launches4", "launches5"] as const).map((k) => driverField(k)),
            ...(["transferable", "discount", "feeDecline", "initialMargin", "costDecline"] as const).map((k) => driverField(k)),
            share(DELIVERY[0], "Delivery cost: personnel", DELIVERY),
            share(DELIVERY[1], "Delivery cost: technology", DELIVERY),
            share(DELIVERY[2], "Delivery cost: other", DELIVERY),
          ],
    },
    ...(v2 ? commercialGroups(inputs) : []),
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
        ...(["direct1", "direct2", "indirectShare", "centralGrowth", "capacityMode", "baseCapacity", "capacityIncrement", "capacityCost"] as const).map((k) => dField(k)),
      ],
    },
    {
      id: "launch",
      title: "Launch and working capital",
      description: "What each launch costs, how services ramp, and when cash is collected and paid.",
      fields: [
        ...(v2 ? (["launchExpense", "activationRamp", "launchDelay"] as const).map((k) => driverFieldV5(k)) : (["launchExpense", "activationRamp", "launchDelay", "deliveryFloor"] as const).map((k) => driverField(k))),
        share(LAUNCH[0], "Launch expense: setup", LAUNCH),
        share(LAUNCH[1], "Launch expense: transition", LAUNCH),
        share(LAUNCH[2], "Launch expense: migration", LAUNCH),
        ...(v2 ? [] : [driverField("collectionLag", "Collection lag (receivables)")]),
        num("workingCapital.payableLag.delivery", "Payment lag, delivery costs", "months"),
        num("workingCapital.payableLag.nonpayroll", "Payment lag, nonpayroll central costs", "months"),
        num("workingCapital.payableLag.launch", "Payment lag, launch costs", "months"),
        dField("otherWorkingCapital"),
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
