/**
 * Exhibit `capital.tornado` (BP-03 task 032, report R5).
 *
 * The standard downside cases ranked by how far each moves the required
 * capital (the change in the auto-sized 24-month raise against the
 * scenario), plus the combined downside that applies every case at once on
 * the same funding events.
 *
 * Pure selection of investor-v5 05.03 `tornado`; the engine does the ranking.
 * Periods are rank positions because the ranking changes with the scenario;
 * the table names each case.
 */
import { millions } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = Pick<InvestorV5Outputs, "tornado">;

/** The engine's eight standard cases, then the combined downside. */
const CASES = 8;
const PERIODS = [...Array.from({ length: CASES }, (_, i) => `Rank ${i + 1}`), "Combined downside"];

const monthText = (m: number | null) => (m === null ? "None" : `Month ${m}`);
const moves = (delta: number) => (delta >= 0 ? `raises the required capital by ${millions(delta)}` : `lowers the required capital by ${millions(-delta)}`);

const largest: MetricDef<R> = { metricId: "largestDelta", label: "Change in required capital, largest single case", unit: "usd", period: "point", read: (r) => r.tornado.ranked[0]?.autoRaiseDelta ?? null, format: millions };
const combinedDelta: MetricDef<R> = { metricId: "combinedDelta", label: "Change in required capital, combined downside", unit: "usd", period: "point", read: (r) => r.tornado.combined.autoRaiseDelta, format: millions };
const combinedTrough: MetricDef<R> = { metricId: "combinedTrough", label: "Lowest cash balance, combined downside", unit: "usd", period: "point", read: (r) => r.tornado.combined.troughCash, format: millions };

function conclusion(r: R): string {
  const t = r.tornado;
  const top = t.ranked[0];
  const c = t.combined;
  const lead = top ? `${top.label} moves the requirement most: it ${moves(top.autoRaiseDelta)}. ` : "";
  const all = `Every case together ${moves(c.autoRaiseDelta)}`;
  const breach =
    c.firstBreachMonth !== null
      ? `, and with the scenario's funding cash goes below zero in month ${c.firstBreachMonth}, reaching ${millions(c.troughCash)}.`
      : `; with the scenario's funding, cash stays above zero, at ${millions(c.troughCash)} at its lowest.`;
  const singles = t.ranked.filter((x) => x.firstBreachMonth !== null).map((x) => x.label);
  const single = singles.length ? ` On its own, cash goes below zero under: ${singles.join("; ")}.` : "";
  return lead + all + breach + single;
}

const cases = (r: R) => [...r.tornado.ranked, r.tornado.combined];

/** Version 1: ranked by the change in the 24-month auto-sized raise. Kept so old releases re-render identically. */
export const capitalTornadoV1: ExhibitDef<R> = {
  exhibitId: "capital.tornado",
  version: 1,
  engine: "investor-v5",
  title: "What moves the capital requirement",
  question: "Which assumptions move the required capital most, and what if they all go wrong together?",
  conclusion,
  metrics: [largest, combinedDelta, combinedTrough],
  periods: PERIODS,
  series: [{ seriesId: "autoRaiseDelta", label: "Change in required capital", unit: "usd", kind: "bar", values: (r) => cases(r).map((x) => x.autoRaiseDelta) }],
  table: {
    columns: ["Case", "Change in required capital", "Auto-sized raise", "Lowest cash", "First month below zero"],
    rows: (r) => [
      ...r.tornado.ranked.map((x) => ({ label: `${x.rank}. ${x.label}`, cells: [x.autoRaiseDelta, x.autoRaise24, x.troughCash, monthText(x.firstBreachMonth)], unit: "usd" as const })),
      { label: r.tornado.combined.label, cells: [r.tornado.combined.autoRaiseDelta, r.tornado.combined.autoRaise24, r.tornado.combined.troughCash, monthText(r.tornado.combined.firstBreachMonth)], unit: "usd" as const },
    ],
  },
  dependsOn: {
    outputs: [
      "tornado.ranked.label",
      "tornado.ranked.rank",
      "tornado.ranked.autoRaiseDelta",
      "tornado.ranked.autoRaise24",
      "tornado.ranked.troughCash",
      "tornado.ranked.firstBreachMonth",
      "tornado.combined.label",
      "tornado.combined.autoRaiseDelta",
      "tornado.combined.autoRaise24",
      "tornado.combined.troughCash",
      "tornado.combined.firstBreachMonth",
    ],
    parameters: [
      "pricingBasis",
      "priceAdjustment",
      "costPersonnel",
      "costTechnology",
      "collectionLag",
      "launchDelay",
      "activationRamp",
      "direct1",
      "direct2",
      "launchExpense",
      "readinessLag",
      "fundingMode",
      "seedAmount",
      "seedMonth",
      "openingCash",
      "reserve",
    ],
  },
  methodology:
    "Each case moves one assumption from the scenario and holds the rest: price at the comparable baseline, staffing and AI cost +15%, collection lag +1 month, launch delay +3 months, activation ramp +3 months, central direct budget +15%, launch expense +$100K and readiness delayed 6 months. Cases are ranked by the absolute change in the auto-sized 24-month raise against the scenario; ties keep the case order. The combined downside applies every case at once. With a fixed seed, every case keeps the same seed in the same month.",
  qualifications: ["Sensitivities, not probabilities or a recommendation.", "Not funding advice and not the terms of any raise.", "Through month 60 only."],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/**
 * Version 2 (model review 2026-12-15, F2): ranked by the change in the
 * 60-month funding need (peak cash need less opening cash), which captures a
 * cash low after month 24 that the 24-month raise missed. Under the three
 * levers the price, delivery cost and readiness cases move the inputs the
 * levers read, and every case applies to each firm size's own terms.
 * Version 1 stays registered so old releases re-render identically.
 */
const movesNeed = (delta: number) => delta >= 0 ? `raises the 60-month funding need by ${millions(delta)}` : `lowers the 60-month funding need by ${millions(-delta)}`;

function conclusionV2(r: R): string {
  const t = r.tornado;
  const top = t.ranked[0];
  const c = t.combined;
  const lead = top ? `${top.label} moves the requirement most: it ${movesNeed(top.needDelta)}. ` : "";
  const all = `Every case together ${movesNeed(c.needDelta)}`;
  const breach =
    c.firstBreachMonth !== null
      ? `, and with the scenario's funding cash goes below zero in month ${c.firstBreachMonth}, reaching ${millions(c.troughCash)}.`
      : `; with the scenario's funding, cash stays above zero, at ${millions(c.troughCash)} at its lowest.`;
  const singles = t.ranked
    .filter((x) => x.firstBreachMonth !== null)
    .map((x) => x.label);
  const single = singles.length ? ` On its own, cash goes below zero under: ${singles.join("; ")}.` : "";
  return lead + all + breach + single;
}

const largestV2: MetricDef<R> = {
  metricId: "largestDelta",
  label: "Change in the 60-month funding need, largest single case",
  unit: "usd",
  period: "point",
  read: (r) => r.tornado.ranked[0]?.needDelta ?? null,
  format: millions,
};
const combinedDeltaV2: MetricDef<R> = {
  metricId: "combinedDelta",
  label: "Change in the 60-month funding need, combined downside",
  unit: "usd",
  period: "point",
  read: (r) => r.tornado.combined.needDelta,
  format: millions,
};

export const capitalTornadoV2: ExhibitDef<R> = {
  ...capitalTornadoV1,
  version: 2,
  question: "Which assumptions move the funding need most, and what if they all go wrong together?",
  conclusion: conclusionV2,
  metrics: [largestV2, combinedDeltaV2, combinedTrough],
  series: [{ seriesId: "needDelta", label: "Change in the 60-month funding need", unit: "usd", kind: "bar", values: (r) => cases(r).map((x) => x.needDelta) }],
  table: {
    columns: ["Case", "Change in the 60-month funding need", "60-month funding need", "Lowest cash", "First month below zero"],
    rows: (r) => [
      ...r.tornado.ranked.map((x) => ({
        label: `${x.rank}. ${x.label}`,
        cells: [x.needDelta, x.fundingNeed60, x.troughCash, monthText(x.firstBreachMonth)],
        unit: "usd" as const,
      })),
      {
        label: r.tornado.combined.label,
        cells: [r.tornado.combined.needDelta, r.tornado.combined.fundingNeed60, r.tornado.combined.troughCash, monthText(r.tornado.combined.firstBreachMonth)],
        unit: "usd" as const,
      },
    ],
  },
  dependsOn: {
    outputs: [
      "tornado.ranked.label",
      "tornado.ranked.rank",
      "tornado.ranked.needDelta",
      "tornado.ranked.fundingNeed60",
      "tornado.ranked.troughCash",
      "tornado.ranked.firstBreachMonth",
      "tornado.combined.label",
      "tornado.combined.needDelta",
      "tornado.combined.fundingNeed60",
      "tornado.combined.troughCash",
      "tornado.combined.firstBreachMonth",
    ],
    parameters: [
      ...capitalTornadoV1.dependsOn.parameters,
      "leverMode",
      "operatingSavings",
      "transformationReduction",
      "transformationMonths",
      "rampSmall",
      "rampMedium",
      "rampLarge",
    ],
  },
  methodology:
    "Each case moves one assumption from the scenario and holds the rest, on the base terms and on each firm size's own terms. With the three levers: operating savings +5 points, delivery efficiency target 10 points lower, and the transformation 6 months longer. With the price position and planned cost lines: price at the comparable baseline, staffing and AI cost +15%, and readiness delayed 6 months. In both: collection lag +1 month, launch delay +3 months, activation ramp +3 months, central direct budget +15% and launch expense +$100K. Cases are ranked by the absolute change in the 60-month funding need (the peak cash need through month 60 less opening cash) against the scenario; ties keep the case order. The combined downside applies every case at once. With a fixed seed, every case keeps the same seed in the same month.",
};

/** The current version. */
export const capitalTornado = capitalTornadoV2;
