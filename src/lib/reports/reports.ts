/**
 * Investor report definitions R0 to R6 (BP-03 task 030).
 *
 * Each report answers one business question with exhibits from the registry
 * and keeps the lab's existing models as expandable evidence. The eleven
 * model ids stay link-stable: `?view=<model>` opens the report that owns the
 * model as evidence (`reportForModel`).
 *
 * Exhibit lists grow as tasks 031 to 033 and 071 register exhibits; a report
 * lists only registered exhibits (tested).
 */
import type { ReportDef } from "./types";

const INVESTOR: ReportDef["audiences"] = ["investor", "investor-plan", "staff"];

export const INVESTOR_REPORTS: ReportDef[] = [
  {
    reportId: "summary",
    version: 3,
    title: "Executive Financial Summary",
    question: "What does this scenario add up to?",
    description: "From commercial opportunity to enterprise value: the scenario's headline metrics, trajectory, unit economics, operating leverage and capital sufficiency, with a link into each report.",
    // The executive dashboard (task 101) first; the headline table last, as the collapsed Financial Metrics.
    exhibits: ["summary.kpis", "summary.trajectory", "summary.network", "summary.unit-economics", "summary.operating-leverage", "summary.capital", "summary.headlines"],
    evidence: [],
    methodology:
      "Every figure on this page is taken from the reports that follow, for the same scenario. With a firm mix, the one-firm figures (the fee, the Value Capture Premium and the Firm-MSO's margin) are the mix-weighted average firm; with every firm Medium they are the base terms.",
    disclosures: ["Illustrative scenario, not a forecast or an offer of securities."],
    audiences: INVESTOR,
  },
  {
    reportId: "member-value",
    version: 5,
    title: "Member Value",
    question: "Why will firms join?",
    description: "What a member firm pays, what it gains in capability and capacity, and how that compares with building the capability itself.",
    // Owner brief "02 Member Value" (2026-12-16): four questions in order. The Value Capture Premium and net savings
    // merge into the economics of membership (the fee bridge); the Capability Dividend analysis waits for defensible inputs.
    // member.value-capture stays listed: its premium is the canonical source the summary headline, metrics and Builder read.
    // Round 2 working review, revision 04 (2026-12-16): a three-column waterfall with the Capability Dividend as text, the
    // commercial basis as a sentence (its components moved here, to Assumptions), and growth led by the annual advantage.
    exhibits: ["member.value-waterfall", "member.fee-bridge", "member.value-capture", "member.alternatives", "member.scale-economics"],
    evidence: ["member"],
    methodology:
      "The fee comes from the scenario's quote; the comparison uses the member's comparable spend. With a firm mix, the headline figures are the mix-weighted average firm and each size is shown on its own terms. The fee's commercial basis: the foundation (core platform, governance and operating infrastructure), contracted operating capacity (workload and operating footprint), enhanced capabilities (technology, AI and legal engineering) and service assurance (agreed quality, responsiveness and accessibility). Over five years, maintaining today is the comparable spend as it grows; building independently adds the entered build running cost each year and its upfront cost in Year 1, with no efficiencies modeled; managed operations is the contracted fee plus the transition cost in Year 1. The economics of growth hold the shares of today's spend and of the fee that vary with demand fixed, without capacity step-ups or inflation. The Value Capture Premium and the Capability Dividend are analysis, never revenue.",
    disclosures: ["Illustrative scenario, not a forecast."],
    audiences: INVESTOR,
  },
  {
    reportId: "mso-profitability",
    version: 6,
    title: "Firm-MSO Profitability",
    question: "Can Spaarke deliver profitably?",
    description:
      "One Firm-MSO at full scope, before Spaarke central cost: the member investment and its recovery, the contracted fee against delivery cost, the margin path as delivery matures, and how productivity becomes realized cost reduction.",
    // Owner decision (2026-12-16): the headline is the full-scope run-rate margin (report-headlines.ts), the same basis as
    // sections 02 and 03. mso.contract-year (version 2) is the recognized-fee margin, a different metric, on the Data tab only.
    // Owner brief "03 Firm-MSO Profitability" (2026-12-16): four sections in order. Investment and payback, one Firm-MSO's
    // economics, margin transformation (the contract-year view merged in as a separately labeled basis), then productivity.
    exhibits: ["mso.member-payback", "mso.unit-economics", "mso.maturity", "mso.contract-year", "mso.released-hours"],
    evidence: ["maturity", "workflow"],
    methodology:
      "Delivery cost is planned line by line, independent of price. Cost improvement applies only after readiness and retirement; released hours count as savings only when spend is removed. With a firm mix, the headline figures are the mix-weighted average Firm-MSO and each size is shown on its own terms.",
    disclosures: [
      "Margin expansion is a target, not a result.",
      // Round 2 (owner review, 2026-12-16): section 01's long footnotes move here.
      "Cash recovery follows one Firm-MSO's own cash: fees as collected, less delivery cost (which carries the transformation), the launch cost and working capital, each once. Acquisition spend and Spaarke central cost are excluded and capex is not modeled, so it is not a full payback on member investment.",
      "Launch investment is the launch cost alone. The model's total member investment adds working capital and the operating losses before contribution turns positive; neither includes acquisition spend. Peak cash exposure is the deepest point of the cumulative cash line, not an addition to the investment.",
    ],
    audiences: INVESTOR,
  },
  {
    reportId: "enterprise-scale",
    version: 7,
    title: "Enterprise Scale",
    question: "Can the network scale?",
    description: "The member network, operating leverage, recurring revenue, portfolio maturity and commercial execution, with the top-down check against a revenue target.",
    // Owner brief "04 Enterprise Scale" (2026-12-16), reordered by the Round 2 working review v04 (2026-12-16): the member
    // network leads, then operating leverage, recurring revenue, portfolio maturity and commercial execution. Revenue against
    // delivery cost moved to Financial Performance (owner decision 2026-12-16); the top-down target stays listed until
    // Business Planning carries it.
    exhibits: ["network.annual-revenue", "scale.operating-leverage", "revenue.recurring", "scale.seasoned-margin", "scale.launch-feasibility", "scale.top-down"],
    evidence: ["network", "scale", "capacity", "portfolio", "acquisition"],
    methodology:
      "Revenue sums the fees each Firm-MSO earns by month, each on the terms of its size in the firm mix. Launches come from one driver: the launch plan, the acquisition funnel or the Year 5 revenue target. Central cost follows one source at a time: the budget or the capacity rule.",
    disclosures: ["Launch counts are targets before delays, not guaranteed live counts."],
    audiences: INVESTOR,
  },
  {
    reportId: "financial-performance",
    version: 4,
    title: "Financial Performance",
    question: "How does scale translate into earnings?",
    description: "How member contribution becomes consolidated earnings and cash: growth and profitability, the bridge to operating EBITDA, revenue against delivery cost and margins, and revenue to cash.",
    // Owner brief "05 Financial Performance" (2026-12-16): growth and profitability leads (its conclusion heads the report), then
    // the Year 5 bridge to EBITDA, margin expansion and cash conversion. The margins section reads the summary's operating
    // leverage metrics; the annual P&L, the cash conversion schedule and the monthly schedule stay on the Data tab.
    // Revenue against delivery cost (scale.revenue-delivery) moved here from Enterprise Scale (owner decision 2026-12-16): section 03.
    exhibits: ["finance.five-year-summary", "finance.contribution-bridge", "scale.revenue-delivery", "finance.revenue-to-cash"],
    evidence: ["budget"],
    methodology:
      "Operating EBITDA is before capex and tax. Capital expenditure with straight-line depreciation, income tax with losses carried forward, days payable and bad debt are scenario inputs; each shows only when the scenario enters it, and free cash flow is operating cash flow less capex and income tax paid. Rule of 40 is revenue growth plus margin, on EBITDA and on free cash flow.",
    disclosures: ["Operating EBITDA, before capex and tax; not audited statements."],
    audiences: INVESTOR,
  },
  {
    reportId: "capital-requirements",
    version: 3,
    title: "Capital Efficiency & Productivity",
    question: "Will the proposed funding be sufficient?",
    description: "Monthly cash, the trough, any shortfall or reserve breach, when cash turns sustainably positive, and what moves the requirement most.",
    // Owner brief "06 Capital Efficiency & Productivity" (2026-12-16): four sections in order. The funding bridge
    // (capital.funding-summary), the path to sustained positive cash flow (capital.monthly-cash), capital productivity
    // (no exhibit of its own: Year 5 CRR, ARR and EBITDA over the funding received) and the sensitivities (capital.tornado).
    // Capitalization alternatives are deferred until distinct feasible plans exist; the schedules stay on Data.
    exhibits: ["capital.funding-summary", "capital.monthly-cash", "capital.tornado"],
    evidence: ["funding", "sensitivity"],
    methodology: "Cash follows the scenario's funding events; no deficit is covered by financing that is not in the scenario.",
    disclosures: ["Not funding advice and not the terms of any raise."],
    audiences: INVESTOR,
  },
  {
    reportId: "investment-value",
    version: 1,
    title: "Enterprise & Investment Value",
    question: "What could the investment be worth?",
    description: "An illustrative valuation range and an ownership and proceeds bridge.",
    // Staff-only exhibits (task 071), registered in staff-exhibits.ts, never in the shared registry.
    exhibits: ["investment.valuation-matrix", "investment.ownership-proceeds"],
    evidence: [],
    methodology: "Enterprise value applies an analytical multiple range to operating EBITDA. Ownership and proceeds are simplified illustrations, not the terms of any instrument.",
    disclosures: ["Analytical illustration, not a valuation opinion or an offer of securities. Total loss is possible."],
    audiences: ["staff"],
  },
];

/** Report ids in display order for investors (R6 is staff-only until released, decision M6). */
export const INVESTOR_REPORT_ORDER = INVESTOR_REPORTS.map((r) => r.reportId);

/** The report that owns a lab model as evidence, for `?view=` links. */
export function reportForModel(modelId: string): string | null {
  return INVESTOR_REPORTS.find((r) => r.evidence.includes(modelId))?.reportId ?? null;
}
