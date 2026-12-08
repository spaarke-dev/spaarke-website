import { capital, maturity, portfolio, workflow } from "./model";
import type { CapitalInputs, MaturityInputs, PortfolioInputs, WorkflowInputs } from "./model";

/**
 * The four models as the lab shows them: their sliders, defaults, results and
 * notes, from the scenario lab handoff (2026-12-08). Investor pages only: the
 * capital model speaks of one dedicated MSO, which never appears on public
 * pages. Network firms are "members", never "partners".
 */

export type Unit = "count" | "millions" | "thousands" | "dollars" | "cents" | "percent" | "minutes";
export type Field = { key: string; label: string; min: number; max: number; step: number; initial: number; unit: Unit };
export type Values = Record<string, number>;
export type Metric = { label: string; value: string };
export type ScenarioId = "portfolio" | "capital" | "workflow" | "maturity";

export type Scenario = {
  id: ScenarioId;
  title: string;
  description: string;
  fields: Field[];
  metrics: (v: Values) => Metric[];
  method: string[];
  note: string;
};

const f = (key: string, label: string, min: number, max: number, step: number, initial: number, unit: Unit): Field => ({
  key,
  label,
  min,
  max,
  step,
  initial,
  unit,
});

const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const usd = (n: number) => usdFmt.format(n);
export const millions = (dollars: number) => `${dollars < 0 ? "-" : ""}$${(Math.abs(dollars) / 1e6).toFixed(2)}M`;
export const pct = (n: number) => `${n.toFixed(1)}%`;

/** A slider's value as the reader sees it. */
export function fieldValue(unit: Unit, n: number): string {
  const tidy = Number(n.toFixed(2));
  switch (unit) {
    case "millions":
      return `$${tidy.toFixed(1)}M`;
    case "thousands":
      return `$${tidy.toLocaleString("en-US")}K`;
    case "dollars":
      return `$${tidy.toLocaleString("en-US")}`;
    case "cents":
      return `$${tidy.toFixed(2)}`;
    case "percent":
      return `${tidy}%`;
    case "minutes":
      return `${tidy} min`;
    default:
      return tidy.toLocaleString("en-US");
  }
}

/** Snaps a slider reading to its step and bounds, so 0.30000000000000004 reads 0.3. */
export function snap(field: Field, raw: number): number {
  if (!Number.isFinite(raw)) return field.initial;
  const clamped = Math.min(field.max, Math.max(field.min, raw));
  const steps = Math.round((clamped - field.min) / field.step);
  return Number((field.min + steps * field.step).toFixed(4));
}

export const scenarios: Scenario[] = [
  {
    id: "portfolio",
    title: "Member portfolio",
    description: "Explore annualized revenue by member size.",
    fields: [
      f("small", "Small firms", 0, 50, 1, 15, "count"),
      f("mid", "Mid-sized firms", 0, 50, 1, 20, "count"),
      f("large", "Larger firms", 0, 30, 1, 10, "count"),
      f("smallFee", "Small firm annual fee", 0.1, 3, 0.1, 0.8, "millions"),
      f("midFee", "Mid-sized firm annual fee", 0.1, 5, 0.1, 2.3, "millions"),
      f("largeFee", "Larger firm annual fee", 0.1, 15, 0.1, 5, "millions"),
      f("margin", "Gross margin", 0, 60, 1, 30, "percent"),
    ],
    metrics: (v) => {
      const r = portfolio(v as PortfolioInputs);
      return [
        { label: "Operating MSOs", value: String(r.members) },
        { label: "Annualized external revenue", value: millions(r.revenue) },
        { label: "Gross profit", value: millions(r.grossProfit) },
        { label: "Illustrative target firm penetration", value: `${r.penetration.toFixed(2)}%` },
      ];
    },
    method: [
      "Revenue = the firms of each size × their annual external service fee, added together.",
      "Gross profit = revenue × the gross margin.",
      "Penetration = operating MSOs ÷ 7,072 target firms.",
    ],
    note: "Assumes full-year contracted service volumes and no double-counting of intercompany charges. The 7,072-firm denominator is a deck planning estimate.",
  },
  {
    id: "capital",
    title: "MSO capital efficiency",
    description: "Test steady-state economics for one dedicated MSO.",
    fields: [
      f("fee", "Annual external fee", 0.5, 5, 0.1, 2.3, "millions"),
      f("margin", "Gross margin", 5, 60, 1, 25, "percent"),
      f("capital", "Initial capital", 50, 1000, 25, 300, "thousands"),
      f("overhead", "Incremental annual overhead", 0, 500, 25, 150, "thousands"),
    ],
    metrics: (v) => {
      const r = capital(v as CapitalInputs);
      return [
        { label: "Annual gross profit", value: usd(r.grossProfit) },
        { label: "Annual operating contribution", value: usd(r.contribution) },
        { label: "Contribution margin", value: pct(r.contributionMargin) },
        {
          label: "Simple steady-state payback",
          value: r.paybackMonths === null ? "Not achieved" : `${r.paybackMonths.toFixed(1)} months`,
        },
      ];
    },
    method: [
      "Gross profit = the annual fee × the gross margin.",
      "Operating contribution = gross profit − incremental overhead.",
      "Payback = initial capital ÷ operating contribution, in months.",
    ],
    note: "Not cash payback. Excludes ramp losses, taxes, financing, later working capital changes and the timing of collections.",
  },
  {
    id: "workflow",
    title: "Workflow productivity",
    description: "Model a repeatable correspondence-processing workflow.",
    fields: [
      f("volume", "Annual transactions", 1000, 100000, 1000, 20000, "count"),
      f("before", "Current minutes per transaction", 1, 30, 1, 12, "minutes"),
      f("after", "Minutes per transaction with MLO", 0, 30, 1, 4, "minutes"),
      f("labor", "Loaded hourly labor cost", 20, 100, 5, 45, "dollars"),
      f("tech", "Incremental technology cost per transaction", 0, 5, 0.25, 0.75, "cents"),
    ],
    metrics: (v) => {
      const r = workflow(v as WorkflowInputs);
      return [
        { label: "Current annual cost", value: usd(r.current) },
        { label: "Modeled annual cost", value: usd(r.modeled) },
        { label: "Potential annual savings", value: usd(r.savings) },
        { label: "Potential unit-cost reduction", value: pct(r.reduction) },
      ];
    },
    method: [
      "Current cost = transactions × current minutes ÷ 60 × the hourly labor cost.",
      "Modeled cost = transactions × (MLO minutes ÷ 60 × labor cost + technology cost).",
      "Savings can be negative when the modeled cost is higher.",
    ],
    note: "Hypothetical labor and incremental technology costs only. Realized savings depend on quality, exceptions, utilization and whether released capacity is redeployed or removed.",
  },
  {
    id: "maturity",
    title: "Five-year MSO maturity",
    description: "Compare fee reductions with delivery cost improvement.",
    fields: [
      f("fee", "Year-one annual fee", 0.5, 5, 0.1, 2.3, "millions"),
      f("margin", "Year-one gross margin", 5, 60, 1, 20, "percent"),
      f("feeDecline", "Annual fee reduction", 0, 15, 0.5, 2, "percent"),
      f("costDecline", "Annual delivery cost reduction", 0, 25, 0.5, 8, "percent"),
    ],
    metrics: (v) => {
      const r = maturity(v as MaturityInputs);
      return [
        { label: "Year-five annual fee", value: millions(r.fee) },
        { label: "Year-five delivery cost", value: millions(r.cost) },
        { label: "Year-five gross profit", value: millions(r.grossProfit) },
        { label: "Year-five gross margin", value: pct(r.margin) },
      ];
    },
    method: [
      "Year-five fee = the year-one fee reduced by the annual fee reduction, four times over.",
      "Year-five delivery cost = the year-one delivery cost reduced by the annual cost reduction, four times over.",
      "When delivery cost falls more slowly than fees, the margin narrows.",
    ],
    note: "Assumes constant service volume, with annual reductions compounding over four intervals. This is a sensitivity rather than a forecast, and the cost reductions have not been validated.",
  },
];

export const defaults = (): Record<ScenarioId, Values> =>
  Object.fromEntries(
    scenarios.map((s) => [s.id, Object.fromEntries(s.fields.map((field) => [field.key, field.initial]))]),
  ) as Record<ScenarioId, Values>;

export const labCopy = {
  path: "/investor/scenarios",
  eyebrow: "Illustrative economics",
  title: "Explore Spaarke's operating model.",
  lede: "Adjust hypothetical assumptions in four independent models. These scenarios are not forecasts or investment return projections.",
  reset: "Reset this model",
  method: "How it is calculated",
  independent:
    "Independent sensitivities: changing one model does not change the assumptions in another. No actual member results are represented.",
} as const;
