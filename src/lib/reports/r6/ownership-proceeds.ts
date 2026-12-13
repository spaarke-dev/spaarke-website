/**
 * Exhibit `investment.ownership-proceeds` (BP-03 task 071, report R6). STAFF
 * ONLY until decision M6 releases R6; loaded only through
 * src/lib/reports/staff-exhibits.ts.
 *
 * The ownership and proceeds bridge: SAFE ownership at the cap (or the
 * discounted round), each dilution step to exit, then proceeds, MOIC and
 * simple IRR across the multiples for the scenario and any downside. Pure
 * selection of `investment()` outputs. Zero proceeds are stated plainly as a
 * total loss.
 */
import type { ExhibitDef, MetricDef } from "../types";
import {
  downsideRow,
  irrText,
  LEVELS,
  millions,
  moicText,
  PERIODS,
  R6_AUDIENCES,
  R6_DEPENDS,
  R6_ENGINE,
  R6_QUALIFICATIONS,
  R6_VARIANTS,
  scenarioRow,
  share,
  zeroLevels,
  type R,
} from "./common";

const mid = (r: R) => scenarioRow(r)[1];

const atConversion: MetricDef<R> = { metricId: "ownershipAtConversion", label: "SAFE ownership at conversion", unit: "percent", period: "point", read: (r) => r.ownership.atConversion, format: share, analysis: true };
const postDilution: MetricDef<R> = { metricId: "ownershipAtExit", label: "Ownership at exit, after dilution", unit: "percent", period: "point", read: (r) => r.ownership.postDilution, format: share, analysis: true };
const proceedsMid: MetricDef<R> = { metricId: "proceedsMid", label: "Proceeds at the mid multiple", unit: "usd", period: "point", read: (r) => mid(r).proceeds, format: millions, analysis: true };
const moicMid: MetricDef<R> = { metricId: "moicMid", label: "MOIC at the mid multiple", unit: "multiple", period: "point", read: (r) => mid(r).moic, format: moicText, analysis: true };
const irrMid: MetricDef<R> = { metricId: "irrMid", label: "Simple IRR at the mid multiple", unit: "percent", period: "point", read: (r) => mid(r).irr, format: irrText, analysis: true };

function conversionText(r: R): string {
  const o = r.ownership;
  const basis = o.conversionBasis === "cap" ? `at the ${o.capBasis === "postMoney" ? "post-money" : "pre-money"} cap` : "at the discounted round price (below the cap)";
  const later = r.inputs.laterRoundDilution.length;
  const steps = [r.inputs.optionPoolIncrease > 0 ? "the option pool increase" : null, later > 0 ? `${later} later round${later === 1 ? "" : "s"}` : null].filter(Boolean).join(" and ");
  return `A SAFE of ${millions(r.inputs.safeAmount)} converts to ${share(o.atConversion)} ${basis}${steps ? ` and is diluted to ${share(o.postDilution)} at exit by ${steps}` : `, ${share(o.postDilution)} at exit`}.`;
}

function caseSentence(r: R, cells: R["matrix"][number]): string {
  const name = cells[0].caseLabel;
  const [lo, md, hi] = cells;
  if (hi.proceeds <= 0) {
    return `${name}: total loss. Equity value is zero at every multiple, so proceeds are zero, MOIC is 0.00x and IRR is -100.0%; the full ${millions(r.inputs.safeAmount)} is lost.`;
  }
  const zero = zeroLevels(cells);
  const loss = zero ? ` At the ${zero} multiple${zero.includes(" and ") ? "s" : ""} proceeds are zero, a total loss.` : "";
  return `${name}: at the mid multiple, proceeds are ${millions(md.proceeds)}, a MOIC of ${moicText(md.moic)} and a simple IRR of ${irrText(md.irr)} over ${r.inputs.exitYears} years (proceeds ${millions(lo.proceeds)} to ${millions(hi.proceeds)} from low to high).${loss}`;
}

function conclusion(r: R): string {
  const parts = [conversionText(r), caseSentence(r, scenarioRow(r))];
  const down = downsideRow(r);
  if (down) parts.push(caseSentence(r, down));
  return parts.join(" ");
}

const caseRows = (cells: R["matrix"][number]) => {
  const name = cells[0].caseLabel;
  return [
    { label: `${name}: equity value`, cells: cells.map((c) => c.equityValue), unit: "usd" as const },
    { label: `${name}: proceeds`, cells: cells.map((c) => c.proceeds), unit: "usd" as const },
    { label: `${name}: MOIC`, cells: cells.map((c) => moicText(c.moic)), unit: "text" as const },
    { label: `${name}: simple IRR`, cells: cells.map((c) => irrText(c.irr)), unit: "text" as const },
  ];
};

export const investmentOwnershipProceeds: ExhibitDef<R> = {
  exhibitId: "investment.ownership-proceeds",
  version: 1,
  engine: R6_ENGINE,
  title: "Ownership and proceeds bridge",
  question: "What share would a SAFE hold at exit, and what could it return across the multiples?",
  conclusion,
  metrics: [atConversion, postDilution, proceedsMid, moicMid, irrMid],
  periods: PERIODS,
  series: [
    { seriesId: "proceedsScenario", label: "Proceeds, scenario", unit: "usd", kind: "bar", values: (r) => scenarioRow(r).map((c) => c.proceeds) },
    { seriesId: "proceedsDownside", label: "Proceeds, downside", unit: "usd", kind: "bar", values: (r) => downsideRow(r)?.map((c) => c.proceeds) ?? LEVELS.map(() => null) },
  ],
  table: {
    columns: ["Measure", ...PERIODS],
    rows: (r) => {
      const o = r.ownership;
      return [
        { label: "SAFE amount", cells: [r.inputs.safeAmount], unit: "usd" as const },
        { label: `Valuation cap (${o.capBasis === "postMoney" ? "post-money" : "pre-money"})`, cells: [r.inputs.valuationCap], unit: "usd" as const },
        { label: "Ownership at the cap", cells: [share(o.atCap)], unit: "text" as const },
        { label: "Ownership at the discounted round price", cells: [o.withDiscount === null ? "Not applicable" : share(o.withDiscount)], unit: "text" as const },
        { label: "Ownership at conversion", cells: [share(o.atConversion)], unit: "text" as const },
        ...o.steps.map((s) => ({ label: `After ${s.label.toLowerCase()} (${share(s.issuance)} issued)`, cells: [share(s.after)], unit: "text" as const })),
        { label: "Ownership at exit", cells: [share(o.postDilution)], unit: "text" as const },
        { label: "Years to exit", cells: [r.inputs.exitYears], unit: "count" as const },
        ...r.matrix.flatMap(caseRows),
      ];
    },
  },
  dependsOn: R6_DEPENDS,
  methodology:
    "Ownership at the cap is the SAFE amount over the cap on a post-money basis, or over the cap plus the amount on a pre-money basis; with a priced round and a discount, conversion uses the lower of the cap and the discounted round valuation. Each later issuance (the option pool increase, then each later round) dilutes ownership by its share of post-issuance equity. Proceeds are ownership at exit times equity value from the valuation matrix; MOIC is proceeds over the SAFE amount; simple IRR is MOIC raised to one over the years to exit, less one, for a single exit cash flow. Zero proceeds are a total loss: MOIC 0.00x and IRR -100.0%.",
  qualifications: R6_QUALIFICATIONS,
  variants: R6_VARIANTS,
  audiences: R6_AUDIENCES,
  status: "draft",
};
