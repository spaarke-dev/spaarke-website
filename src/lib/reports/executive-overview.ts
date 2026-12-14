/**
 * The top of the Executive Financial Summary in plain language (Ralph's UAT,
 * 2026-12-13): one narrative sentence, four headline figures and a short
 * capital assessment. Every number is read from the canonical summary
 * exhibits and the deterministic funding assessment; this module only words
 * and rounds them. Engine amounts are $K.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { capitalAssessment, summaryKpis } from "./exhibits/summary-dashboard";

type R = InvestorV5Outputs;

export type OverviewTone = "good" | "caution" | "risk";
export type OverviewCard = { id: string; label: string; value: string; note: string };
export type OverviewItem = { label: string; value: string; emphasis?: boolean };
export type ExecutiveOverview = {
  narrative: string;
  cards: OverviewCard[];
  assessment: { tone: OverviewTone; headline: string; items: OverviewItem[] };
  footnote: string;
};

/** A shortfall up to this share of the selected capitalization reads as "modest". */
export const MODEST_SHARE = 0.1;

export const OVERVIEW_FOOTNOTE = "Illustrative results from the selected scenario. Funding sufficiency remains sensitive to execution and liquidity requirements.";

/** Exact money from $K, as the figures elsewhere: $7.34M, $288.2K. */
export function moneyK(k: number): string {
  const n = k * 1000;
  const a = Math.abs(n);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${(a / 1e3).toFixed(1)}K` : `$${a.toFixed(0)}`;
  return n < 0 ? `-${s}` : s;
}

/** A rounded amount for prose and the shortfall: ~$50K, ~$1.2M. */
export function approxK(k: number): string {
  const n = Math.abs(k * 1000);
  if (n >= 1e6) return `~$${(Math.round(n / 1e5) / 10).toFixed(1)}M`;
  if (n >= 1e4) return `~$${Math.round(n / 1e4) * 10}K`;
  if (n >= 1e3) return `~$${Math.round(n / 1e3)}K`;
  return `~$${Math.round(n)}`;
}

const metric = (id: string) => summaryKpis.metrics.find((m) => m.metricId === id)!;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function executiveOverview(r: R): ExecutiveOverview {
  const a = capitalAssessment(r);
  const f = r.network.funding;
  const year5 = r.network.annual[4];
  const firms = num(metric("firms5").read(r));
  const margin = num(metric("ebitdaMargin5").read(r));
  const capital = num(f.capitalSelected);
  const gap = Math.max(0, f.gapToMinimum, f.gapToZero);
  const modest = capital !== null && capital > 0 && gap <= capital * MODEST_SHARE;

  const revenue = `$${Math.round(year5.revenue / 1000)}M`;
  const earnings =
    margin !== null && year5.ebitda > 0 ? `approximately ${Math.round(margin)}% operating EBITDA margins` : `operating EBITDA of ${moneyK(year5.ebitda)}`;
  const opening = `The selected scenario builds a ${revenue} revenue enterprise with ${earnings} by Year 5`;

  let tone: OverviewTone;
  let headline: string;
  let close: string;
  if (a.status === "funded") {
    tone = "good";
    headline = "Fully funded under the selected assumptions.";
    close = ", and the selected capitalization carries it to sustained positive cash flow.";
  } else if (a.status === "additional-funding") {
    tone = "caution";
    headline = modest ? "Near fully funded under the selected assumptions." : "Additional funding required under the selected assumptions.";
    close = modest
      ? ", but requires a modest increase in initial capitalization to avoid a cash shortfall."
      : `, but requires about ${approxK(gap).slice(1)} more initial capitalization to avoid a cash shortfall.`;
  } else {
    tone = "risk";
    headline = "Not self-sustaining within five years under the selected assumptions.";
    close = ", but does not reach sustained positive cash flow within five years.";
  }

  const kpiText = (id: string) => {
    const m = metric(id);
    const v = m.read(r);
    return v === null ? (m.empty ?? "Not available") : m.format(v);
  };

  return {
    narrative: opening + close,
    cards: [
      { id: "firms5", label: "Member network", value: firms === null ? "Not available" : String(firms), note: "Operating Firm-MSOs" },
      { id: "revenue5", label: "Annual revenue", value: kpiText("revenue5"), note: "Year 5" },
      { id: "ebitda5", label: "Operating EBITDA", value: kpiText("ebitda5"), note: "Year 5" },
      { id: "ebitdaMargin5", label: "EBITDA margin", value: margin === null ? "Not defined" : kpiText("ebitdaMargin5"), note: "Year 5" },
    ],
    assessment: {
      tone,
      headline,
      items: [
        { label: "Selected capitalization", value: capital === null ? "Not available" : moneyK(capital) },
        { label: "Funding shortfall", value: a.status === "funded" || gap === 0 ? "None" : approxK(gap), emphasis: a.status !== "funded" && gap > 0 },
        { label: "Sustained positive cash flow", value: a.sustainedMonth === null ? "Not within 60 months" : `Month ${a.sustainedMonth}` },
      ],
    },
    footnote: OVERVIEW_FOOTNOTE,
  };
}
