/**
 * Exhibit `capital.funding-summary` (BP-03 task 032, report R5).
 *
 * Whether the scenario's funding is enough: the funding event (fixed seed or
 * auto-sized raise, per the funding mode), the cash trough, the first month
 * below zero, any further funding needed, breaches of the minimum balance
 * and the first sustained positive month. Per decision M8 the auto-sized
 * 24-month raise is the headline with the 60-month requirement beside it,
 * and the reserve is shown through the minimum balance.
 *
 * Pure selection of investor-v5 `network().funding`.
 */
import { millions, num } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "network">;
type F = InvestorV5Outputs["network"]["funding"];

const monthText = (m: number | null, none: string) => (m === null ? none : `Month ${m}`);
const fixed = (f: F) => f.mode === "fixedSeed";

const raise: MetricDef<R> = { metricId: "raise", label: "Auto-sized 24-month raise", unit: "usd", period: "point", read: (r) => r.network.funding.autoRaise24, format: millions };
const raise60: MetricDef<R> = { metricId: "raise60", label: "60-month funding requirement: operating need, any reserve and minimum cash", unit: "usd", period: "point", read: (r) => r.network.funding.autoRaise60, format: millions };
const seed: MetricDef<R> = { metricId: "seed", label: "Fixed seed in the scenario", unit: "usd", period: "point", read: (r) => (fixed(r.network.funding) ? r.network.funding.seedAmount : null), format: millions };
const trough: MetricDef<R> = { metricId: "trough", label: "Lowest cash balance with the chosen funding", unit: "usd", period: "point", read: (r) => r.network.funding.troughCash, format: millions };
const gap: MetricDef<R> = { metricId: "gapToZero", label: "Further funding needed to stay above zero", unit: "usd", period: "point", read: (r) => r.network.funding.gapToZero, format: millions };
const sustained: MetricDef<R> = { metricId: "sustainedMonth", label: "First month operating cash flow stays positive", unit: "count", period: "month", read: (r) => r.network.funding.firstSustainedPositiveMonth, format: (n) => `Month ${num(n)}` };

const PERIODS = ["Peak cash need, 24 months", "Peak cash need, 60 months", "Auto-sized raise", "60-month requirement", "Lowest cash balance"];

function conclusion(r: R): string {
  const f = r.network.funding;
  const funding = fixed(f) ? `the seed of ${millions(f.seedAmount)} in month ${f.seedMonth}` : `the auto-sized raise of ${millions(f.autoRaise24)} in month 1`;
  const turn =
    f.firstSustainedPositiveMonth === null
      ? " Operating cash flow does not stay positive within 60 months."
      : ` Operating cash flow stays positive from month ${f.firstSustainedPositiveMonth}.`;
  if (f.firstBreachMonth !== null) {
    return `Shortfall: with ${funding}, cash goes below zero in month ${f.firstBreachMonth} and reaches ${millions(f.troughCash)} in month ${f.troughMonth}. A further ${millions(f.gapToZero)} would be needed to stay above zero.${turn}`;
  }
  if (f.minimumBreaches > 0) {
    return `Reserve breach: with ${funding}, cash stays above zero but is below the minimum balance in ${num(f.minimumBreaches)} months; a further ${millions(f.gapToMinimum)} would hold the minimum. The lowest balance is ${millions(f.troughCash)}, in month ${f.troughMonth}.${turn}`;
  }
  return `With ${funding}, cash stays above zero and above the minimum balance for 60 months; the lowest balance is ${millions(f.troughCash)}, in month ${f.troughMonth}.${turn}`;
}

export const capitalFundingSummary: ExhibitDef<R> = {
  exhibitId: "capital.funding-summary",
  version: 1,
  engine: "investor-v5",
  title: "Funding summary",
  question: "Is the scenario's funding enough, and when does cash turn sustainably positive?",
  conclusion,
  metrics: [raise, raise60, seed, trough, gap, sustained],
  periods: PERIODS,
  series: [
    {
      seriesId: "funding",
      label: "Funding measures",
      unit: "usd",
      kind: "bar",
      values: (r) => [r.network.funding.peak24, r.network.funding.peak60, r.network.funding.autoRaise24, r.network.funding.autoRaise60, r.network.funding.troughCash],
    },
  ],
  table: {
    columns: ["Measure", "Value"],
    rows: (r) => {
      const f = r.network.funding;
      return [
        { label: "Funding", cells: [fixed(f) ? "Fixed seed" : "Auto-sized raise"], unit: "text" },
        fixed(f)
          ? { label: `Seed in month ${f.seedMonth}`, cells: [f.seedAmount], unit: "usd" }
          : { label: "Auto-sized raise in month 1", cells: [f.autoRaise24], unit: "usd" },
        { label: fixed(f) ? "Auto-sized raise, for comparison: 24-month peak, any reserve and minimum cash, less opening cash" : "Auto-sized raise: 24-month peak, any reserve and minimum cash, less opening cash", cells: [f.autoRaise24], unit: "usd" },
        { label: "60-month requirement: 60-month peak, any reserve and minimum cash, less opening cash", cells: [f.autoRaise60], unit: "usd" },
        { label: "Lowest cash balance", cells: [f.troughCash], unit: "usd" },
        { label: "Month of the lowest cash balance", cells: [monthText(f.troughMonth, "None")], unit: "text" },
        { label: "First month below zero", cells: [monthText(f.firstBreachMonth, "None")], unit: "text" },
        { label: "Further funding needed to stay above zero", cells: [f.gapToZero], unit: "usd" },
        { label: "Further funding to hold the minimum balance", cells: [f.gapToMinimum], unit: "usd" },
        { label: "Months below the minimum balance", cells: [f.minimumBreaches], unit: "count" },
        { label: "First month operating cash flow stays positive", cells: [monthText(f.firstSustainedPositiveMonth, "Not within 60 months")], unit: "text" },
      ];
    },
  },
  dependsOn: {
    outputs: [
      "network.funding.mode",
      "network.funding.seedAmount",
      "network.funding.seedMonth",
      "network.funding.autoRaise24",
      "network.funding.autoRaise60",
      "network.funding.peak24",
      "network.funding.peak60",
      "network.funding.troughCash",
      "network.funding.troughMonth",
      "network.funding.firstBreachMonth",
      "network.funding.gapToZero",
      "network.funding.gapToMinimum",
      "network.funding.minimumBreaches",
      "network.funding.firstSustainedPositiveMonth",
    ],
    parameters: ["fundingMode", "seedAmount", "seedMonth", "openingCash", "minimumLiquidity", "reserve", "launchExpense", "otherWorkingCapital", "collectionLag", "direct1", "direct2", "launches1", "launches2", "launches3", "launches4", "launches5"],
  },
  methodology:
    "Cash follows the scenario's funding events; no deficit is covered by financing that is not in the scenario. The auto-sized raise is the 24-month peak cash need plus the reserve, less opening cash, received in month 1; the 60-month requirement sits beside it. The reserve is a cushion on the peak need, not spending. The minimum balance is the scenario's minimum-liquidity input. The first sustained positive month is the first month from which operating cash flow stays at or above zero through month 60; nothing is asserted beyond month 60.",
  qualifications: ["Illustrative scenario, not a forecast.", "Not funding advice and not the terms of any raise.", "Through month 60 only."],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

const needed: MetricDef<R> = {
  metricId: "needed60",
  label: "Capital needed through month 60, before reserve",
  unit: "usd",
  period: "point",
  read: (r) => r.network.funding.fundingToSustainability ?? null,
  format: millions,
};

/**
 * Version 2 (the investor story, 2026-12-16): the capital the plan needs
 * through month 60 leads, set against the funding in the scenario, with the
 * lowest cash balance and the month cash flow turns positive. Version 1 stays
 * registered so old releases re-render identically.
 */
export const capitalFundingSummaryV2: ExhibitDef<R> = {
  ...capitalFundingSummary,
  version: 2,
  conclusion: (r) => {
    const f = r.network.funding;
    const funding = fixed(f) ? f.seedAmount : f.autoRaise24;
    const n = f.fundingToSustainability;
    if (n === undefined) return conclusion(r);
    const need = `The plan needs ${millions(n)} of capital through month 60, before any reserve`;
    const against =
      n <= funding
        ? `; the ${fixed(f) ? "seed" : "raise"} of ${millions(funding)} covers it, and cash never falls below ${millions(f.troughCash)}.`
        : `, more than the ${fixed(f) ? "seed" : "raise"} of ${millions(funding)}.`;
    return `${need}${against} ${conclusion(r)}`;
  },
  metrics: [needed, seed, trough, sustained, raise60, raise, gap],
  table: {
    ...capitalFundingSummary.table,
    rows: (r) => [{ label: needed.label, cells: [r.network.funding.fundingToSustainability ?? null], unit: "usd" as const }, ...capitalFundingSummary.table.rows(r)],
  },
  dependsOn: { ...capitalFundingSummary.dependsOn, outputs: [...new Set([...capitalFundingSummary.dependsOn.outputs, "network.funding.fundingToSustainability"])] },
};
