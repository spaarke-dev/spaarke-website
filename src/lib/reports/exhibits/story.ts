/**
 * The investor story exhibits (owner direction, 2026-12-16): one Firm-MSO by
 * contract year, the portfolio's seasoned against blended margin, and the walk
 * from Firm-MSO contribution to consolidated operating EBITDA.
 *
 * Pure selections of investor-v5 outputs (`metrics.bySize[size].byContractYear`,
 * `metrics.marginByContractYear` and `network.annual`). Two figures the engine
 * does not output are derived here from engine fields of the same plan year and
 * labeled "derived": the margin of seasoned Firm-MSOs (those in their third
 * contract year or later) and the share of revenue from Firm-MSOs in their
 * first contract year. Each is null when its revenue is not positive.
 */
import { millions, num, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { financeFiveYearSummary } from "./finance-five-year-summary";

type R = InvestorV5Outputs;
type Size = "small" | "medium" | "large";

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const CONTRACT_YEARS = ["Contract year 1", "Contract year 2", "Contract year 3", "Contract year 4", "Contract year 5"];
const SIZES: { size: Size; label: string }[] = [
  { size: "small", label: "Small" },
  { size: "medium", label: "Medium" },
  { size: "large", label: "Large" },
];
const AUDIENCES: ExhibitDef<R>["audiences"] = ["investor", "investor-plan", "staff"];
const VARIANTS: ExhibitDef<R>["variants"] = ["card", "exhibit", "interactive", "detailed"];
const ILLUSTRATIVE = "Illustrative scenario, not a forecast or an offer of securities.";
const unique = (xs: string[]) => [...new Set(xs)];
const points = (n: number) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(n).toFixed(1)} percentage points`;

// -------------------------------------------- one Firm-MSO by contract year

/** Every Firm-MSO's margin in contract year `cy` (1 to 5), over the five plan years: an engine output. */
const allFirms = (r: R, cy: number): number | null => r.metrics.marginByContractYear.rows.find((x) => x.contractYear === cy)?.total.margin ?? null;
const sizeRows = (r: R, size: Size) => r.metrics.bySize[size]?.byContractYear ?? null;

/** The last contract year (1 to 5) with a defined all-firm margin; null if none. */
const lastContractYear = (r: R): number | null => {
  for (let cy = 5; cy >= 1; cy--) if (allFirms(r, cy) !== null) return cy;
  return null;
};

const cyMargin1: MetricDef<R> = {
  metricId: "cyMargin1",
  label: "Firm-MSO gross margin, contract year 1",
  unit: "percent",
  period: "year",
  read: (r) => allFirms(r, 1),
  format: pct,
  empty: "Not defined",
};
const cyMarginLast: MetricDef<R> = {
  metricId: "cyMarginLast",
  label: "Firm-MSO gross margin, latest contract year reached",
  unit: "percent",
  period: "year",
  read: (r) => {
    const cy = lastContractYear(r);
    return cy === null ? null : allFirms(r, cy);
  },
  format: pct,
  empty: "Not defined",
};
const cyLast: MetricDef<R> = { metricId: "cyLast", label: "Latest contract year any Firm-MSO reaches within 60 months", unit: "count", period: "year", read: lastContractYear, format: num, empty: "None" };
const cyMarginChange: MetricDef<R> = {
  metricId: "cyMarginChange",
  label: "Gross margin change, contract year 1 to the latest contract year (derived)",
  unit: "percent",
  period: "year",
  read: (r) => {
    const a = cyMargin1.read(r);
    const b = cyMarginLast.read(r);
    return a === null || b === null ? null : b - a;
  },
  format: points,
  empty: "Not defined",
};

function contractYearConclusion(r: R): string {
  const m1 = cyMargin1.read(r);
  const cy = lastContractYear(r);
  const mN = cyMarginLast.read(r);
  if (m1 === null || cy === null || mN === null) return "No Firm-MSO reaches a contract year with revenue in this scenario, so no margin by contract year is defined.";
  if (cy === 1) return `Firm-MSOs earn a ${pct(m1)} gross margin in their first contract year; none reaches a second contract year within 60 months.`;
  const path =
    mN > m1
      ? `Firm-MSO gross margin rises from ${pct(m1)} in the first contract year to ${pct(mN)} in contract year ${cy}`
      : `Firm-MSO gross margin does not rise with contract year: ${pct(m1)} in the first contract year, ${pct(mN)} in contract year ${cy}`;
  const loss = m1 < 0 ? " The first contract year is a gross loss." : "";
  return `${path}, before central cost.${loss} Each Firm-MSO is wholly owned by Spaarke, so its contribution flows to the parent.`;
}

export const msoContractYear: ExhibitDef<R> = {
  exhibitId: "mso.contract-year",
  version: 1,
  engine: "investor-v5",
  title: "One Firm-MSO by contract year",
  question: "How does a Firm-MSO's profit develop from its first contract year to its fifth?",
  conclusion: contractYearConclusion,
  metrics: [cyMargin1, cyMarginLast, cyLast, cyMarginChange],
  periods: CONTRACT_YEARS,
  series: [
    ...SIZES.map((s) => ({
      seriesId: s.size,
      label: `${s.label} Firm-MSO`,
      unit: "percent" as const,
      kind: "line" as const,
      values: (r: R) => (sizeRows(r, s.size) ?? []).map((y) => y.margin).concat([null, null, null, null, null]).slice(0, 5),
    })),
    { seriesId: "all", label: "All Firm-MSOs", unit: "percent", kind: "line", values: (r) => [1, 2, 3, 4, 5].map((cy) => allFirms(r, cy)) },
  ],
  table: {
    columns: CONTRACT_YEARS,
    rows: (r) =>
      SIZES.flatMap((s) => {
        const rows = sizeRows(r, s.size);
        if (!rows) return [];
        type CY = NonNullable<ReturnType<typeof sizeRows>>[number];
        const cells = (pick: (y: CY) => number | null) => rows.map(pick);
        return [
          { label: `${s.label}: fee earned`, cells: cells((y) => y.revenue), unit: "usd-k" as const },
          { label: `${s.label}: delivery cost`, cells: cells((y) => y.delivery), unit: "usd-k" as const },
          { label: `${s.label}: contribution to the parent`, cells: cells((y) => y.gross), unit: "usd-k" as const },
          { label: `${s.label}: gross margin`, cells: cells((y) => y.margin), unit: "percent" as const },
        ];
      }).concat([{ label: "All Firm-MSOs: gross margin", cells: [1, 2, 3, 4, 5].map((cy) => allFirms(r, cy)), unit: "percent" as const }]),
  },
  dependsOn: {
    outputs: ["metrics.bySize.byContractYear", "metrics.marginByContractYear.rows"],
    parameters: ["baseFee", "comparableBaseline", "operatingSavings", "capabilityPremium", "transformationReduction", "transformationMonths", "transformationLead", "ongoingEfficiency", "activationRamp", "launchDelay"],
  },
  methodology:
    "Contract years count from a Firm-MSO's go-live. For each firm size, one Firm-MSO signed in month 1 is followed through its contract years: the fee it earns, its delivery cost and the difference, its contribution, before central cost. The last contract year may be part of a year where the 60 months end. All Firm-MSOs is the margin of every Firm-MSO in the network in that contract year, across the five plan years. Each Firm-MSO is wholly owned by Spaarke; it carries minimal overhead of its own, so its contribution flows to the parent.",
  qualifications: [ILLUSTRATIVE, "Before central cost and launch cost.", "Later contract years depend on the transformation and ongoing efficiency assumptions."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/**
 * Version 2 (owner decision 2026-12-16): the Firm-MSO Profitability headline is the full-scope run-rate margin
 * (mso.unit-economics, mso.maturity). This view is a different metric, the margin on recognized fees of every
 * Firm-MSO in the plan by contract year, so its labels say so and never read as the same gross margin.
 */
export const msoContractYearV2: ExhibitDef<R> = {
  ...msoContractYear,
  version: 2,
  title: "Recognized-fee margin by contract year",
  question: "How does the margin on recognized fees develop from a Firm-MSO's first contract year to its fifth?",
  metrics: [
    { ...cyMargin1, label: "Recognized-fee margin, contract year 1 (every Firm-MSO in the plan)" },
    { ...cyMarginLast, label: "Recognized-fee margin, latest contract year reached (every Firm-MSO in the plan)" },
    cyLast,
    { ...cyMarginChange, label: "Recognized-fee margin change, contract year 1 to the latest contract year (derived)" },
  ],
  table: {
    columns: msoContractYear.table.columns,
    rows: (r) =>
      msoContractYear.table.rows(r).map((row) => ({
        ...row,
        label: row.label.replace(/gross margin$/, "recognized-fee margin"),
      })),
  },
  methodology: `${msoContractYear.methodology} Fees are counted as recognized while scope activates, so this margin differs from the full-scope run-rate gross margin in the Firm-MSO Profitability headline; the two are different metrics and are never combined.`,
};

// ------------------------------------------ seasoned against blended margin

const rowsByCy = (r: R) => r.metrics.marginByContractYear.rows;
/** Revenue and delivery cost of Firm-MSOs in contract year 3 or later, in plan year `y` (0-based): sums of engine fields. */
function seasonedOf(r: R, y: number): number | null {
  let revenue = 0;
  let delivery = 0;
  for (const row of rowsByCy(r)) {
    if (row.contractYear < 3) continue;
    revenue += row.revenue[y] ?? 0;
    delivery += row.delivery[y] ?? 0;
  }
  return revenue > 0 ? ((revenue - delivery) / revenue) * 100 : null;
}
/** Share of plan year `y`'s revenue from Firm-MSOs in their first contract year, in percent (derived). */
function firstYearShareOf(r: R, y: number): number | null {
  const total = r.network.annual[y].revenue;
  const first = rowsByCy(r).find((x) => x.contractYear === 1)?.revenue[y] ?? 0;
  return total > 0 ? (first / total) * 100 : null;
}
const seasonedSeries = (r: R) => YEARS.map((_, y) => seasonedOf(r, y));
const firstYearSeries = (r: R) => YEARS.map((_, y) => firstYearShareOf(r, y));

const blended5: MetricDef<R> = { metricId: "blended5", label: "Year 5 network delivery margin (blended)", unit: "percent", period: "year", read: (r) => r.network.annual[4].margin ?? null, format: pct, empty: "Not defined" };
const seasoned5: MetricDef<R> = { metricId: "seasoned5", label: "Year 5 margin of seasoned Firm-MSOs, contract year 3 or later (derived)", unit: "percent", period: "year", read: (r) => seasonedOf(r, 4), format: pct, empty: "None seasoned" };
const firstYearShare5: MetricDef<R> = { metricId: "firstYearShare5", label: "Share of Year 5 revenue from Firm-MSOs in their first contract year (derived)", unit: "percent", period: "year", read: (r) => firstYearShareOf(r, 4), format: pct, empty: "Not defined" };

function seasonedConclusion(r: R): string {
  const b = blended5.read(r);
  const s = seasoned5.read(r);
  const f = firstYearShare5.read(r);
  if (b === null) return "The network earns no revenue in Year 5, so no blended margin is defined.";
  if (s === null) return `The Year 5 network delivery margin is ${pct(b)}; no Firm-MSO reaches its third contract year within five years, so there is no seasoned margin to compare.`;
  if (s <= b) return `Seasoned Firm-MSOs earn ${pct(s)} in Year 5, not above the blended ${pct(b)}: newer Firm-MSOs do not hold the network margin down in this scenario.`;
  return `Seasoned Firm-MSOs, in their third contract year or later, earn ${pct(s)} in Year 5 against a blended ${pct(b)}. The network margin sits below a seasoned Firm-MSO's because ${f === null ? "much" : pct(f)} of Year 5 revenue still comes from Firm-MSOs in their first contract year; it rises as those Firm-MSOs mature.`;
}

export const scaleSeasonedMargin: ExhibitDef<R> = {
  exhibitId: "scale.seasoned-margin",
  version: 1,
  engine: "investor-v5",
  title: "Seasoned against blended margin",
  question: "Why is the network margin below a mature Firm-MSO's, and where does it go as the network matures?",
  conclusion: seasonedConclusion,
  metrics: [blended5, seasoned5, firstYearShare5],
  periods: YEARS,
  series: [
    { seriesId: "blended", label: "Network delivery margin (blended)", unit: "percent", kind: "line", values: (r) => r.network.annual.map((y) => y.margin ?? null) },
    { seriesId: "seasoned", label: "Seasoned Firm-MSOs, contract year 3+ (derived)", unit: "percent", kind: "line", values: seasonedSeries },
    { seriesId: "firstYearShare", label: "Revenue from first-contract-year Firm-MSOs, share (derived)", unit: "percent", kind: "line", values: firstYearSeries },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      ...rowsByCy(r).map((row) => ({ label: `Revenue, Firm-MSOs in contract year ${row.contractYear}`, cells: row.revenue, unit: "usd" as const })),
      { label: "Network delivery margin (blended)", cells: r.network.annual.map((y) => y.margin ?? null), unit: "percent" as const },
      { label: "Seasoned Firm-MSOs' margin, contract year 3+ (derived)", cells: seasonedSeries(r), unit: "percent" as const },
      { label: "Share of revenue from first-contract-year Firm-MSOs (derived)", cells: firstYearSeries(r), unit: "percent" as const },
    ],
  },
  dependsOn: {
    outputs: ["metrics.marginByContractYear.rows", "network.annual.revenue", "network.annual.margin"],
    parameters: unique([...msoContractYear.dependsOn.parameters, "launches1", "launches2", "launches3", "launches4", "launches5"]),
  },
  methodology:
    "The blended margin is the network's delivery margin for the plan year, an engine output: every Firm-MSO's fees less delivery cost, over those fees. Seasoned Firm-MSOs are those in their third contract year or later; their margin is derived here from the engine's revenue and delivery cost by contract year for the same plan year. The first-contract-year share is derived as that year's revenue from Firm-MSOs in their first contract year over the network's revenue.",
  qualifications: [ILLUSTRATIVE, "Before central cost.", "Derived figures are not defined in a year without the revenue they divide by."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

// ------------------------------------- contribution to consolidated EBITDA

const annual = (r: R) => r.network.annual;
const contribution5: MetricDef<R> = { metricId: "contribution5", label: "Year 5 Firm-MSO contribution", unit: "usd", period: "year", read: (r) => annual(r)[4].gross, format: millions };
const central5: MetricDef<R> = { metricId: "central5", label: "Year 5 central SG&A", unit: "usd", period: "year", read: (r) => annual(r)[4].central, format: millions };
const launch5: MetricDef<R> = { metricId: "launch5", label: "Year 5 launch cost", unit: "usd", period: "year", read: (r) => annual(r)[4].launchExpense, format: millions };
const ebitda5 = financeFiveYearSummary.metrics.find((m) => m.metricId === "ebitda5") as MetricDef<R>;
const centralShare = (y: { central: number; revenue: number }) => (y.revenue > 0 ? (y.central / y.revenue) * 100 : null);
const centralShare5: MetricDef<R> = { metricId: "centralShare5", label: "Year 5 central SG&A as a share of revenue (derived)", unit: "percent", period: "year", read: (r) => centralShare(annual(r)[4]), format: pct, empty: "Not defined" };

function bridgeConclusion(r: R): string {
  const a = annual(r);
  const y5 = a[4];
  const covers = a.findIndex((y) => y.gross > y.central + y.launchExpense);
  const turn =
    covers < 0
      ? "Firm-MSO contribution does not cover central SG&A and launch cost in any of the five years."
      : covers === 0
        ? "Firm-MSO contribution covers central SG&A and launch cost from Year 1."
        : `Firm-MSO contribution covers central SG&A and launch cost from Year ${covers + 1}.`;
  const share = centralShare5.read(r);
  // Engine 05.19: bad debt, when entered, is a further deduction before operating EBITDA.
  const bad = r.network.financials.entered.badDebt ? `, launch cost of ${millions(y5.launchExpense)} and bad debt of ${millions(y5.badDebt)}` : ` and launch cost of ${millions(y5.launchExpense)}`;
  return `${turn} In Year 5, contribution of ${millions(y5.gross)} less central SG&A of ${millions(y5.central)}${share === null ? "" : ` (${pct(share)} of revenue)`}${bad} gives operating EBITDA of ${millions(y5.ebitda)}.`;
}

export const financeContributionBridge: ExhibitDef<R> = {
  exhibitId: "finance.contribution-bridge",
  version: 1,
  engine: "investor-v5",
  title: "From Firm-MSO contribution to operating EBITDA",
  question: "How does the Firm-MSOs' contribution become Spaarke's consolidated operating EBITDA?",
  conclusion: bridgeConclusion,
  metrics: [contribution5, central5, launch5, ebitda5, centralShare5],
  periods: YEARS,
  series: [
    { seriesId: "contribution", label: "Firm-MSO contribution", unit: "usd", kind: "bar", values: (r) => annual(r).map((y) => y.gross) },
    // Deductions are drawn below zero; the values are the engine's costs with the sign of a deduction.
    { seriesId: "central", label: "Less central SG&A", unit: "usd", kind: "bar", values: (r) => annual(r).map((y) => -y.central) },
    { seriesId: "launch", label: "Less launch cost", unit: "usd", kind: "bar", values: (r) => annual(r).map((y) => -y.launchExpense) },
    { seriesId: "ebitda", label: "Operating EBITDA", unit: "usd", kind: "bar", values: (r) => annual(r).map((y) => y.ebitda) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Recognized revenue", cells: annual(r).map((y) => y.revenue), unit: "usd" },
      { label: "Firm-MSO delivery cost", cells: annual(r).map((y) => y.delivery), unit: "usd" },
      { label: "Firm-MSO contribution", cells: annual(r).map((y) => y.gross), unit: "usd" },
      { label: "Central SG&A", cells: annual(r).map((y) => y.central), unit: "usd" },
      { label: "Launch cost", cells: annual(r).map((y) => y.launchExpense), unit: "usd" },
      // Engine 05.19: bad debt is deducted before operating EBITDA when the scenario enters it.
      ...(r.network.financials.entered.badDebt ? [{ label: "Bad debt", cells: annual(r).map((y) => y.badDebt), unit: "usd" as const }] : []),
      { label: "Operating EBITDA, before capex and tax", cells: annual(r).map((y) => y.ebitda), unit: "usd" },
      { label: "Central SG&A, share of revenue (derived)", cells: annual(r).map(centralShare), unit: "percent" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.revenue", "network.annual.delivery", "network.annual.gross", "network.annual.central", "network.annual.launchExpense", "network.annual.ebitda"],
    parameters: unique([...financeFiveYearSummary.dependsOn.parameters, "capacityMode", "centralRevenueShare", "centralShareDecline"]),
  },
  methodology:
    "Each Firm-MSO is wholly owned by Spaarke and carries minimal overhead of its own, so its contribution (fees less delivery cost) flows to the parent. The parent deducts central SG&A once and the cost of launching new Firm-MSOs; what remains is consolidated operating EBITDA, before capex and tax. Every line is an engine output for the year; the central share of revenue is derived.",
  qualifications: [ILLUSTRATIVE, "Operating EBITDA, before capex and tax; not audited statements."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};
