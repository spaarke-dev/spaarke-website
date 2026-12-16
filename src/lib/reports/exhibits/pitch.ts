/**
 * The investor pitch exhibits (owner direction, 2026-12-16, from the design
 * brief "Six financial exhibits for the investor pitch", revision 2): recurring
 * revenue, one Firm-MSO's cash recovery, revenue against delivery cost, the
 * member value waterfall and the economics of growth. Exhibit 04 (cash and
 * capital) is `summary.capital`.
 *
 * Selections of investor-v5 outputs (`metrics.years`, `metrics.bySize`,
 * `network.annual`, `levers`, `alternatives` and `sizes.bySize`). Figures the
 * engine does not output are derived here from engine fields and labeled
 * "derived": the member waterfall per $1M of comparable spend (the lever
 * percentages scaled), and the two cost lines of the economics of growth,
 * B x (1 + v x g) and F x (1 + w x g), from one firm's baseline, fee and
 * variable shares. A figure whose inputs are not entered is null, "not yet in
 * the plan", never zero.
 */
import { millions, num, pct } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";

type R = InvestorV5Outputs;
export type PitchSize = "small" | "medium" | "large";

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const AUDIENCES: ExhibitDef<R>["audiences"] = ["investor", "investor-plan", "staff"];
const VARIANTS: ExhibitDef<R>["variants"] = ["card", "exhibit", "interactive", "detailed"];
const ILLUSTRATIVE = "Illustrative scenario, not a forecast or an offer of securities.";
export const NOT_IN_PLAN = "Not yet in the plan";
const SIZE_LABEL: Record<PitchSize, string> = { small: "Small", medium: "Medium", large: "Large" };
const monthText = (n: number) => `Month ${num(n)}`;
/** Money from $K with at most one decimal (owner, 2026-12-16): $1.2M from $1M up, whole $K below it. */
const money = (k: number): string => {
  const sign = k < 0 ? "-" : "";
  const a = Math.abs(k);
  return a >= 999.5 ? `${sign}$${(a / 1000).toFixed(1)}M` : `${sign}$${Math.round(a)}K`;
};

/**
 * The size closest to the one-firm basis, for colors and per-size context only: Medium when present, else the size with
 * the largest share of launches. The one-firm figures themselves read `oneFirm` (owner, 2026-12-16: the mix-weighted firm).
 */
export function primarySize(r: R): PitchSize {
  if (r.metrics?.bySize?.medium) return "medium";
  const w = r.sizes?.weights as Partial<Record<PitchSize, number>> | undefined;
  const order: PitchSize[] = ["medium", "small", "large"];
  if (!w) return "medium";
  let best: PitchSize = "medium";
  let top = -1;
  for (const s of order) {
    const x = w[s] ?? 0;
    if (x > top) {
      top = x;
      best = s;
    }
  }
  return best;
}
export const sizeLabel = (s: PitchSize) => SIZE_LABEL[s];
/** The one-firm basis every report reads (owner, 2026-12-16): the mix-weighted firm, or the Medium firm when the mix is all Medium. */
export const oneFirm = (r: R): R["metrics"]["oneFirm"] => {
  if (r.metrics.oneFirm !== undefined) return r.metrics.oneFirm;
  const m = r.metrics.bySize.medium;
  return m ? { ...m, basis: "medium" } : null;
};
/** True when the one-firm basis blends more than one size. */
export const oneFirmIsMix = (r: R) => r.metrics.oneFirm?.basis === "mix";
/** The basis as a noun phrase's adjective: "mix-weighted" or "medium" ("A mix-weighted Firm-MSO", "a medium firm"). */
export const oneFirmAdjective = (r: R) => (oneFirmIsMix(r) ? "mix-weighted" : "medium");
/** The basis as a label: "Mix-weighted" or "Medium". */
export const oneFirmLabel = (r: R) => (oneFirmIsMix(r) ? "Mix-weighted" : "Medium");

// ------------------------------------------------- 01 recurring revenue

const years = (r: R) => r.metrics.years;
const crr5: MetricDef<R> = { metricId: "crr5", label: "Contracted recurring revenue (CRR) at Year 5 end", unit: "usd", period: "year", read: (r) => years(r)[4].crr, format: millions };
const arr5: MetricDef<R> = { metricId: "arr5", label: "Activated recurring revenue (ARR) at Year 5 end", unit: "usd", period: "year", read: (r) => years(r)[4].arr, format: millions };
const signed5: MetricDef<R> = { metricId: "signed5", label: "Firm-MSO members signed by Year 5 end", unit: "count", period: "year", read: (r) => years(r)[4].signedFirms, format: num };
const live5: MetricDef<R> = { metricId: "live5", label: "Firm-MSO members operating at Year 5 end", unit: "count", period: "year", read: (r) => years(r)[4].liveFirms, format: num };
const signed1: MetricDef<R> = { metricId: "signed1", label: "Firm-MSO members signed in Year 1", unit: "count", period: "year", read: (r) => years(r)[0].signedFirms, format: num };
const crr1: MetricDef<R> = { metricId: "crr1", label: "Contracted recurring revenue (CRR) at Year 1 end", unit: "usd", period: "year", read: (r) => years(r)[0].crr, format: millions };

/** "In the first year we close N new Firm-MSO members and contract $X of recurring revenue." Empty when none sign in Year 1. */
export function firstYearSentence(r: R): string {
  const n = years(r)[0].signedFirms;
  if (!(n > 0)) return "No Firm-MSO member signs in the first year.";
  return `In the first year we close ${num(n)} new Firm-MSO ${n === 1 ? "member" : "members"} and generate ${millions(years(r)[0].crr)} in contracted recurring revenue (CRR).`;
}

function recurringConclusion(r: R): string {
  const y = years(r)[4];
  if (!(y.crr > 0)) return "No recurring revenue is contracted within the five years.";
  const gap = y.crr - y.arr;
  const awaiting = gap > 0 ? `; the ${millions(gap)} gap is signed scope awaiting activation` : "";
  return `By Year 5, ${num(y.signedFirms)} Firm-MSO members have signed ${millions(y.crr)} of contracted recurring revenue, of which ${millions(y.arr)} is activated${awaiting}. ${firstYearSentence(r)}`;
}

export const revenueRecurring: ExhibitDef<R> = {
  exhibitId: "revenue.recurring",
  version: 1,
  engine: "investor-v5",
  title: "Building a durable recurring revenue base",
  question: "How large can Spaarke become, and how much of that revenue is contractually committed?",
  conclusion: recurringConclusion,
  metrics: [crr5, arr5, signed5, live5, signed1, crr1],
  periods: YEARS,
  series: [
    { seriesId: "crr", label: "CRR, contracted", unit: "usd", kind: "line", values: (r) => years(r).map((y) => y.crr) },
    { seriesId: "arr", label: "ARR, activated", unit: "usd", kind: "line", values: (r) => years(r).map((y) => y.arr) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Contracted recurring revenue (CRR) at year end", cells: years(r).map((y) => y.crr), unit: "usd" },
      { label: "Activated recurring revenue (ARR) at year end", cells: years(r).map((y) => y.arr), unit: "usd" },
      { label: "Signed, awaiting activation", cells: years(r).map((y) => y.crr - y.arr), unit: "usd" },
      { label: "Firm-MSO members signed (cumulative)", cells: years(r).map((y) => y.signedFirms), unit: "count" },
      { label: "Firm-MSO members operating", cells: years(r).map((y) => y.liveFirms), unit: "count" },
    ],
  },
  dependsOn: {
    outputs: ["metrics.years.crr", "metrics.years.arr", "metrics.years.signedFirms", "metrics.years.liveFirms"],
    parameters: ["baseFee", "comparableBaseline", "operatingSavings", "capabilityPremium", "launches1", "launches2", "launches3", "launches4", "launches5", "activationRamp", "launchDelay", "contractTerm", "renewalRate"],
  },
  methodology:
    "CRR is the annualized recurring fee every signed Firm-MSO member has contracted, live or awaiting activation, at year end. ARR is the annualized recurring fee in force from activated scope at year end. The gap is signed scope not yet activated. Recognized revenue is a separate measure of fees earned in the period.",
  qualifications: [ILLUSTRATIVE, "A member with no fixed term may leave after notice; CRR is not a measure of contract duration."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/** Counts one to nine in words, as the owner writes them ("three new Firm-MSO members"); larger counts as figures. */
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const countWord = (n: number) => (Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : num(n));
/** A share or growth rate as a whole percent, for the lead sentence and card notes. */
const wholePct = (x: number) => `${Math.round(x)}%`;
/** $M at one decimal, rounded the way the cards show it, so the gap equals CRR less ARR as displayed. */
const shownM = (k: number) => Math.round(k / 100) / 10;

/** CRR compound annual growth from Year 1 to Year 5 (four years of growth), percent; null without Year 1 CRR. */
const crrCagr: MetricDef<R> = {
  metricId: "crrCagr",
  label: "CRR compound annual growth rate, Year 1 to Year 5 (derived)",
  unit: "percent",
  period: "year",
  read: (r) => {
    const a = years(r)[0].crr;
    const b = years(r)[4].crr;
    return a > 0 && b > 0 ? ((b / a) ** (1 / 4) - 1) * 100 : null;
  },
  format: (x) => `${wholePct(x)} CAGR`,
  empty: "Not defined",
};
/** The share of Year 5 CRR that is activated (ARR / CRR), percent. */
const activatedShare5: MetricDef<R> = {
  metricId: "activatedShare5",
  label: "Share of Year 5 CRR activated (derived)",
  unit: "percent",
  period: "year",
  read: (r) => (years(r)[4].crr > 0 ? (years(r)[4].arr / years(r)[4].crr) * 100 : null),
  format: (x) => `${pct(x)} of CRR activated`,
  empty: "Not defined",
};

/**
 * The lead under 01's headline (owner wording, 2026-12-16): "In Year 1, we sign three new Firm-MSO members and generate
 * $6.6M in contracted recurring revenue (CRR). Contracted recurring revenue grows at a compound annual growth rate of 157%,
 * reaching $288.0M by Year 5, with 78 signed and 65 operating Firm-MSOs." Every figure is the scenario's.
 */
export function recurringLead(r: R): string {
  const y1 = years(r)[0];
  const y5 = years(r)[4];
  const first =
    y1.signedFirms > 0
      ? `In Year 1, we sign ${countWord(y1.signedFirms)} new Firm-MSO ${y1.signedFirms === 1 ? "member" : "members"} and generate ${millions(y1.crr)} in contracted recurring revenue (CRR).`
      : "No Firm-MSO member signs in Year 1.";
  if (!(y5.crr > 0)) return `${first} No recurring revenue is contracted by Year 5.`;
  const cagr = crrCagr.read(r);
  const firms = `with ${num(y5.signedFirms)} signed and ${num(y5.liveFirms)} operating Firm-MSOs`;
  const growth =
    cagr === null
      ? `Contracted recurring revenue reaches ${millions(y5.crr)} by Year 5, ${firms}.`
      : `Contracted recurring revenue grows at a compound annual growth rate of ${wholePct(cagr)}, reaching ${millions(y5.crr)} by Year 5, ${firms}.`;
  return `${first} ${growth}`;
}

/** "In this scenario" for 01, version 2 (owner wording, 2026-12-16). */
function recurringConclusionV2(r: R): string {
  const y = years(r)[4];
  if (!(y.crr > 0)) return "No recurring revenue is contracted within the five years.";
  const gap = shownM(y.crr) - shownM(y.arr);
  const rest = gap > 0 ? `, with a further $${gap.toFixed(1)}M in contracted recurring revenue awaiting activation` : ", all of it activated";
  return `By Year 5, ${millions(y.crr)} in contracted recurring revenue supports ${millions(y.arr)} in activated recurring revenue${rest}.`;
}

/** Version 2 (owner review, 2026-12-16): the CRR growth rate and the activated share, and the owner's wording. */
export const revenueRecurringV2: ExhibitDef<R> = {
  ...revenueRecurring,
  version: 2,
  conclusion: recurringConclusionV2,
  metrics: [crr5, arr5, signed5, live5, signed1, crr1, crrCagr, activatedShare5],
  methodology: `${revenueRecurring.methodology} The CRR growth rate is the compound annual rate from Year 1 to Year 5 CRR, four years of growth. The awaiting-activation figure is CRR less ARR as each is shown, to one decimal.`,
};

// ----------------------------------------------- 02 one Firm-MSO's payback

/** Months after signing shown for one firm's recovery. */
export const PAYBACK_MONTHS = 18;
const econ = (r: R, s: PitchSize) => r.metrics.bySize[s] ?? null;
const primaryEcon = (r: R) => oneFirm(r);

const paybackPrimary: MetricDef<R> = { metricId: "payback", label: "Cash recovery, months after signing (one-firm basis)", unit: "months", period: "month", read: (r) => primaryEcon(r)?.paybackAge ?? null, format: monthText, empty: "Not within 60 months" };
const peakPrimary: MetricDef<R> = { metricId: "peakExposure", label: "Peak cash exposure (one-firm basis)", unit: "usd-k", period: "point", read: (r) => primaryEcon(r)?.peakCash ?? null, format: money };
const tmiPrimary: MetricDef<R> = { metricId: "tmi", label: "Total member investment (one-firm basis)", unit: "usd-k", period: "point", read: (r) => primaryEcon(r)?.tmi ?? null, format: money };
const feePrimary: MetricDef<R> = { metricId: "annualFee", label: "Annual contracted fee (one-firm basis)", unit: "usd", period: "year", read: (r) => primaryEcon(r)?.contractedFee ?? null, format: millions };

/** The payback exhibit's series id for the one-firm basis. */
export const ONE_FIRM_SERIES = "oneFirm";
/** A firm's cumulative cash from its signing month, for PAYBACK_MONTHS months; nulls past the horizon. */
const cumulativeOf = (e: { signMonth: number; cumulative: number[] } | null | undefined): (number | null)[] => {
  if (!e) return Array(PAYBACK_MONTHS).fill(null);
  const from = e.signMonth - 1;
  return Array.from({ length: PAYBACK_MONTHS }, (_, i) => e.cumulative[from + i] ?? null);
};
/** One size's cumulative cash from its signing month. */
const cumulativeFromSigning = (r: R, s: PitchSize): (number | null)[] => cumulativeOf(econ(r, s));

function paybackConclusion(r: R): string {
  const e = primaryEcon(r);
  if (!e) return "No Firm-MSO of this size is in the scenario.";
  const recover =
    e.paybackAge === null
      ? "its cumulative cash does not recover within 60 months"
      : `it recovers its cash in month ${num(e.paybackAge)} after signing`;
  return `A ${oneFirmAdjective(r)} Firm-MSO needs a peak of ${money(e.peakCash)} of cash (total member investment ${money(e.tmi)}), and ${recover}, on an annual fee of ${millions(e.contractedFee)}.`;
}

export const msoMemberPayback: ExhibitDef<R> = {
  exhibitId: "mso.member-payback",
  version: 1,
  engine: "investor-v5",
  title: "A repeatable, high-value economic unit",
  question: "Does investing in the next Firm-MSO produce an attractive, repeatable economic return?",
  conclusion: paybackConclusion,
  metrics: [paybackPrimary, peakPrimary, tmiPrimary, feePrimary],
  periods: Array.from({ length: PAYBACK_MONTHS }, (_, i) => `M${i + 1}`),
  series: [
    // Owner, 2026-12-16: the one-firm basis (mix-weighted) leads; each size follows as context.
    { seriesId: ONE_FIRM_SERIES, label: "Mix-weighted Firm-MSO", unit: "usd-k" as const, kind: "line" as const, values: (r: R) => cumulativeOf(oneFirm(r)) },
    ...(["small", "medium", "large"] as PitchSize[]).map((s) => ({
      seriesId: s,
      label: `${SIZE_LABEL[s]} Firm-MSO`,
      unit: "usd-k" as const,
      kind: "line" as const,
      values: (r: R) => cumulativeFromSigning(r, s),
    })),
  ],
  table: {
    columns: ["Small", "Medium", "Large"],
    rows: (r) => {
      const all = (["small", "medium", "large"] as PitchSize[]).map((s) => econ(r, s));
      const cell = (f: (e: NonNullable<ReturnType<typeof econ>>) => number | null) => all.map((e) => (e ? f(e) : null));
      return [
        { label: "Annual contracted fee", cells: cell((e) => e.contractedFee), unit: "usd" as const },
        { label: "Total member investment (TMI)", cells: cell((e) => e.tmi), unit: "usd-k" as const },
        { label: "Peak cash exposure", cells: cell((e) => e.peakCash), unit: "usd-k" as const },
        { label: "Cash recovery, months after signing", cells: cell((e) => e.paybackAge), unit: "months" as const },
      ];
    },
  },
  dependsOn: {
    outputs: ["metrics.bySize.cumulative", "metrics.bySize.tmi", "metrics.bySize.peakCash", "metrics.bySize.paybackAge", "metrics.bySize.contractedFee"],
    parameters: ["baseFee", "comparableBaseline", "operatingSavings", "capabilityPremium", "transformationReduction", "transformationMonths", "collectionLag", "onboardSmall", "onboardMedium", "onboardLarge", "launchShareSmall", "launchShareMedium", "launchShareLarge"],
  },
  methodology:
    "One Firm-MSO of each size, signed in month 1, followed month by month: cash collected less delivery cost, launch cost and working capital, accumulated. Total member investment is the launch cost, working capital and the early losses before contribution turns positive for good. Cash recovery is the first month after signing from which the cumulative cash stays at or above zero. The cards and the lead show the one-firm basis: the mix-weighted firm, each size\u2019s money blended month by month by the plan\u2019s mix, with its investment, peak and recovery read from the blended cash (the Medium firm when the mix is all Medium).",
  qualifications: [ILLUSTRATIVE, "Before central cost."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/** A $K amount as `money` shows it, back in $K: whole K below $1M, $M at one decimal above. */
const shownK = (k: number) => (Math.abs(k) >= 999.5 ? Math.round(k / 100) * 100 : Math.round(k));
/** The annual contracted fee over the total member investment, one-firm basis, each as the card shows it (owner, 2026-12-16). */
const crrToTmi: MetricDef<R> = {
  metricId: "crrToTmi",
  label: "Annual contracted fee over total member investment, one-firm basis (derived)",
  unit: "multiple",
  period: "point",
  read: (r) => {
    const e = primaryEcon(r);
    return e && shownK(e.tmi) > 0 ? shownK(e.contractedFee) / shownK(e.tmi) : null;
  },
  format: (x) => `${x.toFixed(1)}\u00d7 CRR / TMI`,
  empty: "Not defined",
};
/** Recovery in months, as the owner writes it on the card ("6 months"). */
const paybackMonthsV2: MetricDef<R> = { ...paybackPrimary, format: (n) => `${num(n)} ${n === 1 ? "month" : "months"}` };

/** "In this scenario" for 02, version 2 (owner wording, 2026-12-16). */
function paybackConclusionV2(r: R): string {
  const e = primaryEcon(r);
  if (!e) return "No Firm-MSO of this size is in the scenario.";
  const recover =
    e.paybackAge === null
      ? "and its cumulative cash does not recover within 60 months"
      : `with capital recovered within ${countWord(e.paybackAge)} ${e.paybackAge === 1 ? "month" : "months"} of signing`;
  return `A ${oneFirmAdjective(r)} Firm-MSO generates ${millions(e.contractedFee)} in annual contracted recurring revenue against a total member investment of ${money(e.tmi)}. Peak cash exposure is ${money(e.peakCash)}, ${recover}, before Spaarke central operating costs.`;
}

/** The lead under 02's headline (owner wording, 2026-12-16); no figures. */
export const PAYBACK_LEAD =
  "Each new Firm-MSO requires an initial investment to establish and transform its operations into a technology-led operating model. Rapid capital recovery and long-term recurring revenue create the potential for a highly capital-efficient approach to expanding the member network.";

/** Version 2 (owner review, 2026-12-16): recovery in months, the fee over the investment, and the owner's wording. */
export const msoMemberPaybackV2: ExhibitDef<R> = {
  ...msoMemberPayback,
  version: 2,
  conclusion: paybackConclusionV2,
  metrics: [paybackMonthsV2, peakPrimary, tmiPrimary, feePrimary, crrToTmi],
  methodology: `${msoMemberPayback.methodology} CRR / TMI is the annual contracted fee over the total member investment, for the same size, each rounded as shown.`,
};

// --------------------------------------- 03 revenue against delivery cost

const annual = (r: R) => r.network.annual;
const derivedShare = (part: number, whole: number): number | null => (whole > 0 ? (part / whole) * 100 : null);
const grossMargin1: MetricDef<R> = { metricId: "grossMargin1", label: "Gross margin, Year 1 (derived)", unit: "percent", period: "year", read: (r) => derivedShare(annual(r)[0].gross, annual(r)[0].revenue), format: pct, empty: "Not defined" };
const grossMargin5: MetricDef<R> = { metricId: "grossMargin5", label: "Gross margin, Year 5 (derived)", unit: "percent", period: "year", read: (r) => derivedShare(annual(r)[4].gross, annual(r)[4].revenue), format: pct, empty: "Not defined" };
const ebitdaMargin5: MetricDef<R> = { metricId: "ebitdaMargin5", label: "Operating EBITDA margin, Year 5 (derived)", unit: "percent", period: "year", read: (r) => derivedShare(annual(r)[4].ebitda, annual(r)[4].revenue), format: pct, empty: "Not defined" };

function leverageConclusion(r: R): string {
  const a = annual(r);
  if (!(a[4].revenue > 0)) return "The network earns no revenue by Year 5, so no margin is defined.";
  const m1 = grossMargin1.read(r);
  const m5 = grossMargin5.read(r)!;
  const path =
    m1 === null
      ? `gross margin is ${pct(m5)} in Year 5`
      : m5 > m1
        ? `gross margin widens from ${pct(m1)} to ${pct(m5)}`
        : `gross margin does not widen: ${pct(m1)} in Year 1, ${pct(m5)} in Year 5`;
  return `Revenue grows from ${millions(a[0].revenue)} in Year 1 to ${millions(a[4].revenue)} in Year 5 while delivery cost grows from ${millions(a[0].delivery)} to ${millions(a[4].delivery)}: ${path}.`;
}

export const scaleRevenueDelivery: ExhibitDef<R> = {
  exhibitId: "scale.revenue-delivery",
  version: 1,
  engine: "investor-v5",
  title: "Scaling through technology, not headcount",
  question: "Can Spaarke grow revenue faster than the resources needed to deliver it?",
  conclusion: leverageConclusion,
  metrics: [grossMargin1, grossMargin5, ebitdaMargin5],
  periods: YEARS,
  series: [
    { seriesId: "revenue", label: "Recognized revenue", unit: "usd", kind: "line", values: (r) => annual(r).map((y) => y.revenue) },
    { seriesId: "delivery", label: "Delivery cost", unit: "usd", kind: "line", values: (r) => annual(r).map((y) => y.delivery) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Recognized revenue", cells: annual(r).map((y) => y.revenue), unit: "usd" },
      { label: "Delivery cost", cells: annual(r).map((y) => y.delivery), unit: "usd" },
      { label: "Gross profit", cells: annual(r).map((y) => y.gross), unit: "usd" },
      { label: "Gross margin (derived)", cells: annual(r).map((y) => derivedShare(y.gross, y.revenue)), unit: "percent" },
      { label: "Operating EBITDA margin (derived)", cells: annual(r).map((y) => derivedShare(y.ebitda, y.revenue)), unit: "percent" },
    ],
  },
  dependsOn: {
    outputs: ["network.annual.revenue", "network.annual.delivery", "network.annual.gross", "network.annual.ebitda"],
    parameters: ["transformationReduction", "transformationMonths", "transformationLead", "ongoingEfficiency", "capabilityCostShare", "operatingSavings", "capabilityPremium"],
  },
  methodology:
    "Recognized revenue and delivery cost of every Firm-MSO, by plan year. The space between the lines is gross profit, before central cost and launch cost. Margins are derived from the same year's engine figures.",
  qualifications: [ILLUSTRATIVE, "Delivery cost falls with the process efficiency gain over the transformation and with ongoing efficiency after it."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/** Gross margin change, Year 1 to Year 5, in percentage points (derived). */
const grossMarginGain: MetricDef<R> = {
  metricId: "grossMarginGain",
  label: "Gross margin change, Year 1 to Year 5, percentage points (derived)",
  unit: "percent",
  period: "year",
  read: (r) => {
    const a = grossMargin1.read(r);
    const b = grossMargin5.read(r);
    // Taken from the margins as shown, so the change matches the two cards.
    return a === null || b === null ? null : Math.round(b * 10) / 10 - Math.round(a * 10) / 10;
  },
  format: (x) => `${x >= 0 ? "+" : "\u2212"}${Math.abs(x).toFixed(1)} pts ${x >= 0 ? "expansion" : "change"}`,
  empty: "Not defined",
};

/** The lead under 03's headline (owner wording, 2026-12-16); no figures. */
export const LEVERAGE_LEAD =
  "Spaarke deploys its shared technology, AI and operating expertise across an expanding network of Firm-MSOs. As delivery becomes increasingly technology-led, revenue can grow faster than both direct delivery costs and Spaarke\u2019s central operating costs, creating expanding enterprise margins.";

/** "In this scenario" for 03, version 2 (owner wording, 2026-12-16). */
function leverageConclusionV2(r: R): string {
  const a = annual(r);
  if (!(a[4].revenue > 0)) return "The network earns no revenue by Year 5, so no margin is defined.";
  const g5 = grossMargin5.read(r)!;
  const gain = grossMarginGain.read(r);
  const e5 = ebitdaMargin5.read(r)!;
  const grow = a[0].revenue > 0 ? `revenue grows from ${millions(a[0].revenue)} to ${millions(a[4].revenue)}` : `revenue reaches ${millions(a[4].revenue)}`;
  const margin =
    gain === null
      ? `gross margin reaches ${pct(g5)}`
      : gain > 0
        ? `gross margin expands by ${gain.toFixed(1)} percentage points, reaching ${pct(g5)}`
        : gain < 0
          ? `gross margin narrows by ${Math.abs(gain).toFixed(1)} percentage points, to ${pct(g5)}`
          : `gross margin holds at ${pct(g5)}`;
  return `Over five years, ${grow}, while ${margin}. Combined with central operating leverage, this produces a Year 5 EBITDA margin of ${pct(e5)}.`;
}

/** Version 2 (owner review, 2026-12-16): the gross margin change, and the owner's wording. */
export const scaleRevenueDeliveryV2: ExhibitDef<R> = {
  ...scaleRevenueDelivery,
  version: 2,
  conclusion: leverageConclusionV2,
  metrics: [grossMargin1, grossMargin5, ebitdaMargin5, grossMarginGain],
  methodology: `${scaleRevenueDelivery.methodology} The gross margin change is Year 5 less Year 1 gross margin, each as shown, in percentage points.`,
};

// ---------------------------------------------- 05 member value waterfall

/** Comparable operating spend the waterfall is scaled to, K. */
export const WATERFALL_BUDGET = 1000;
const lev = (r: R) => r.levers;
/** New service contribution and realized margin gain, Year 1, K, as entered; null when neither is entered. */
const realized = (r: R): number | null => {
  const e = r.alternatives.entered;
  if (!e.newService && !e.marginGain) return null;
  const b = r.alternatives.netCapabilityBenefit[0];
  return b ? b.newContribution + b.realizedMarginGain : null;
};
const per1M = (k: number, baseline: number): number | null => (baseline > 0 ? (k / baseline) * WATERFALL_BUDGET : null);

const savingsPer1M: MetricDef<R> = { metricId: "savings", label: "Operating savings per $1M of comparable spend (derived)", unit: "usd-k", period: "year", read: (r) => (lev(r) ? per1M(lev(r)!.operatingSavings, lev(r)!.baseline) : null), format: money, analysis: true };
const premiumPer1M: MetricDef<R> = { metricId: "premium", label: "Value Capture Premium per $1M of comparable spend (derived)", unit: "usd-k", period: "year", read: (r) => (lev(r) ? per1M(lev(r)!.capabilityPremium, lev(r)!.baseline) : null), format: money, analysis: true };
const netSavingsPer1M: MetricDef<R> = {
  metricId: "netSavings",
  label: "Net savings per $1M of comparable spend (derived)",
  unit: "usd-k",
  period: "year",
  read: (r) => {
    const s = savingsPer1M.read(r);
    const p = premiumPer1M.read(r);
    return s === null || p === null ? null : s - p;
  },
  format: money,
  analysis: true,
};
const valuePer1M: MetricDef<R> = { metricId: "valueRealization", label: "Economic value realization per $1M of comparable spend (derived)", unit: "usd-k", period: "year", read: (r) => { const v = realized(r); return v === null || !lev(r) ? null : per1M(v, lev(r)!.baseline); }, format: money, analysis: true, empty: NOT_IN_PLAN };
const totalPer1M: MetricDef<R> = {
  metricId: "totalBenefit",
  label: "Total member financial benefit per $1M of comparable spend (derived)",
  unit: "usd-k",
  period: "year",
  read: (r) => {
    const n = netSavingsPer1M.read(r);
    const v = valuePer1M.read(r);
    return n === null || v === null ? null : n + v;
  },
  format: money,
  analysis: true,
  empty: NOT_IN_PLAN,
};
const savingsPercent: MetricDef<R> = { metricId: "savingsPercent", label: "Operating savings, share of comparable spend", unit: "percent", period: "year", read: (r) => lev(r)?.operatingSavingsPercent ?? null, format: pct, analysis: true };
const premiumPercent: MetricDef<R> = { metricId: "premiumPercent", label: "Value Capture Premium, share of comparable spend", unit: "percent", period: "year", read: (r) => lev(r)?.capabilityPremiumPercent ?? null, format: pct, analysis: true };

export const WATERFALL_STEPS = ["Operating savings", "Expanded capabilities", "Economic value realization", "Total member financial benefit"];

function waterfallConclusion(r: R): string {
  const s = savingsPer1M.read(r);
  const p = premiumPer1M.read(r);
  const n = netSavingsPer1M.read(r);
  if (s === null || p === null || n === null) return "The member waterfall needs the three-lever pricing model (operating savings and the Value Capture Premium).";
  const v = valuePer1M.read(r);
  const head = `For every $1M a member spends today on comparable operations, it saves ${money(s)} and reinvests ${money(p)} in new capabilities through the Value Capture Premium, a net saving of ${money(n)}.`;
  return v === null
    ? `${head} The economic value it realizes from those capabilities is not yet in the plan.`
    : `${head} The capabilities add ${money(v)} of practice contribution, a total financial benefit of ${money(n + v)}.`;
}

export const memberValueWaterfall: ExhibitDef<R> = {
  exhibitId: "member.value-waterfall",
  version: 1,
  engine: "investor-v5",
  title: "From cost savings to value creation",
  question: "Why will a legal organization commit to a long-term operating relationship with Spaarke?",
  conclusion: waterfallConclusion,
  metrics: [savingsPer1M, premiumPer1M, netSavingsPer1M, valuePer1M, totalPer1M, savingsPercent, premiumPercent],
  periods: WATERFALL_STEPS,
  series: [
    {
      seriesId: "step",
      label: "Annual impact per $1M of comparable spend",
      unit: "usd-k",
      kind: "bar",
      values: (r) => {
        const s = savingsPer1M.read(r);
        const p = premiumPer1M.read(r);
        return [s, p === null ? null : -p, valuePer1M.read(r), totalPer1M.read(r)];
      },
    },
  ],
  table: {
    columns: ["Per $1M of comparable spend"],
    rows: (r) => [
      { label: "Operating savings", cells: [savingsPer1M.read(r)], unit: "usd-k" },
      { label: "Expanded capabilities (Value Capture Premium)", cells: [premiumPer1M.read(r) === null ? null : -premiumPer1M.read(r)!], unit: "usd-k" },
      { label: "Net savings", cells: [netSavingsPer1M.read(r)], unit: "usd-k" },
      { label: "Economic value realization", cells: [valuePer1M.read(r) ?? NOT_IN_PLAN], unit: valuePer1M.read(r) === null ? "text" : "usd-k" },
      { label: "Total member financial benefit", cells: [totalPer1M.read(r) ?? NOT_IN_PLAN], unit: totalPer1M.read(r) === null ? "text" : "usd-k" },
    ],
  },
  dependsOn: {
    outputs: ["levers.baseline", "levers.operatingSavings", "levers.capabilityPremium", "alternatives.entered", "alternatives.netCapabilityBenefit"],
    parameters: ["comparableBaseline", "operatingSavings", "capabilityPremium", "newServiceRevenue", "newServiceMargin", "realizedMarginGain"],
  },
  methodology:
    "The three levers scaled to $1M of a member's comparable operating spend: operating savings (today's spend less the fee for the same scope), the Value Capture Premium (the fee for new capabilities) and the net savings between them. Economic value realization is the member's new service contribution and realized margin gain as entered, net of its own costs, and excludes the fee changes already shown. The premium is an investment the member makes, not a benefit added to the total.",
  qualifications: [ILLUSTRATIVE, "Analysis of the member's economics, never Spaarke revenue."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/** Net operating savings as a share of comparable spend: savings less the premium, percent (derived). */
const netPercent: MetricDef<R> = {
  metricId: "netPercent",
  label: "Net operating savings, share of comparable spend (derived)",
  unit: "percent",
  period: "year",
  read: (r) => (lev(r) ? lev(r)!.operatingSavingsPercent - lev(r)!.capabilityPremiumPercent : null),
  format: pct,
  analysis: true,
};

/** The waterfall's steps, version 2 (owner review, 2026-12-16): net savings before the unquantified value. */
export const WATERFALL_STEPS_V2 = ["Operating savings", "Capability investment", "Net operating savings", "Economic value realization"];

/** The lead under 05's headline (owner wording, 2026-12-16); no figures. */
export const MEMBER_LEAD =
  "Spaarke enables firms to acquire the technology, AI and operating capabilities they need to compete without independently funding and building those capabilities. Operating efficiencies can help finance this transformation, while enhanced capabilities create opportunities for improving practice profitability, competitiveness and growth.";

/** "In this scenario" for 05, version 2 (owner wording, 2026-12-16). */
function waterfallConclusionV2(r: R): string {
  const s = savingsPer1M.read(r);
  const p = premiumPer1M.read(r);
  const n = netSavingsPer1M.read(r);
  if (s === null || p === null || n === null) return "The member waterfall needs the three-lever pricing model (operating savings and the Value Capture Premium).";
  const v = valuePer1M.read(r);
  const after = WATERFALL_BUDGET - n;
  const spend =
    n > 0
      ? `while reducing annual expenditure to ${money(after)}`
      : n < 0
        ? `while annual expenditure rises to ${money(after)}`
        : `while holding annual expenditure at ${money(after)}`;
  const value =
    v === null
      ? "Additional economic benefits from the enhanced capabilities are not included in this calculation."
      : `The enhanced capabilities add a further ${money(v)} of practice contribution.`;
  return `For every $1M of comparable annual operating expenditure, the member realizes ${money(s)} in existing-scope savings and invests ${money(p)} in enhanced capabilities through the Value Capture Premium. The member gains these capabilities ${spend}. ${value}`;
}

/** Version 2 (owner review, 2026-12-16): net savings as a share, the steps reordered, and the owner's wording. */
export const memberValueWaterfallV2: ExhibitDef<R> = {
  ...memberValueWaterfall,
  version: 2,
  conclusion: waterfallConclusionV2,
  metrics: [...memberValueWaterfall.metrics, netPercent],
  periods: WATERFALL_STEPS_V2,
  series: [
    {
      seriesId: "step",
      label: "Annual impact per $1M of comparable spend",
      unit: "usd-k",
      kind: "bar",
      values: (r) => {
        const p = premiumPer1M.read(r);
        return [savingsPer1M.read(r), p === null ? null : -p, netSavingsPer1M.read(r), valuePer1M.read(r)];
      },
    },
  ],
  table: {
    columns: ["Per $1M of comparable spend"],
    rows: (r) => [
      { label: "Operating savings", cells: [savingsPer1M.read(r)], unit: "usd-k" },
      { label: "Capability investment (Value Capture Premium)", cells: [premiumPer1M.read(r) === null ? null : -premiumPer1M.read(r)!], unit: "usd-k" },
      { label: "Net operating savings", cells: [netSavingsPer1M.read(r)], unit: "usd-k" },
      { label: "Economic value realization", cells: [valuePer1M.read(r) ?? NOT_IN_PLAN], unit: valuePer1M.read(r) === null ? "text" : "usd-k" },
      { label: "Total member financial benefit", cells: [totalPer1M.read(r) ?? NOT_IN_PLAN], unit: totalPer1M.read(r) === null ? "text" : "usd-k" },
    ],
  },
};

// ------------------------------------------ 06 the economics of growth

/** Demand growth steps shown, percent. */
export const GROWTH_STEPS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
type GrowthTerms = { B: number; F: number; v: number; w: number; step: number; c: number };
/**
 * One firm's baseline B, fee F and variable shares v and w (decimals), Year 1, with the member capacity schedule
 * (engine 05.21: a tier of c x B at each `step` percent of demand growth; 0 when not entered); null when the variable
 * shares are not entered.
 */
function growthTerms(r: R): GrowthTerms | null {
  // The one-firm basis's member terms are the result's own: the engine blends them by the same mix as `metrics.oneFirm`.
  const m = r.member[0];
  const alt = r.alternatives;
  const vs = alt.variableShares;
  if (!vs || !(vs.baseline > 0 || vs.mlo > 0)) return null;
  const cs = alt.capacitySchedule ?? null;
  return { B: m.baseline, F: m.fee, v: vs.baseline / 100, w: vs.mlo / 100, step: cs?.stepPercent ?? 0, c: (cs?.stepCostPercent ?? 0) / 100 };
}
const tiersAt = (step: number, g: number) => (step > 0 ? Math.floor((g * 100 + 1e-9) / step) : 0);
const conventionalAt = (t: GrowthTerms, g: number) => t.B * (1 + t.v * g) + t.B * t.c * tiersAt(t.step, g);
/** Release 05.21: the member's capacity schedule as the report states it, or null when not entered. */
export function memberCapacitySchedule(r: R): { stepPercent: number; stepCostPercent: number } | null {
  return r.alternatives.capacitySchedule ?? null;
}
const mloAt = (t: { F: number; w: number }, g: number) => t.F * (1 + t.w * g);
/**
 * The demand growth (percent, 0 to 100) at which today's model first costs as much as the MLO, from the one-firm terms:
 * exact without capacity tiers, else the first 0.1% step. The engine leaves the mix-weighted firm's crossover null, so it
 * is taken here from the blended terms.
 */
export function crossoverOf(r: R): number | null {
  const t = growthTerms(r);
  if (!t) return null;
  if (!(t.step > 0)) {
    const d = t.B * t.v - t.F * t.w;
    if (!(d > 0)) return null;
    const g = (t.F - t.B) / d;
    return g >= 0 && g <= 1 ? g * 100 : null;
  }
  for (let i = 0; i <= 1000; i++) if (conventionalAt(t, i / 1000) >= mloAt(t, i / 1000) - 1e-9) return i / 10;
  return null;
}
const advantageAt = (r: R, g: number): number | null => {
  const t = growthTerms(r);
  return t ? conventionalAt(t, g) - mloAt(t, g) : null;
};

const crossover: MetricDef<R> = {
  metricId: "crossover",
  label: "Demand growth at which the MLO costs the same as today's model (one-firm basis)",
  unit: "percent",
  period: "point",
  read: (r) => (growthTerms(r) ? crossoverOf(r) : null),
  format: pct,
  analysis: true,
  empty: "None",
};
const advantage50: MetricDef<R> = { metricId: "advantage50", label: "Annual advantage at 50% demand growth (derived)", unit: "usd-k", period: "year", read: (r) => advantageAt(r, 0.5), format: money, analysis: true, empty: NOT_IN_PLAN };
const advantage100: MetricDef<R> = { metricId: "advantage100", label: "Annual advantage at 100% demand growth (derived)", unit: "usd-k", period: "year", read: (r) => advantageAt(r, 1), format: money, analysis: true, empty: NOT_IN_PLAN };

function growthConclusion(r: R): string {
  const t = growthTerms(r);
  if (!t) return "The economics of growth need the share of today's spend and of the MLO fee that varies with demand; those are not yet in the plan.";
  const a0 = t.B - t.F;
  const a100 = advantageAt(r, 1)!;
  const x = crossover.read(r);
  const start =
    a0 >= 0
      ? `The MLO costs ${money(a0)} less than today's model at today's demand`
      : x !== null
        ? `The MLO costs ${money(-a0)} more at today's demand and the same at ${pct(x)} demand growth`
        : `The MLO costs ${money(-a0)} more at today's demand`;
  const end = a100 >= 0 ? `, and ${money(a100)} less a year if demand doubles.` : `, and still ${money(-a100)} more a year if demand doubles.`;
  return `${start}${end}`;
}

export const memberScaleEconomics: ExhibitDef<R> = {
  exhibitId: "member.scale-economics",
  version: 1,
  engine: "investor-v5",
  title: "Changing the economics of growth",
  question: "Why does the Firm-MSO relationship become more attractive as member demand grows?",
  conclusion: growthConclusion,
  metrics: [crossover, advantage50, advantage100],
  periods: GROWTH_STEPS.map((g) => `${g}%`),
  series: [
    { seriesId: "conventional", label: "Today's model (derived)", unit: "usd", kind: "line", values: (r) => { const t = growthTerms(r); return GROWTH_STEPS.map((g) => (t ? conventionalAt(t, g / 100) : null)); } },
    { seriesId: "mlo", label: "MLO fees (derived)", unit: "usd", kind: "line", values: (r) => { const t = growthTerms(r); return GROWTH_STEPS.map((g) => (t ? mloAt(t, g / 100) : null)); } },
  ],
  table: {
    columns: GROWTH_STEPS.map((g) => `${g}%`),
    rows: (r) => {
      const t = growthTerms(r);
      const row = (f: (g: number) => number | null) => GROWTH_STEPS.map((g) => (t ? f(g / 100) : null));
      return [
        { label: "Today's model, annual cost", cells: row((g) => conventionalAt(t!, g)), unit: "usd" as const },
        { label: "MLO fees, annual", cells: row((g) => mloAt(t!, g)), unit: "usd" as const },
        { label: "Annual advantage", cells: row((g) => advantageAt(r, g)), unit: "usd" as const },
      ];
    },
  },
  dependsOn: {
    outputs: ["member.baseline", "member.fee", "alternatives.variableShares", "alternatives.crossoverGrowth", "alternatives.capacitySchedule"],
    parameters: ["comparableBaseline", "operatingSavings", "capabilityPremium", "variableShareBaseline", "variableShareMlo", "memberCapacityStep", "memberCapacityStepCost"],
  },
  methodology:
    "For the one-firm basis (the mix-weighted firm), today's annual cost B x (1 + v x g) against the MLO fees F x (1 + w x g) as operating demand grows by g, with B the comparable spend, F the Year 1 fee, and v and w the shares of each that vary with demand. The advantage is the difference at the same workload. With a member capacity schedule, today's cost also adds a tier of c x B at each step of demand growth (engine 05.21); without one, the straight lines omit capacity step-ups. Inflation is excluded.",
  qualifications: [ILLUSTRATIVE, "Analysis of the member's economics, never Spaarke revenue."],
  variants: VARIANTS,
  audiences: AUDIENCES,
  status: "approved",
};

/** The text for a crossover of 0: the MLO already costs no more than today's model at today's demand. */
export const LOWER_FROM_DAY_ONE = "Lower from day one";

/**
 * Version 2 (owner, 2026-12-16): when the MLO costs no more than today's model
 * at today's demand, the crossover is 0% and reads "Lower from day one";
 * version 1 read "None", which looked like a missing figure. "None" now means
 * the costs never meet within 100% growth.
 */
const crossoverV2: MetricDef<R> = {
  ...crossover,
  label: "Demand growth from which the MLO costs no more than today's model (one-firm basis)",
  read: (r) => {
    const t = growthTerms(r);
    if (!t) return null;
    return t.B >= t.F ? 0 : crossoverOf(r);
  },
  format: (x) => (x <= 0 ? LOWER_FROM_DAY_ONE : pct(x)),
};

export const memberScaleEconomicsV2: ExhibitDef<R> = {
  ...memberScaleEconomics,
  version: 2,
  metrics: [crossoverV2, advantage50, advantage100],
};

/** The annual advantage at today's demand (derived). */
const advantage0: MetricDef<R> = { metricId: "advantage0", label: "Annual advantage at today's demand (derived)", unit: "usd-k", period: "year", read: (r) => advantageAt(r, 0), format: money, analysis: true, empty: NOT_IN_PLAN };
/** The advantage when demand doubles over the advantage today, each as shown; null unless both are positive. */
const advantageMultiple: MetricDef<R> = {
  metricId: "advantageMultiple",
  label: "Annual advantage when demand doubles over the advantage today, each as shown (derived)",
  unit: "multiple",
  period: "point",
  read: (r) => {
    const a = advantageAt(r, 0);
    const b = advantageAt(r, 1);
    return a !== null && b !== null && shownK(a) > 0 && shownK(b) > 0 ? shownK(b) / shownK(a) : null;
  },
  format: (x) => `${x.toFixed(1)}\u00d7`,
  analysis: true,
  empty: "Not defined",
};

/** The lead under 06's headline (owner wording, 2026-12-16); no figures. */
export const GROWTH_LEAD =
  "Traditionally, expanding a legal practice requires a corresponding expansion of its operating infrastructure, technology and human resources. Spaarke enables members to support increasing operating demand through scalable technology and shared capabilities, creating the potential for operating expenditure to grow substantially more slowly than the practice itself.";

/** "In this scenario" for 06, version 3 (owner wording, 2026-12-16). */
function growthConclusionV3(r: R): string {
  const t = growthTerms(r);
  if (!t) return growthConclusion(r);
  const size = oneFirmAdjective(r);
  const a0 = advantageAt(r, 0)!;
  const a50 = advantageAt(r, 0.5)!;
  const a100 = advantageAt(r, 1)!;
  const first =
    a0 >= 0
      ? `A ${size} firm realizes an annual expenditure advantage of ${money(a0)} at its current level of operating demand.`
      : `At its current level of operating demand, a ${size} firm spends ${money(-a0)} a year more under the MLO than under today's model.`;
  const mid =
    a50 >= 0
      ? `As demand increases by 50%, the advantage ${a0 >= 0 && a50 > a0 ? "grows to" : "is"} ${money(a50)}`
      : `With 50% more demand, the MLO still costs ${money(-a50)} more`;
  const m = advantageMultiple.read(r);
  const times = m !== null && m >= 2 ? `, ${Number.isInteger(m) ? "" : "more than "}${countWord(Math.floor(m))} times the initial advantage` : "";
  const end = a100 >= 0 ? `, reaching ${money(a100)} annually when demand doubles${times}.` : `, and ${money(-a100)} more a year when demand doubles.`;
  return `${first} ${mid}${end}`;
}

/** Version 3 (owner review, 2026-12-16): the advantage today, at +50% and doubled, its multiple, and the owner's wording. */
export const memberScaleEconomicsV3: ExhibitDef<R> = {
  ...memberScaleEconomicsV2,
  version: 3,
  title: "Changing the economics of practice growth",
  conclusion: growthConclusionV3,
  metrics: [...memberScaleEconomicsV2.metrics, advantage0, advantageMultiple],
  series: [
    ...memberScaleEconomicsV2.series,
    { seriesId: "advantage", label: "Annual advantage (derived)", unit: "usd", kind: "line", values: (r) => GROWTH_STEPS.map((g) => advantageAt(r, g / 100)) },
  ],
  methodology: `${memberScaleEconomics.methodology} The multiple is the advantage when demand doubles over the advantage today, each as shown.`,
};

export const PITCH_EXHIBITS = [revenueRecurringV2, msoMemberPaybackV2, scaleRevenueDeliveryV2, memberValueWaterfallV2, memberScaleEconomicsV3] as const;
