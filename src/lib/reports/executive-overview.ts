/**
 * The words of the Executive Financial Summary (visual refinement,
 * 2026-12-14): the header sentence, the capital assessment line, each
 * exhibit's insight headline and the trough window of the capital chart.
 *
 * Every number is read from the canonical exhibits (their metrics and series)
 * and the deterministic funding assessment; this module only words and rounds
 * them, including the short description under each exhibit card
 * (`exhibitDescriptions`). A headline is positive only when the scenario's results support it:
 * each has a truthful alternative for negative, flat or unfunded results.
 * A shortfall is never softened because it is small. Engine amounts are $K.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { money } from "@/components/scenario/format";
import type { Audience, ExhibitDef } from "./types";
import type { FundingStatus } from "./funding-assessment";
import {
  capitalAssessment,
  summaryCapital,
  summaryKpis,
  summaryNetwork,
  summaryOperatingLeverage,
  summaryTrajectory,
  summaryUnitEconomics,
} from "./exhibits/summary-dashboard";
import { scaleOperatingLeverage } from "./exhibits/scale-operating-leverage";
import { memberFeeBridge } from "./exhibits/member-fee-bridge";
import { memberValueCapture } from "./exhibits/member-value-capture";
import { msoMaturity } from "./exhibits/mso-maturity";
import { networkAnnualRevenue } from "./exhibits/network-annual-revenue";
import { financeContributionBridge, msoContractYear, scaleSeasonedMargin } from "./exhibits/story";
import { memberScaleEconomicsV3 as memberScaleEconomics, memberValueWaterfallV2 as memberValueWaterfall, msoMemberPaybackV2 as msoMemberPayback, primarySize, revenueRecurringV2 as revenueRecurring, scaleRevenueDeliveryV2 as scaleRevenueDelivery, sizeLabel } from "./exhibits/pitch";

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

/** Money from $K, at most one decimal (owner, 2026-12-16: more suggests precision a forecast does not have): $7.3M, $288K. */
export function moneyK(k: number): string {
  return money(k);
}

/** A rounded amount for the funding gaps: $50K, $1.2M. No "~" (owner, 2026-12-16): the rounding is plain from the figure. */
export function approxK(k: number): string {
  const n = Math.abs(k * 1000);
  if (n >= 1e6) return `$${(Math.round(n / 1e5) / 10).toFixed(1)}M`;
  if (n >= 1e4) return `$${Math.round(n / 1e4) * 10}K`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${Math.round(n)}`;
}

/** A rounded amount for the member and Firm-MSO figures: $1.7M, $218K; negative as -$218K. No "~" and at most one decimal (owner, 2026-12-16). */
export function approxSig(k: number): string {
  const n = Math.abs(k * 1000);
  const s = n >= 999_500 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;
  return k < 0 && Math.round(n) > 0 ? `-${s}` : s;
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

/**
 * The header's one sentence (owner wording, 2026-12-16): "In our Plan Case,
 * by Year 5 we add N Firm-MSO members, earn $X in revenue, are cash flow
 * positive by Month M, and generate $Y in EBITDA at a Z% margin." `caseName`
 * names the case ("our Plan Case"); without it the sentence speaks of "this
 * scenario", since an investor's edited scenario is not the plan. Each clause
 * has its truthful alternative: no revenue, no sustained positive cash flow,
 * an EBITDA loss.
 */
/**
 * The header sentence's case, from the selected plan's label (owner, 2026-12-16):
 * "Plan Case" reads "the Plan Case scenario"; an investment case after " · " is left out. A label's note in parentheses is
 * dropped; with no plan selected it reads "your scenario".
 */
export function scenarioCaseName(label: string | null | undefined): string {
  const name = (label ?? "").split(" · ")[0].replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!name || /^your scenario$/i.test(name)) return "your scenario";
  return `the ${name} scenario`;
}

export function headerSentence(r: R, caseName = "this scenario"): string {
  const revenue = read(summaryKpis, "revenue5", r);
  const ebitda = read(summaryKpis, "ebitda5", r);
  const margin = read(summaryKpis, "ebitdaMargin5", r);
  const live = read(summaryKpis, "firms5", r);
  const signed = read(revenueRecurring, "signed5", r);
  const lead = `In ${caseName}, by Year 5`;
  if (revenue === null || revenue <= 0) return `${lead} the network earns no recognized revenue.`;
  const members =
    signed === null || signed <= 0
      ? "we add no Firm-MSO members"
      : live !== null && live !== signed
        ? `we add ${count(signed)} Firm-MSO members (${count(live)} operating)`
        : `we add ${count(signed)} Firm-MSO members`;
  const sustained = read(summaryKpis, "cashPositive", r);
  const cash = sustained === null ? "are not yet cash flow positive within 60 months" : `are cash flow positive by Month ${sustained}`;
  const earn =
    ebitda === null
      ? "report no operating EBITDA"
      : ebitda > 0 && margin !== null
        ? `generate ${moneyK(ebitda)} in operating EBITDA at a ${text(summaryKpis, "ebitdaMargin5", r)} margin`
        : `run an operating EBITDA loss of ${moneyK(Math.abs(ebitda))}`;
  return `${lead} ${members}, earn ${moneyK(revenue)} in revenue, ${cash}, and ${earn}.`;
}

export type CapitalConclusion = {
  kind: "sustainable" | "below-zero" | "reserve" | "not-sustainable" | "unavailable";
  tone: OverviewTone;
  text: string;
  /** A second sentence under the conclusion; only when the plan reaches sustainability. */
  note?: string;
};

/** The lead under the sensitivities' headline (owner wording, 2026-12-16); no figures. */
export const SENSITIVITY_LEAD =
  "Spaarke\u2019s sensitivity analysis identifies the operating assumptions that have the greatest impact on capital requirements by testing how changes in key variables affect financial outcomes. Importantly, many of these variables are within management\u2019s operational and commercial control, including member activation, contractual payment terms, transformation effectiveness and the pace of expansion. The Firm-MSO operating structure enables Spaarke to monitor performance at the individual member level, identify deviations from plan and adjust the deployment of resources and capital. Scenario Lab provides the framework for ongoing performance assessment, risk management and informed capital allocation.";

/**
 * Each sensitivity case's display title and the change it makes, in the owner's words (2026-12-16),
 * keyed by the engine's case label. A label not listed shows as it is, with no second line.
 */
export const SENSITIVITY_CASE_TEXT: Record<string, [string, string]> = {
  "Collection lag +1 month": ["Collection delay", "One additional month"],
  "Launch expense +$100K": ["Member launch expense", "$100K additional expense"],
  "Process efficiency gain 10 points lower": ["Transformation efficiency", "10 percentage points lower"],
  "Launch delay +3 months": ["Member launch delay", "Three additional months"],
  "Activation ramp +3 months": ["Member activation", "Three additional months"],
  "Central direct budget +15%": ["Central operating budget", "15% higher"],
  "Transformation 6 months longer": ["Transformation period", "Six additional months"],
  "Operating savings +5 points": ["Member operating savings", "5 percentage points higher"],
  "Price at the comparable baseline": ["Pricing", "At the comparable baseline"],
  "Staffing and AI cost +15%": ["Staffing and AI cost", "15% higher"],
  "Readiness delayed 6 months": ["Member readiness", "Six additional months"],
};

/**
 * The management lever under each sensitivity (owner mock, 2026-12-16), keyed by the engine's case label.
 * A label not listed shows no lever line.
 */
export const SENSITIVITY_LEVER: Record<string, string> = {
  "Collection lag +1 month": "Billing terms and collection discipline",
  "Launch expense +$100K": "Transition scope and investment controls",
  "Process efficiency gain 10 points lower": "Validate delivery economics before scaling",
  "Launch delay +3 months": "Stagger activation and resource commitments",
  "Activation ramp +3 months": "Stagger activation and resource commitments",
  "Central direct budget +15%": "Milestone-based organizational expansion",
  "Transformation 6 months longer": "Validate delivery economics before scaling",
  "Operating savings +5 points": "Pricing discipline at signing",
  "Price at the comparable baseline": "Pricing discipline at signing",
  "Staffing and AI cost +15%": "Delivery cost controls",
  "Readiness delayed 6 months": "Stagger activation and resource commitments",
};

/**
 * The proposed capital deployment framework beside the sensitivities (owner, 2026-12-16), in place of the
 * combined downside requirement: a management process, so it carries no figures.
 */
export const CAPITAL_DEPLOYMENT = {
  title: "Disciplined capital deployment",
  subtitle: "Proposed management framework",
  steps: [
    ["Establish", "Activate the initial Firm-MSOs and measure actual delivery economics."],
    ["Validate", "Confirm member margins, service quality, cash recovery and commercial adoption."],
    ["Assess", "Evaluate liquidity, central capacity and the economics of the next member cohort."],
  ] as [string, string][],
  question: "Are operating and financial thresholds met?",
  yes: ["Yes: accelerate", "Commit capital to the next member cohort."] as [string, string],
  no: ["No: adjust", "Improve economics, defer expansion and protect liquidity."] as [string, string],
};

/**
 * The Sensitivities card's "In this scenario" (owner, 2026-12-16): the case that moves the capital requirement
 * most on its own and whether any single case takes cash below zero. The combined downside is not quoted here.
 */
export function sensitivityDescription(r: Pick<R, "tornado">): string {
  const top = r.tornado.ranked[0];
  if (!top) return "No sensitivity cases ran for this scenario.";
  const [title, change] = SENSITIVITY_CASE_TEXT[top.label] ?? [top.label, ""];
  const amount = `$${(Math.abs(top.needDelta) / 1000).toFixed(1)}M`;
  const lead = `${title} moves the capital requirement most on its own: ${change ? `${change.charAt(0).toLowerCase()}${change.slice(1)} ` : ""}${top.needDelta >= 0 ? "adds" : "removes"} ${amount}.`;
  const below = r.tornado.ranked.filter((x) => x.firstBreachMonth !== null).map((x) => (SENSITIVITY_CASE_TEXT[x.label] ?? [x.label])[0]);
  const cash = below.length
    ? `With the scenario's funding, cash goes below zero under ${below.join(", ")}.`
    : "With the scenario's funding, cash stays above zero in every case on its own.";
  return `${lead} ${cash}`;
}

/** The lead under 04's headline (owner wording, 2026-12-16); no figures. */
export const CAPITAL_LEAD =
  "Initial capital establishes Spaarke\u2019s technology foundation, operating infrastructure and member network. As recurring operating contribution grows and member investments are recovered, the business is designed to increasingly finance its own expansion.";

/** The owner's line under a sustainable capital conclusion (2026-12-16). True only when the scenario reaches sustained positive cash flow. */
export const SUSTAINABILITY_NOTE =
  "Spaarke is designed to reach financial sustainability through recurring operating relationships. Additional capital can accelerate member acquisition, transformation and market expansion rather than fund continuing operating losses.";

/**
 * The capital sufficiency conclusion under the four KPIs (owner spec 4.4,
 * 2026-12-14), read from the engine's funding assessment, never recomputed.
 * The scenario's funding is one initial event (a fixed seed or the month 1
 * raise), so "initial capitalization" is the selected funding with no later
 * round. Only a scenario that keeps cash at or above zero and above the
 * minimum liquidity through month 60 and reaches sustained positive monthly
 * cash flow reads as supported; the other outcomes are named apart. Exact
 * gaps and months stay in 06 and its report.
 */
export function capitalConclusion(r: R): CapitalConclusion {
  const trough = read(summaryCapital, "trough", r);
  if (trough === null) return { kind: "unavailable", tone: "caution", text: "The capital sufficiency assessment is not available for this scenario." };
  const a = capitalAssessment(r);
  if (a.status === "funded") {
    const needed = read(summaryKpis, "capitalNeeded", r);
    const selected = read(summaryKpis, "fundingSelected", r);
    const month = monthShort(a.sustainedMonth, "N/A");
    return {
      kind: "sustainable",
      tone: "good",
      text:
        needed === null || selected === null
          ? "Initial capitalization supports the modeled path to financial sustainability."
          : `The ${moneyK(selected)} of initial funding carries the plan: it needs ${moneyK(needed)}, and operating cash flow is positive from ${month} onward.`,
      note: SUSTAINABILITY_NOTE,
    };
  }
  if (!a.sustainable)
    return {
      kind: "not-sustainable",
      tone: "risk",
      text: `Sustained positive cash flow is not achieved within the 60-month horizon${a.aboveZero ? "" : `, and cash falls below zero in ${monthShort(a.firstNegativeMonth, "N/A")}`}.`,
    };
  if (!a.aboveZero)
    return { kind: "below-zero", tone: "caution", text: `Additional funding required: with the selected initial capitalization, cash falls below zero in ${monthShort(a.firstNegativeMonth, "N/A")}.` };
  return { kind: "reserve", tone: "caution", text: "Liquidity reserve not maintained: cash stays above zero but falls below the minimum liquidity." };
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
      facts.push(`${approxK(gapZero)} shortfall`, `First negative cash: ${monthShort(a.firstNegativeMonth, "None")}`);
      if (gapMin > gapZero) facts.push(`${approxK(gapMin)} to hold the minimum liquidity`);
    } else {
      facts.push(`${approxK(gapMin)} shortfall to the minimum liquidity`, lowest);
    }
  } else {
    facts.push("Sustained positive cash flow: Not within 60 months");
    if (gapZero > 0) facts.push(`${approxK(gapZero)} shortfall`, `First negative cash: ${monthShort(a.firstNegativeMonth, "None")}`);
    else facts.push(lowest);
  }
  facts.push(liquidity);
  return facts;
}

export function executiveOverview(r: R, caseName?: string): ExecutiveOverview {
  const a = capitalAssessment(r);
  return {
    narrative: headerSentence(r, caseName),
    cards: [
      { id: "revenue5", label: "Revenue at Y5", value: text(summaryKpis, "revenue5", r) },
      { id: "ebitda5", label: "Operating EBITDA at Y5", value: text(summaryKpis, "ebitda5", r) },
      // Owner review (2026-12-16): the EBITDA margin replaces the capital needed, which moves to the capital card.
      { id: "ebitdaMargin5", label: "EBITDA margin at Y5", value: text(summaryKpis, "ebitdaMargin5", r, "Not defined") },
      { id: "cashPositive", label: "Cash flow positive from", value: text(summaryKpis, "cashPositive", r) },
    ],
    assessment: { status: a.status, tone: TONES[a.status], label: ASSESSMENT_LABEL[a.status], facts: assessmentFacts(r) },
  };
}

export type ExhibitHeadlines = {
  /** The six pitch exhibits (2026-12-16). */
  recurring: string;
  payback: string;
  operating: string;
  value: string;
  growth: string;
  /** The investor story's cards (2026-12-16, first layout). */
  firm: string;
  portfolio: string;
  parent: string;
  risks: string;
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
  const story = storyHeadlines(r);
  return { ...story, ...pitchHeadlines(r), commercial, financial, member, unitEconomics, leverage, capital: storyCapital(r) ?? capital, investment };
}

/** The headlines of the six pitch exhibits, each with its truthful alternatives. */
function pitchHeadlines(r: R): Pick<ExhibitHeadlines, "recurring" | "payback" | "operating" | "value" | "growth"> {
  const crr5 = read(revenueRecurring, "crr5", r);
  const recurring = crr5 === null || crr5 <= 0 ? "No recurring revenue is contracted within five years." : "Building a durable recurring revenue base.";
  const months = read(msoMemberPayback, "payback", r);
  const size = sizeLabel(primarySize(r)).toLowerCase();
  const payback =
    r.metrics.bySize[primarySize(r)] === undefined
      ? "No Firm-MSO of the main size is in the scenario."
      : months === null
        ? `A ${size} Firm-MSO does not recover its investment within 60 months.`
        : `A ${size} Firm-MSO recovers its investment within ${count(months)} months of signing.`;
  const g1 = read(scaleRevenueDelivery, "grossMargin1", r);
  const g5 = read(scaleRevenueDelivery, "grossMargin5", r);
  const operating =
    g5 === null ? "The network earns no Year 5 revenue to show a margin on." : g1 !== null && g5 > g1 ? "Scaling through technology, not headcount." : "Delivery cost keeps pace with revenue; the margin does not widen.";
  const net = read(memberValueWaterfall, "netSavings", r);
  const value =
    net === null ? "The member waterfall needs the three-lever pricing model." : net >= 0 ? "From cost savings to strategic value creation." : "The member pays more than today before the value of new capabilities.";
  const a100 = read(memberScaleEconomics, "advantage100", r);
  const growth =
    a100 === null
      ? "The economics of growth are not yet in the plan."
      : a100 > 0
        ? // Owner wording (2026-12-16) when the advantage grows with demand.
          a100 > (read(memberScaleEconomics, "advantage0", r) ?? 0)
          ? "Changing the economics of practice growth."
          : "The relationship becomes more valuable as member demand grows."
        : "Growth in demand does not yet favor the MLO.";
  return { recurring, payback, operating, value, growth };
}

/** The story's capital headline when the funding carries the plan; otherwise the standing headline. */
function storyCapital(r: R): string | null {
  // Owner wording (2026-12-16), only when the selected funding carries the plan.
  return capitalAssessment(r).status === "funded" ? "Building a business that can fund its own growth." : null;
}

/** The headlines of the investor story's new cards, each with its truthful alternatives. */
function storyHeadlines(r: R): Pick<ExhibitHeadlines, "firm" | "portfolio" | "parent" | "risks"> {
  const m1 = read(msoContractYear, "cyMargin1", r);
  const mN = read(msoContractYear, "cyMarginLast", r);
  const last = read(msoContractYear, "cyLast", r);
  const firm =
    m1 === null || mN === null || last === null
      ? "No Firm-MSO margin by contract year is defined."
      : last < 2
        ? "No Firm-MSO reaches a second contract year within five years."
        : mN > m1
          ? m1 < 0
            ? "A Firm-MSO turns profitable as its transformation takes hold."
            : "Each Firm-MSO grows more profitable every contract year."
          : "Firm-MSO margins do not rise with contract year.";
  const blended = read(scaleSeasonedMargin, "blended5", r);
  const seasoned = read(scaleSeasonedMargin, "seasoned5", r);
  const portfolio =
    blended === null
      ? "The network earns no Year 5 revenue to show a margin on."
      : seasoned === null
        ? "Too few Firm-MSOs mature within five years to show a seasoned margin."
        : seasoned > blended
          ? "Growth holds the blended margin down; seasoned Firm-MSOs show where it goes."
          : "New Firm-MSOs do not hold the network margin down.";
  const a = r.network.annual[4];
  const parent =
    a.gross > a.central + a.launchExpense
      ? "Firm-MSO contribution covers the parent's costs and becomes EBITDA."
      : "Firm-MSO contribution does not yet cover central SG&A and launch cost.";
  // Owner wording (2026-12-16): the strip's headline names what it shows, whatever the ranking.
  const risks = "Understanding the assumptions that drive capital requirements.";
  return { firm, portfolio, parent, risks };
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

export type ExhibitDescriptions = ExhibitHeadlines;

/** A series value at a period, or null. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const at = (e: ExhibitDef<any>, id: string, r: R, i: number): number | null => {
  const v = series(e, id, r)[i];
  return finite(v) ? v : null;
};
const moneyOr = (k: number | null) => (k === null ? "N/A" : moneyK(k));
const count = (n: number | null) => (n === null ? "N/A" : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));

/**
 * What each exhibit card shows, in one to three sentences, for its "Why this
 * matters" disclosure. Read from the same canonical exhibits the card draws;
 * every number goes through the exhibits' own formats or the rounding helpers
 * above, and each case (growth or none, profit or loss, funded or short) has
 * its own truthful wording. Block 07 shows figures to staff only, so for every
 * other audience its description says so and names no figure.
 */
export function exhibitDescriptions(r: R, audience: Audience = "investor"): ExhibitDescriptions {
  // 01: the network's counts and recognized revenue.
  const live1 = at(summaryNetwork, "live", r, 0);
  const live5 = at(summaryNetwork, "live", r, 4);
  const full5 = read(summaryNetwork, "fullScope5", r);
  const rev1 = at(networkAnnualRevenue, "revenue", r, 0);
  const rev5 = read(networkAnnualRevenue, "revenue5", r);
  const activated = `${count(full5)} of them ${full5 === 1 ? "is" : "are"} fully activated`;
  const network =
    live5 === null || live5 <= 0
      ? "No Firm-MSOs are operating at the end of Year 5."
      : live1 !== null && live5 > live1
        ? `Operating Firm-MSOs grow from ${count(live1)} at the end of Year 1 to ${count(live5)} at the end of Year 5, and ${activated}.`
        : `At the end of Year 5, ${count(live5)} ${live5 === 1 ? "Firm-MSO is" : "Firm-MSOs are"} operating, against ${count(live1)} at the end of Year 1, and ${activated}.`;
  const revenue =
    rev5 === null || rev5 <= 0
      ? "The network earns no recognized revenue in Year 5."
      : `Recognized revenue moves from ${moneyOr(rev1)} in Year 1 to ${text(networkAnnualRevenue, "revenue5", r)} in Year 5, from the fees each operating Firm-MSO pays.`;
  const commercial = `${network} ${revenue}`;

  // 02: revenue, gross profit and operating EBITDA, with the margin.
  const ebitda = series(summaryTrajectory, "ebitda", r);
  const t1 = at(summaryTrajectory, "revenue", r, 0);
  const t5 = at(summaryTrajectory, "revenue", r, 4);
  const e1 = at(summaryTrajectory, "ebitda", r, 0);
  const e5 = at(summaryTrajectory, "ebitda", r, 4);
  const firstPositive = ebitda.findIndex((v) => finite(v) && v >= 0);
  const turn =
    firstPositive < 0
      ? "Operating EBITDA stays negative in every year of the five."
      : firstPositive === 0
        ? "Operating EBITDA is positive from Year 1."
        : `Operating EBITDA is negative through Year ${firstPositive} and turns positive in Year ${firstPositive + 1}.`;
  const margin5 = read(summaryTrajectory, "ebitdaMargin5", r);
  const financial = [
    `Revenue moves from ${moneyOr(t1)} in Year 1 to ${moneyOr(t5)} in Year 5, and operating EBITDA from ${moneyOr(e1)} to ${moneyOr(e5)}, before capex and tax.`,
    turn,
    margin5 === null ? "No Year 5 EBITDA margin is defined without revenue." : `The Year 5 operating EBITDA margin is ${text(summaryTrajectory, "ebitdaMargin5", r)}.`,
  ].join(" ");

  // 03: the member's fee and the Value Capture Premium.
  const fee = read(memberFeeBridge, "fee", r);
  const vcp = read(memberValueCapture, "vcpYear1", r);
  const member =
    fee === null || fee <= 0
      ? "The scenario produces no contracted fee for the member in Year 1, so there is no fee to compare with its baseline."
      : `A member firm pays an annual contracted fee of ${approxSig(fee)} in Year 1. ${
          vcp === null
            ? "No Value Capture Premium is defined for this scenario."
            : vcp < 0
              ? `The Value Capture Premium against the member's comparable baseline is negative in Year 1, at ${approxSig(vcp)}; it is analysis, not revenue.`
              : `The Value Capture Premium of ${approxSig(vcp)} is the member's own analysis against its comparable baseline; it is part of the fee, not additional group revenue.`
        }`;

  // 04: the representative Firm-MSO's fee split and margin path.
  const fee1 = read(summaryUnitEconomics, "msoFee1", r);
  const cost1 = read(summaryUnitEconomics, "msoCost1", r);
  const gross1 = read(summaryUnitEconomics, "msoGross", r);
  const m1 = read(summaryUnitEconomics, "msoMargin1", r);
  const m5 = read(summaryUnitEconomics, "msoMargin5", r);
  const unitEconomics =
    fee1 === null || fee1 <= 0 || cost1 === null
      ? "No Year 1 fee is defined for the representative Firm-MSO, so no fee split or gross margin is shown."
      : [
          `A representative Firm-MSO earns a Year 1 contracted fee of ${approxSig(fee1)} against delivery cost of ${approxSig(cost1)}, ${text(summaryUnitEconomics, "msoCostShare1", r)} of the fee.`,
          gross1 !== null && gross1 < 0
            ? `That is a Year 1 gross loss of ${approxSig(-gross1)}, before central cost.`
            : `That leaves a Year 1 gross profit of ${gross1 === null ? "N/A" : approxSig(gross1)}, before central cost.`,
          m1 === null || m5 === null
            ? "The gross margin path is not defined."
            : `Gross margin moves from ${text(summaryUnitEconomics, "msoMargin1", r)} in Year 1 to a Year 5 target of ${text(summaryUnitEconomics, "msoMargin5", r)}, a change of ${text(summaryUnitEconomics, "msoMarginChange", r)}.`,
        ].join(" ");

  // 05: the Firm-MSO and enterprise views of leverage.
  const g5 = at(scaleOperatingLeverage, "gross", r, 4);
  const c5 = at(scaleOperatingLeverage, "central", r, 4);
  const firmLevel =
    read(msoMaturity, "msoMargin1", r) === null || read(msoMaturity, "msoMargin5", r) === null
      ? "At the Firm-MSO level, no gross margin is defined."
      : `At the Firm-MSO level, the fee and delivery cost lines give a gross margin of ${text(msoMaturity, "msoMargin1", r)} in Year 1 and ${text(msoMaturity, "msoMargin5", r)} in Year 5 (Years 2 to 5 are targets).`;
  const share5 = read(summaryOperatingLeverage, "centralShare5", r);
  const enterprise =
    g5 === null || c5 === null
      ? "At the enterprise level, Year 5 gross profit or central operating expense is not available."
      : `At the enterprise level, Year 5 network gross profit is ${moneyK(g5)} against central operating expense of ${moneyK(c5)}${
          share5 === null ? ", with no revenue to express central expense as a share of" : `, which is ${text(summaryOperatingLeverage, "centralShare5", r)} of revenue`
        }.`;
  const leverage = `${firmLevel} ${enterprise}`;

  // 06: funding, the trough and the month cash flow turns.
  const a = capitalAssessment(r);
  const troughMonth = read(summaryCapital, "troughMonth", r);
  const trough = read(summaryCapital, "trough", r);
  const gapZero = read(summaryCapital, "gapToZero", r) ?? 0;
  const selected = read(summaryCapital, "capitalSelected", r);
  const low =
    trough === null
      ? "The lowest cash balance is not available."
      : `With ${selected === null ? "the selected funding" : `selected funding of ${moneyK(selected)}`}, cash reaches its lowest point, ${moneyK(trough)}, in ${monthShort(troughMonth, "N/A")}${
          a.firstNegativeMonth !== null && a.firstNegativeMonth !== undefined ? `, after first falling below zero in ${monthShort(a.firstNegativeMonth, "N/A")}` : ""
        }.`;
  const sustain =
    a.sustainedMonth === null || a.sustainedMonth === undefined
      ? "Monthly cash flow does not turn sustainably positive within 60 months."
      : `Monthly cash flow stays positive from ${monthShort(a.sustainedMonth, "N/A")}.`;
  const gap = gapZero > 0 ? ` Keeping cash above zero needs ${approxK(gapZero)} more.` : "";
  const needed = read(summaryKpis, "capitalNeeded", r);
  // Owner wording (2026-12-16) when cash stays above zero; the facts as they are otherwise.
  const capital =
    needed !== null && selected !== null && trough !== null && trough >= 0
      ? `The modeled operating plan requires ${moneyK(needed)} in initial capital before a liquidity reserve. With ${moneyK(selected)} in selected funding, the business maintains a minimum cash balance of ${moneyK(trough)} and ${
          a.sustainedMonth === null || a.sustainedMonth === undefined
            ? "monthly operating cash flow does not turn sustainably positive within 60 months"
            : `achieves sustained positive monthly operating cash flow from Month ${a.sustainedMonth}`
        }.`
      : `${low} ${sustain}${gap}`;

  // 07: staff only.
  const ebitda5 = read(summaryKpis, "ebitda5", r);
  const investment =
    audience !== "staff"
      ? "This exhibit shows no figures to investors."
      : ebitda5 === null || ebitda5 <= 0
        ? `Year 5 operating EBITDA is ${moneyOr(ebitda5)}, so an earnings-based enterprise value is not meaningful for this scenario.`
        : `Illustrative enterprise values apply a range of hypothetical multiples to Year 5 operating EBITDA of ${moneyK(ebitda5)}. They are not market evidence, a forecast or investor proceeds.`;

  return {
    recurring: revenueRecurring.conclusion(r),
    payback: msoMemberPayback.conclusion(r),
    operating: scaleRevenueDelivery.conclusion(r),
    value: memberValueWaterfall.conclusion(r),
    growth: memberScaleEconomics.conclusion(r),
    firm: msoContractYear.conclusion(r),
    portfolio: scaleSeasonedMargin.conclusion(r),
    parent: financeContributionBridge.conclusion(r),
    risks: sensitivityDescription(r),
    commercial,
    financial,
    member,
    unitEconomics,
    leverage,
    capital,
    investment,
  };
}

/**
 * Block 04's firm mix, productivity and cost retirement detail, shown in its
 * "Why this matters" after the description (Ralph's UAT, 2026-12-14; it was
 * a disclosure of its own): the unit economics exhibit's own conclusion, the
 * Year 1 economics by firm size and the margin path, one sentence per item.
 * Wording only: the sentences are the exhibit's, split where one ends. The
 * composite conclusion repeats itself and restates the description above it,
 * so repeats are dropped (owner UAT, 2026-12-14): the Year 1 fee and margin
 * sentence, the Year 1 to Year 5 margin path, the Year 1 by-size line (the
 * Year 1 to Year 5 by-size line includes it) and the standalone "target"
 * reminder (the by-size line carries it).
 */
const RESTATED = [/^One Firm-MSO /, /^Gross margin is targeted/, /^By firm size, Year 1 /, /^The expansion is a target/];
export function unitEconomicsDetail(r: R): string[] {
  const seen = new Set<string>();
  return summaryUnitEconomics
    .conclusion(r)
    .split(/(?<=\.)\s+(?=[A-Z])/)
    .map((t) => t.trim())
    .filter((t) => t && !RESTATED.some((x) => x.test(t)) && !seen.has(t) && seen.add(t));
}
