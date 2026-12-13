/**
 * Exhibit `investment.valuation-matrix` (BP-03 task 071, report R6). STAFF
 * ONLY until decision M6 releases R6; loaded only through
 * src/lib/reports/staff-exhibits.ts.
 *
 * Enterprise value and equity value across the low, mid and high multiples,
 * for the scenario and, when the source has one, a downside case. Pure
 * selection of `investment()` outputs; the floor rule and net debt come from
 * the module.
 */
import { EV_FLOOR_RULE } from "@/lib/scenario/investment";
import type { ExhibitDef, MetricDef } from "../types";
import { downsideRow, LEVELS, millions, multipleText, PERIODS, R6_AUDIENCES, R6_DEPENDS, R6_ENGINE, R6_QUALIFICATIONS, R6_VARIANTS, scenarioRow, type R } from "./common";

const mid = (r: R) => scenarioRow(r)[1];

const ebitda: MetricDef<R> = { metricId: "ebitda", label: "Year 5 operating EBITDA, scenario", unit: "usd", period: "year", read: (r) => mid(r).ebitda, format: millions, analysis: true };
const evMid: MetricDef<R> = { metricId: "evMid", label: "Enterprise value at the mid multiple", unit: "usd", period: "point", read: (r) => mid(r).enterpriseValue, format: millions, analysis: true };
const equityMid: MetricDef<R> = { metricId: "equityMid", label: "Equity value at the mid multiple", unit: "usd", period: "point", read: (r) => mid(r).equityValue, format: millions, analysis: true };
const equityDownMid: MetricDef<R> = {
  metricId: "equityDownsideMid",
  label: "Equity value at the mid multiple, downside",
  unit: "usd",
  period: "point",
  read: (r) => downsideRow(r)?.[1].equityValue ?? null,
  format: millions,
  analysis: true,
  empty: "No downside case",
};

function caseSentence(cells: R["matrix"][number], name: string): string {
  const [lo, md, hi] = cells;
  if (md.evFloored) {
    const equity = md.equityValue > 0 ? `equity value is ${millions(md.equityValue)}, net cash only` : "equity value is zero";
    return `${name}: Year 5 operating EBITDA is ${millions(md.ebitda)}, at or below zero, so enterprise value is floored at zero at every multiple and ${equity}.`;
  }
  const equity =
    hi.equityValue <= 0
      ? "equity value is zero at every multiple, because net debt exceeds enterprise value"
      : `equity value is ${millions(md.equityValue)} (${millions(lo.equityValue)} to ${millions(hi.equityValue)})`;
  return `${name}: Year 5 operating EBITDA of ${millions(md.ebitda)} at the mid multiple of ${multipleText(md.multiple)} gives an illustrative enterprise value of ${millions(md.enterpriseValue)} (${millions(lo.enterpriseValue)} to ${millions(hi.enterpriseValue)} across ${multipleText(lo.multiple)} to ${multipleText(hi.multiple)}); ${equity}.`;
}

function conclusion(r: R): string {
  const parts = [caseSentence(scenarioRow(r), r.matrix[0][0].caseLabel)];
  const down = downsideRow(r);
  if (down) parts.push(caseSentence(down, down[0].caseLabel));
  return parts.join(" ");
}

const rowsFor = (cells: R["matrix"][number]) => {
  const name = cells[0].caseLabel;
  return [
    { label: `${name}: multiple`, cells: cells.map((c) => c.multiple), unit: "multiple" as const },
    { label: `${name}: Year 5 operating EBITDA`, cells: cells.map((c) => c.ebitda), unit: "usd" as const },
    { label: `${name}: enterprise value${cells[0].evFloored ? " (floored at zero)" : ""}`, cells: cells.map((c) => c.enterpriseValue), unit: "usd" as const },
    { label: `${name}: net debt (negative is net cash)`, cells: cells.map((c) => c.netDebt), unit: "usd" as const },
    { label: `${name}: equity value`, cells: cells.map((c) => c.equityValue), unit: "usd" as const },
  ];
};

export const investmentValuationMatrix: ExhibitDef<R> = {
  exhibitId: "investment.valuation-matrix",
  version: 1,
  engine: R6_ENGINE,
  title: "Valuation matrix",
  question: "What could the enterprise and its equity be worth across a range of multiples?",
  conclusion,
  metrics: [ebitda, evMid, equityMid, equityDownMid],
  periods: PERIODS,
  series: [
    { seriesId: "evScenario", label: "Enterprise value, scenario", unit: "usd", kind: "bar", values: (r) => scenarioRow(r).map((c) => c.enterpriseValue) },
    { seriesId: "evDownside", label: "Enterprise value, downside", unit: "usd", kind: "bar", values: (r) => downsideRow(r)?.map((c) => c.enterpriseValue) ?? LEVELS.map(() => null) },
    { seriesId: "equityScenario", label: "Equity value, scenario", unit: "usd", kind: "line", values: (r) => scenarioRow(r).map((c) => c.equityValue) },
  ],
  table: {
    columns: ["Case and measure", ...PERIODS],
    rows: (r) => r.matrix.flatMap(rowsFor),
  },
  dependsOn: R6_DEPENDS,
  methodology: `Enterprise value is Year 5 operating EBITDA (before capex and tax) times an analytical multiple, low, mid and high. ${EV_FLOOR_RULE} Equity value is enterprise value less net debt, never below zero; net debt follows the stated treatment, and with the model treatment Year 5 closing cash is net cash. The downside case is a second run of the same engine with weaker assumptions.`,
  qualifications: R6_QUALIFICATIONS,
  variants: R6_VARIANTS,
  audiences: R6_AUDIENCES,
  status: "draft",
};
