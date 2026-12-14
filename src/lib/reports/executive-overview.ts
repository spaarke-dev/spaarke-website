/**
 * The words of the Executive Financial Summary (visual refinement,
 * 2026-12-14): the header sentence, the capital assessment line, each
 * exhibit's insight headline and the trough window of the capital chart.
 *
 * Every number is read from the canonical exhibits (their metrics and series)
 * and the deterministic funding assessment; this module only words and rounds
 * them. A headline is positive only when the scenario's results support it:
 * each has a truthful alternative for negative, flat or unfunded results.
 * A shortfall is never softened because it is small. Engine amounts are $K.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef } from "./types";
import type { FundingStatus } from "./funding-assessment";
import {
  capitalAssessment,
  summaryCapital,
  summaryKpis,
  summaryNetwork,
  summaryUnitEconomics,
} from "./exhibits/summary-dashboard";
import { scaleOperatingLeverage } from "./exhibits/scale-operating-leverage";
import { memberFeeBridge } from "./exhibits/member-fee-bridge";

type R = InvestorV5Outputs;

export type OverviewTone = "good" | "caution" | "risk";
export type OverviewCard = { id: string; label: string; value: string };
export type ExecutiveOverview = {
  /** One generated sentence: Year 5 revenue and earnings, then the capital clause. */
  narrative: string;
  /** The four headline figures (summary.kpis). */
  cards: OverviewCard[];
  /** The capital assessment strip. */
  assessment: { status: FundingStatus; tone: OverviewTone; label: string; facts: string[] };
};

/** Exact money from $K, as the figures elsewhere: $7.34M, $288.2K. */
export function moneyK(k: number): string {
  const n = k * 1000;
  const a = Math.abs(n);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${(a / 1e3).toFixed(1)}K` : `$${a.toFixed(0)}`;
  return n < 0 ? `-${s}` : s;
}

/** A rounded amount for the funding gaps: ~$50K, ~$1.2M. */
export function approxK(k: number): string {
  const n = Math.abs(k * 1000);
  if (n >= 1e6) return `~$${(Math.round(n / 1e5) / 10).toFixed(1)}M`;
  if (n >= 1e4) return `~$${Math.round(n / 1e4) * 10}K`;
  if (n >= 1e3) return `~$${Math.round(n / 1e3)}K`;
  return `~$${Math.round(n)}`;
}

/** A rounded amount to about three figures, for the member and Firm-MSO figures: ~$1.67M, ~$218K; negative as ~-$218K. */
export function approxSig(k: number): string {
  const n = Math.abs(k * 1000);
  const s = n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;
  return k < 0 && Math.round(n) > 0 ? `~-${s}` : `~${s}`;
}

/** A month as the summary writes it: M29. */
export const monthShort = (m: number | null | undefined, none: string): string => (m === null || m === undefined ? none : `M${m}`);

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = (e: ExhibitDef<any>, id: string, r: R): number | null => {
  const v = e.metrics.find((m) => m.metricId === id)?.read(r);
  return finite(v) ? v : null;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const series = (e: ExhibitDef<any>, id: string, r: R): (number | null)[] => e.series.find((s) => s.seriesId === id)?.values(r) ?? [];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const text = (e: ExhibitDef<any>, id: string, r: R, none = "N/A"): string => {
  const m = e.metrics.find((x) => x.metricId === id);
  const v = m?.read(r);
  return m && finite(v) ? m.format(v) : (m?.empty ?? none);
};

export const ASSESSMENT_LABEL: Record<FundingStatus, string> = {
  funded: "Funded through sustainability",
  "additional-funding": "Additional funding required",
  "not-sustainable": "Sustainability not achieved",
};
const TONES: Record<FundingStatus, OverviewTone> = { funded: "good", "additional-funding": "caution", "not-sustainable": "risk" };

const CAPITAL_CLAUSE: Record<FundingStatus, string> = {
  funded: "the selected funding carries the plan to sustained positive cash flow.",
  "additional-funding": "selected funding falls short of the modeled cash requirement.",
  "not-sustainable": "monthly cash flow does not turn sustainably positive within five years.",
};

/** The header's one sentence. Margin wording only when Year 5 EBITDA is positive. */
export function headerSentence(r: R): string {
  const a = capitalAssessment(r);
  const revenue = read(summaryKpis, "revenue5", r);
  const ebitda = read(summaryKpis, "ebitda5", r);
  const margin = read(summaryKpis, "ebitdaMargin5", r);
  let opening: string;
  if (revenue === null || revenue <= 0) opening = "The scenario earns no recognized revenue by Year 5";
  else if (ebitda !== null && ebitda > 0 && margin !== null)
    opening = `Year 5 modeled revenue reaches ${moneyK(revenue)} at a ${text(summaryKpis, "ebitdaMargin5", r)} operating EBITDA margin`;
  else opening = `Year 5 modeled revenue reaches ${moneyK(revenue)} with operating EBITDA of ${ebitda === null ? "N/A" : moneyK(ebitda)}`;
  return `${opening}; ${CAPITAL_CLAUSE[a.status]}`;
}

/** The capital assessment's one line of facts, separated by " | " on screen. The shortfall is stated as computed. */
export function assessmentFacts(r: R): string[] {
  const a = capitalAssessment(r);
  const minimum = read(summaryCapital, "minimumLiquidity", r) ?? 0;
  const gapZero = read(summaryCapital, "gapToZero", r) ?? 0;
  const gapMin = read(summaryCapital, "gapToMinimum", r) ?? 0;
  const trough = read(summaryCapital, "trough", r);
  const troughMonth = read(summaryCapital, "troughMonth", r);
  const lowest = `Lowest cash ${trough === null ? "N/A" : moneyK(trough)} in ${monthShort(troughMonth, "N/A")}`;
  const liquidity = `Minimum liquidity assumption: ${moneyK(minimum)}`;
  const facts: string[] = [];
  if (a.status === "funded") {
    facts.push(lowest, `Sustained positive cash flow: ${monthShort(a.sustainedMonth, "Not within 60 months")}`);
  } else if (a.status === "additional-funding") {
    if (gapZero > 0) {
      facts.push(`Approx. ${approxK(gapZero).slice(1)} shortfall`, `First negative cash: ${monthShort(a.firstNegativeMonth, "None")}`);
      if (gapMin > gapZero) facts.push(`Approx. ${approxK(gapMin).slice(1)} to hold the minimum liquidity`);
    } else {
      facts.push(`Approx. ${approxK(gapMin).slice(1)} shortfall to the minimum liquidity`, lowest);
    }
  } else {
    facts.push("Sustained positive cash flow: Not within 60 months");
    if (gapZero > 0) facts.push(`Approx. ${approxK(gapZero).slice(1)} shortfall`, `First negative cash: ${monthShort(a.firstNegativeMonth, "None")}`);
    else facts.push(lowest);
  }
  facts.push(liquidity);
  return facts;
}

export function executiveOverview(r: R): ExecutiveOverview {
  const a = capitalAssessment(r);
  return {
    narrative: headerSentence(r),
    cards: [
      { id: "firms5", label: "Y5 operating Firm-MSOs", value: text(summaryKpis, "firms5", r) },
      { id: "revenue5", label: "Y5 recognized revenue", value: text(summaryKpis, "revenue5", r) },
      { id: "ebitda5", label: "Y5 operating EBITDA", value: text(summaryKpis, "ebitda5", r) },
      { id: "ebitdaMargin5", label: "Y5 EBITDA margin", value: text(summaryKpis, "ebitdaMargin5", r) },
    ],
    assessment: { status: a.status, tone: TONES[a.status], label: ASSESSMENT_LABEL[a.status], facts: assessmentFacts(r) },
  };
}

export type ExhibitHeadlines = {
  commercial: string;
  financial: string;
  member: string;
  unitEconomics: string;
  leverage: string;
  capital: string;
  investment: string;
};

/** Each exhibit's insight headline, from the active scenario. Positive only when the results support it. */
export function exhibitHeadlines(r: R): ExhibitHeadlines {
  const live = series(summaryNetwork, "live", r);
  const live1 = live[0] ?? 0;
  const live5 = live[4] ?? 0;
  const commercial =
    !finite(live5) || live5 <= 0
      ? "No Firm-MSOs are operating by Year 5."
      : finite(live1) && live5 > live1
        ? "A growing network of recurring relationships."
        : "The operating network does not grow over five years.";

  const ebitda5 = read(summaryKpis, "ebitda5", r);
  const financial = ebitda5 !== null && ebitda5 > 0 ? "Growth translates into operating earnings." : "Growth has not yet reached operating earnings.";

  const fee = read(memberFeeBridge, "fee", r);
  const member = fee !== null && fee > 0 ? "Why firms invest in becoming technology-led." : "The scenario produces no contracted fee for the member.";

  const m1 = read(summaryUnitEconomics, "msoMargin1", r);
  const m5 = read(summaryUnitEconomics, "msoMargin5", r);
  const unitEconomics =
    m1 === null || m5 === null
      ? "No Firm-MSO gross margin is defined."
      : m5 < 0
        ? "Delivery cost exceeds the fee through Year 5."
        : m5 <= m1
          ? "Firm-MSO margins do not expand over five years."
          : m1 < 0
            ? "Margins turn positive as delivery matures."
            : "Technology-led margin expansion.";

  const gross = series(scaleOperatingLeverage, "gross", r);
  const central = series(scaleOperatingLeverage, "central", r);
  const covers = gross.map((g, i) => finite(g) && finite(central[i]) && g > (central[i] as number));
  const leverage = covers[4]
    ? "Technology-led delivery. Network-level scale."
    : covers.some(Boolean)
      ? "Network gross profit falls back below central cost by Year 5."
      : "Network gross profit does not yet cover central cost.";

  const a = capitalAssessment(r);
  const capital =
    a.status === "funded"
      ? "The path to financial sustainability."
      : a.status === "additional-funding"
        ? "Cash flow turns sustainably positive, but the selected funding falls short."
        : "Cash flow does not turn sustainably positive within five years.";

  const investment = ebitda5 !== null && ebitda5 > 0 ? "What could the modeled earnings support?" : "Modeled earnings do not yet support an earnings-based value.";

  return { commercial, financial, member, unitEconomics, leverage, capital, investment };
}

/** One sentence keeping operating profitability, cash-flow sustainability and funding sufficiency apart. */
export function capitalDistinction(r: R): string {
  const a = capitalAssessment(r);
  const ebitda5 = read(summaryKpis, "ebitda5", r);
  const profit = ebitda5 === null ? "Year 5 operating EBITDA is not available" : ebitda5 > 0 ? "Year 5 operating EBITDA is positive" : "Year 5 operating EBITDA is not positive";
  const sustain = a.sustainedMonth === null ? "monthly cash flow does not turn sustainably positive within 60 months" : `monthly cash flow stays positive from ${monthShort(a.sustainedMonth, "")}`;
  const funding = !a.aboveZero
    ? `with the selected funding, cash falls below zero in ${monthShort(a.firstNegativeMonth, "")}`
    : !a.aboveReserve
      ? "with the selected funding, cash stays above zero but falls below the minimum liquidity"
      : "with the selected funding, cash stays above zero and the minimum liquidity";
  return `${profit} (operating profitability); ${sustain} (cash-flow sustainability); ${funding} (funding sufficiency).`;
}

/**
 * The months the magnified liquidity panel shows: the trough month and `radius`
 * months either side, clipped to 1..months (1-based, inclusive). Display range
 * only; the panel draws the same monthly series values as the full chart.
 */
export function troughWindow(troughMonth: number, months = 60, radius = 9): { start: number; end: number } {
  const t = Math.min(months, Math.max(1, Math.round(troughMonth)));
  return { start: Math.max(1, t - radius), end: Math.min(months, t + radius) };
}
