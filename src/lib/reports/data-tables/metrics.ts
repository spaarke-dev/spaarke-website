/**
 * Investor metrics tables (engine 05.10, financial spec Phase B): the
 * contracted revenue bridge and margin by contract year (R4), member
 * investment and payback by firm size (R2) and capital efficiency (R5).
 * Phase B leftovers: Rule of 40 and incremental margins and contract value
 * across firms (R4), and five-year contribution per firm (R2).
 * Selections of `metrics`; the engine defines every figure.
 */
import type { FirmSize } from "@/lib/scenario/commercial/types";
import { CONTRACT_YEARS, ENGINE, FIRM_UNITS, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, NETWORK_UNITS, NOT_MEANINGFUL, VERSION, YEARS, monthText, row, type InvestorDataTable } from "./common";
import { financeParameters, fundingParameters, launchParameters, msoParameters, scaleParameters } from "./params";

const or = (x: number | null, none = NOT_MEANINGFUL) => (x === null ? none : x);
const SIZE_LABEL: Record<FirmSize, string> = { small: "Small firm", medium: "Medium firm", large: "Large firm" };
const SIZE_ORDER: FirmSize[] = ["small", "medium", "large"];

const BRIDGE_OUTPUTS = [
  "metrics.years.crr",
  "metrics.years.signedNotLive",
  "metrics.years.notYetActivated",
  "metrics.years.arr",
  "metrics.years.revenue",
  "metrics.years.crrGrowth",
  "metrics.years.arrGrowth",
  "metrics.years.revenueGrowth",
  "metrics.years.signed",
  "metrics.years.newCrr",
  "metrics.years.netNewCrr",
  "metrics.years.netNewArr",
  "metrics.cagr",
];

export const financeRevenueBridge: InvestorDataTable = {
  tableId: "finance.revenue-bridge",
  version: VERSION,
  reportId: "financial-performance",
  title: "Contracted, in-force and recognized revenue",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Contracted recurring revenue (CRR) at year end", "usd", y.map((x) => x.crr), { emphasis: "subtotal" }),
      row("Of which signed firms not yet live", "usd", y.map((x) => x.signedNotLive)),
      row("Of which live firms' scope not yet activated", "usd", y.map((x) => x.notYetActivated)),
      row("In-force recurring revenue (ARR) at year end", "usd", y.map((x) => x.arr), { emphasis: "subtotal" }),
      row("Recognized revenue in the year", "usd", y.map((x) => x.revenue), { emphasis: "total" }),
      row("CRR growth on the prior year", "percent", y.map((x) => or(x.crrGrowth))),
      row("ARR growth on the prior year", "percent", y.map((x) => or(x.arrGrowth))),
      row("Recognized revenue growth on the prior year", "percent", y.map((x) => or(x.revenueGrowth))),
      row("Firms signed in the year", "count", y.map((x) => x.signed)),
      row("New CRR signed in the year", "usd", y.map((x) => x.newCrr)),
      row("Net new CRR (change in year-end CRR)", "usd", y.map((x) => x.netNewCrr)),
      row("Net new ARR (change in year-end ARR)", "usd", y.map((x) => x.netNewArr)),
      row("CRR compound annual growth, Year 1 to Year 5", "percent", [null, null, null, null, or(r.metrics.cagr.crr)]),
      row("ARR compound annual growth, Year 1 to Year 5", "percent", [null, null, null, null, or(r.metrics.cagr.arr)]),
      row("Recognized revenue compound annual growth, Year 1 to Year 5", "percent", [null, null, null, null, or(r.metrics.cagr.revenue)]),
    ];
  },
  dependsOn: { outputs: BRIDGE_OUTPUTS, parameters: financeParameters },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "CRR is the annualized contracted fee, committed fees less credits at full scope, of every firm signed and not exited, including firms still onboarding. It is a commitment, not revenue or cash.",
    "ARR is the annualized fee of live firms at the share of scope activated so far. CRR less ARR is the signed firms not yet live plus the live firms' scope still to activate.",
    "Expected variable fees, such as overage, are not contracted and are left out of CRR and ARR; recognized revenue includes them as earned.",
    "Compound annual growth runs from the Year 1 figure to the Year 5 figure, over four years, and needs a Year 1 figure above zero.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeMarginByContractYear: InvestorDataTable = {
  tableId: "finance.margin-by-contract-year",
  version: VERSION,
  reportId: "financial-performance",
  title: "Network gross margin by contract year: initial and mature firms",
  period: "year",
  columns: () => [...YEARS, "Five years"],
  rows: (r) =>
    r.metrics.marginByContractYear.rows.flatMap((c) => [
      row(`Gross margin, firms in contract year ${c.contractYear}`, "percent", [...c.margin.map((m) => or(m, "No firms")), or(c.total.margin, "No firms")], c.contractYear === 1 ? { emphasis: "subtotal" } : {}),
      row(`Revenue, firms in contract year ${c.contractYear}`, "usd", [...c.revenue, c.total.revenue]),
    ]),
  dependsOn: { outputs: ["metrics.marginByContractYear.rows"], parameters: financeParameters },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Recognized revenue less delivery cost of the firms in each contract year, before central cost. Contract year 1 is the initial margin, including the activation ramp and the delivery floor; later contract years show the margin as firms mature.",
    "Each plan year mixes firms of different ages, so the network margin in the P&L moves with the mix as well as with each firm's maturity.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

const MEMBER_OUTPUTS = [
  "metrics.bySize.contractedFee",
  "metrics.bySize.goLiveMonth",
  "metrics.bySize.launchCost",
  "metrics.bySize.workingCapital",
  "metrics.bySize.earlyLoss",
  "metrics.bySize.tmi",
  "metrics.bySize.peakCash",
  "metrics.bySize.peakMonth",
  "metrics.bySize.positiveContributionAge",
  "metrics.bySize.paybackAge",
];

const sizesOf = (r: Parameters<InvestorDataTable["rows"]>[0]) => SIZE_ORDER.filter((s) => r.metrics.bySize[s]);

export const msoMemberInvestment: InvestorDataTable = {
  tableId: "mso.member-investment",
  version: VERSION,
  reportId: "mso-profitability",
  title: "Member investment and payback by firm size",
  period: "point",
  columns: (r) => sizesOf(r).map((s) => SIZE_LABEL[s]),
  rows: (r) => {
    const e = sizesOf(r).map((s) => r.metrics.bySize[s]!);
    return [
      row("Contracted annual fee at signing", "usd-k", e.map((x) => x.contractedFee)),
      row("Month the firm goes live (signing is month 1)", "months", e.map((x) => x.goLiveMonth)),
      row("Launch cost", "usd-k", e.map((x) => x.launchCost)),
      row("Other working capital", "usd-k", e.map((x) => x.workingCapital)),
      row("Negative contribution before contribution turns positive", "usd-k", e.map((x) => x.earlyLoss)),
      row("Total member investment (TMI)", "usd-k", e.map((x) => x.tmi), { emphasis: "total" }),
      row("Peak member cash requirement", "usd-k", e.map((x) => x.peakCash), { emphasis: "subtotal" }),
      row("Month of peak member cash", "text", e.map((x) => monthText(x.peakMonth, "None"))),
      row("Month contribution turns positive for good", "text", e.map((x) => monthText(x.positiveContributionAge, "Not within 60 months"))),
      row("Payback month (TMIP)", "text", e.map((x) => monthText(x.paybackAge, "Not within 60 months"))),
    ];
  },
  dependsOn: {
    outputs: MEMBER_OUTPUTS,
    parameters: [
      ...msoParameters,
      "launchExpense",
      "launchShareSmall",
      "launchShareMedium",
      "launchShareLarge",
      "onboardSmall",
      "onboardMedium",
      "onboardLarge",
      "rampSmall",
      "rampMedium",
      "rampLarge",
      "otherWorkingCapital",
      "collectionLag",
      "capabilityCost",
    ],
  },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    "One firm of each size, signed in month 1 and followed for 60 months on its size's terms, onboarding, ramp and collection lag. Months count from signing.",
    "Contribution is cash collected less delivery cost. Total member investment is the launch cost, the other working capital and the negative contribution before contribution turns positive for good. Payback is the first month from which the firm's cumulative cash stays at or above zero.",
    "Acquisition spend is part of central cost and is not added here. Central cost is not allocated to firms.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const capitalEfficiency: InvestorDataTable = {
  tableId: "capital.efficiency",
  version: VERSION,
  reportId: "capital-requirements",
  title: "Capital productivity, efficiency and utilization; burn multiple and member investment",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Operating cash used in the year (burn)", "usd", y.map((x) => x.burn)),
      row("Net new ARR", "usd", y.map((x) => x.netNewArr)),
      row("Burn multiple (burn over net new ARR)", "multiple", y.map((x) => or(x.burnMultiple, x.burn === 0 ? "Cash positive" : NOT_MEANINGFUL)), { emphasis: "subtotal" }),
      row("External capital raised to date", "usd", y.map((x) => x.externalCapitalRaised), { emphasis: "subtotal" }),
      row("Investment capital productivity: CRR over capital raised", "multiple", y.map((x) => or(x.investmentProductivity.crr))),
      row("Investment capital productivity: ARR over capital raised", "multiple", y.map((x) => or(x.investmentProductivity.arr))),
      row("Investment capital productivity: recognized revenue over capital raised", "multiple", y.map((x) => or(x.investmentProductivity.revenue))),
      row("Investment capital productivity: operating EBITDA over capital raised", "multiple", y.map((x) => or(x.investmentProductivity.ebitda))),
      row("Operating funding need to date (peak cumulative operating need, before reserves)", "usd", y.map((x) => x.capitalConsumed), { emphasis: "subtotal" }),
      row("Operating capital efficiency: CRR over the operating funding need", "multiple", y.map((x) => or(x.operatingEfficiency.crr))),
      row("Operating capital efficiency: ARR over the operating funding need", "multiple", y.map((x) => or(x.operatingEfficiency.arr))),
      row("Operating capital efficiency: recognized revenue over the operating funding need", "multiple", y.map((x) => or(x.operatingEfficiency.revenue))),
      row("Operating capital efficiency: operating EBITDA over the operating funding need", "multiple", y.map((x) => or(x.operatingEfficiency.ebitda))),
      row("Capital utilization: operating funding need over capital raised", "percent", y.map((x) => (x.capitalUtilization === null ? NOT_MEANINGFUL : x.capitalUtilization * 100))),
      row("Member investment of the firms signed in the year", "usd", y.map((x) => x.memberInvestment)),
      row("Member investment per dollar of new CRR", "multiple", y.map((x) => or(x.tmiPerNewCrr))),
    ];
  },
  dependsOn: {
    outputs: [
      "metrics.years.burn",
      "metrics.years.netNewArr",
      "metrics.years.burnMultiple",
      "metrics.years.externalCapitalRaised",
      "metrics.years.investmentProductivity",
      "metrics.years.capitalConsumed",
      "metrics.years.operatingEfficiency",
      "metrics.years.capitalUtilization",
      "metrics.years.memberInvestment",
      "metrics.years.tmiPerNewCrr",
    ],
    parameters: fundingParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Burn is operating cash flow when negative; funding is excluded. Capex and tax are not modeled, so operating cash flow stands in for free cash flow.",
    "Capital raised, the funding requirement and the operating funding need are different figures. Capital raised is the external funding received. The operating funding need is the deepest cumulative operating cash need up to year end, before any reserve: not gross expenditure, and it does not fall when cash flow turns positive.",
    "Investment capital productivity (outputs over capital raised) is the primary investor measure; operating capital efficiency (over the operating funding need) is a secondary management measure. These are revenue-to-capital and earnings-to-capital ratios, not investment returns or valuation multiples. CRR and ARR are year-end run rates; revenue and EBITDA are the year's.",
    "Member investment per new CRR dollar uses each firm size's total member investment from Firm-MSO Profitability, for the firms signed in the year.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeGrowthEfficiency: InvestorDataTable = {
  tableId: "finance.growth-efficiency",
  version: VERSION,
  reportId: "financial-performance",
  title: "Rule of 40 and incremental margins",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Recognized revenue growth on the prior year", "percent", y.map((x) => or(x.revenueGrowth))),
      row("Free cash flow in the year", "usd", y.map((x) => x.freeCashFlow)),
      row("Free cash flow margin", "percent", y.map((x) => or(x.fcfMargin))),
      row("Rule of 40 (revenue growth plus free cash flow margin, in points)", "percent", y.map((x) => or(x.ruleOf40)), { emphasis: "subtotal" }),
      row("Gross profit in the year", "usd", y.map((x) => x.grossProfit)),
      row("EBITDA in the year", "usd", y.map((x) => x.ebitda)),
      row("Incremental gross margin (change in gross profit over change in revenue)", "percent", y.map((x) => or(x.incrementalGrossMargin))),
      row("Incremental EBITDA margin (change in EBITDA over change in revenue)", "percent", y.map((x) => or(x.incrementalEbitdaMargin))),
    ];
  },
  dependsOn: {
    outputs: [
      "metrics.years.revenueGrowth",
      "metrics.years.freeCashFlow",
      "metrics.years.fcfMargin",
      "metrics.years.ruleOf40",
      "metrics.years.grossProfit",
      "metrics.years.ebitda",
      "metrics.years.incrementalGrossMargin",
      "metrics.years.incrementalEbitdaMargin",
    ],
    parameters: financeParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "The Rule of 40 adds the year's recognized revenue growth to its free cash flow margin. Capex and tax are not modeled, so free cash flow is operating cash flow. It is a software-company yardstick, shown for context; a services network with launch costs and a ramp reads differently.",
    "Incremental margins compare each year with the one before. They are not meaningful in Year 1 or when revenue did not grow.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeContractValue: InvestorDataTable = {
  tableId: "finance.contract-value",
  version: VERSION,
  reportId: "financial-performance",
  title: "Annual contract value (ACV) and its spread across firms",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    const none = (x: number | null) => or(x, "No firms");
    return [
      row("Firms signed and not exited at year end", "count", y.map((x) => x.signedFirms)),
      row("ACV per signed firm (CRR over signed firms)", "usd-k", y.map((x) => none(x.acvSigned)), { emphasis: "subtotal" }),
      row("Live firms at year end", "count", y.map((x) => x.liveFirms)),
      row("ACV per live firm (ARR over live firms)", "usd-k", y.map((x) => none(x.acvLive)), { emphasis: "subtotal" }),
      row("Lowest contracted annual fee, one firm", "usd-k", y.map((x) => none(x.acvLowest))),
      row("Median contracted annual fee, one firm", "usd-k", y.map((x) => none(x.acvMedian))),
      row("Highest contracted annual fee, one firm", "usd-k", y.map((x) => none(x.acvHighest))),
      ...SIZE_ORDER.flatMap((s) => [
        row(`${SIZE_LABEL[s]}s signed and not exited`, "count", y.map((x) => x.acvBySize[s].firms)),
        row(`ACV per ${SIZE_LABEL[s].toLowerCase()}`, "usd-k", y.map((x) => none(x.acvBySize[s].average))),
      ]),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.signedFirms", "metrics.years.liveFirms", "metrics.years.acvSigned", "metrics.years.acvLive", "metrics.years.acvLowest", "metrics.years.acvMedian", "metrics.years.acvHighest", "metrics.years.acvBySize"],
    parameters: [...financeParameters, ...msoParameters],
  },
  notes: [
    ILLUSTRATIVE,
    "Amounts in US dollars thousands, per firm.",
    "ACV per signed firm divides year-end CRR by the firms signed and not exited, including firms still onboarding. ACV per live firm divides ARR, the fee at the scope activated so far, by the live firms.",
    "Firms of one size share terms, so the spread across firms comes from the firm mix and from each firm's contract year, as fees escalate.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const msoFiveYearContribution: InvestorDataTable = {
  tableId: "mso.five-year-contribution",
  version: VERSION,
  reportId: "mso-profitability",
  title: "Five-year contribution per firm, by firm size",
  period: "point",
  columns: (r) => sizesOf(r).map((s) => SIZE_LABEL[s]),
  rows: (r) => {
    const e = sizesOf(r).map((s) => r.metrics.bySize[s]!.fiveYear);
    return [
      row("Recognized revenue over the five years", "usd-k", e.map((x) => x.revenue)),
      row("Delivery cost over the five years", "usd-k", e.map((x) => x.delivery)),
      row("Contribution (cash collected less delivery cost)", "usd-k", e.map((x) => x.contribution), { emphasis: "subtotal" }),
      row("Launch cost and other working capital", "usd-k", e.map((x) => x.investment)),
      row("Five-year contribution net of member investment", "usd-k", e.map((x) => x.net), { emphasis: "total" }),
    ];
  },
  dependsOn: {
    outputs: ["metrics.bySize.fiveYear"],
    parameters: [...msoParameters, "launchExpense", "launchShareSmall", "launchShareMedium", "launchShareLarge", "onboardSmall", "onboardMedium", "onboardLarge", "rampSmall", "rampMedium", "rampLarge", "otherWorkingCapital", "collectionLag", "capabilityCost", "exitAfterMonths"],
  },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    "One firm of each size over the 60 months from signing, including onboarding and the ramp, on the same terms as Member investment and payback. A firm set to exit earlier stops contributing when it exits.",
    "Contribution counts cash collected, so revenue billed but not yet collected at month 60 is left out. Central cost is not allocated to firms.",
    "This is a finite five-year figure, not a lifetime value. A risk-adjusted figure would need a discount rate and scenario weights, which the model does not hold.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

// Engine 05.11 (financial spec Phase C): contract durability.
const CONTRACT_PARAMETERS = ["contractTerm", "renewalRate", "terminationNotice", "terminationFee", "exitAfterMonths", "feeEscalation"];

export const financeContractCommitments: InvestorDataTable = {
  tableId: "finance.contract-commitments",
  version: VERSION,
  reportId: "financial-performance",
  title: "Contract commitments, term and termination exposure",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    const term = (x: number | null) => or(x, "No fixed term");
    return [
      row("Contracted recurring revenue (CRR) at year end", "usd", y.map((x) => x.crr), { emphasis: "subtotal" }),
      row("Of which on a fixed term", "usd", y.map((x) => x.crrFixedTerm)),
      row("Of which with no fixed term (may leave after notice)", "usd", y.map((x) => x.crrNoTerm)),
      row("Total contract value (TCV) signed in the year, initial terms", "usd", y.map((x) => x.tcvSigned)),
      row("Remaining minimum commitment, to the end of each current term", "usd", y.map((x) => x.remainingCommitment), { emphasis: "subtotal" }),
      row("Fee-weighted remaining term", "months", y.map((x) => term(x.weightedRemainingTerm))),
      row("Fee-weighted original term", "months", y.map((x) => term(x.weightedOriginalTerm))),
      row("Still paid on early termination (notice and termination fee)", "usd", y.map((x) => x.securedOnTermination)),
      row("Termination exposure (remaining commitment early termination could avoid)", "usd", y.map((x) => x.terminationExposure), { emphasis: "total" }),
    ];
  },
  dependsOn: {
    outputs: [
      "metrics.years.crr",
      "metrics.years.crrFixedTerm",
      "metrics.years.crrNoTerm",
      "metrics.years.tcvSigned",
      "metrics.years.remainingCommitment",
      "metrics.years.weightedRemainingTerm",
      "metrics.years.weightedOriginalTerm",
      "metrics.years.securedOnTermination",
      "metrics.years.terminationExposure",
    ],
    parameters: [...financeParameters, ...CONTRACT_PARAMETERS],
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "The minimum commitment is the contracted fee, committed fees less credits at full scope, for the term. A term runs from go-live, and each renewal runs another term. TCV is that fee over the initial term, escalation included; it is a nominal contract value, not revenue recognized or backlog under accounting rules.",
    "The remaining commitment runs from the month after year end to the end of each firm's current term. A firm with no fixed term has none.",
    "Termination exposure is the remaining commitment less what a firm ending early would still pay: its notice months and the termination fee. Firms with no fixed term are shown apart.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeRetention: InvestorDataTable = {
  tableId: "finance.retention",
  version: VERSION,
  reportId: "financial-performance",
  title: "Revenue retention: GRR, NRR and the ARR bridge",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    const opening = (x: number | null) => or(x, "No opening firms");
    return [
      row("Opening ARR of the firms live at the prior year end", "usd", y.map((x) => x.openingArr), { emphasis: "subtotal" }),
      row("Expansion: price (contractual escalation)", "usd", y.map((x) => x.expansionPrice)),
      row("Expansion: scope (capabilities starting and the activation ramp)", "usd", y.map((x) => x.expansionScope)),
      row("Contraction", "usd", y.map((x) => -x.contraction)),
      row("Churn: firms that exited", "usd", y.map((x) => -x.churnExit)),
      row("Churn: firms that did not renew", "usd", y.map((x) => -x.churnNonRenewal)),
      row("Closing ARR of the same firms", "usd", y.map((x) => x.closingArrRetained), { emphasis: "total" }),
      row("Gross revenue retention (GRR)", "percent", y.map((x) => opening(x.grr)), { emphasis: "subtotal" }),
      row("Net revenue retention (NRR)", "percent", y.map((x) => opening(x.nrr)), { emphasis: "subtotal" }),
      row("Firms live at the prior year end", "count", y.map((x) => x.openingFirms)),
      row("Of which still live at year end", "count", y.map((x) => x.retainedFirms)),
      row("Firm retention", "percent", y.map((x) => opening(x.firmRetention))),
      row("Contract terms ending in the year", "count", y.map((x) => x.renewalsDue)),
      row("Of which renewed", "count", y.map((x) => x.renewed)),
      row("Renewal rate", "percent", y.map((x) => or(x.renewalRate, "No renewals due"))),
    ];
  },
  dependsOn: {
    outputs: [
      "metrics.years.openingArr",
      "metrics.years.expansionPrice",
      "metrics.years.expansionScope",
      "metrics.years.contraction",
      "metrics.years.churnExit",
      "metrics.years.churnNonRenewal",
      "metrics.years.closingArrRetained",
      "metrics.years.grr",
      "metrics.years.nrr",
      "metrics.years.openingFirms",
      "metrics.years.retainedFirms",
      "metrics.years.firmRetention",
      "metrics.years.renewalsDue",
      "metrics.years.renewed",
      "metrics.years.renewalRate",
    ],
    parameters: [...financeParameters, ...CONTRACT_PARAMETERS],
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "The bridge follows only the firms live at the prior year end; firms that go live during the year are new business and are left out.",
    "Price expansion is the change in each firm's full-scope contracted fee, mostly escalation. Scope expansion is the rest of the change in ARR: capabilities that start later in the contract and the activation ramp. The model has no step-downs, so contraction is zero unless a fee falls.",
    "GRR is opening ARR less churn and contraction, over opening ARR, capped at 100%. NRR adds expansion. Churn is a firm leaving at the exit month or at a term end it does not renew.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeConcentration: InvestorDataTable = {
  tableId: "finance.concentration",
  version: VERSION,
  reportId: "financial-performance",
  title: "Revenue concentration",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    const none = (x: number | null) => or(x, "No firms");
    return [
      row("Largest firm's share of year-end ARR", "percent", y.map((x) => none(x.largestArrShare)), { emphasis: "subtotal" }),
      row("Top five firms' share of year-end ARR", "percent", y.map((x) => none(x.topFiveArrShare))),
      row("Largest firm's share of the year's recognized revenue", "percent", y.map((x) => none(x.largestRevenueShare))),
      row("Top five firms' share of the year's recognized revenue", "percent", y.map((x) => none(x.topFiveRevenueShare))),
      row("Live firms at year end", "count", y.map((x) => x.liveFirms)),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.largestArrShare", "metrics.years.topFiveArrShare", "metrics.years.largestRevenueShare", "metrics.years.topFiveRevenueShare", "metrics.years.liveFirms"],
    parameters: [...financeParameters, ...msoParameters],
  },
  notes: [
    ILLUSTRATIVE,
    "Each firm is one Firm-MSO. Firms of one size share terms, so the largest firm is a large firm once one is live, and the shares fall as the network grows.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

// Engine 05.12 (financial spec Phase D): operating leverage.
const STAFF_PARAMETERS = ["deliveryFteCost", "onboardingTeam", "centralFteCost", "costPersonnel", "comparableBaseline", "transformationReduction", "transformationMonths", "ongoingEfficiency"];
const NOT_ENTERED_FTE = "Not entered";
const fte = (x: number | null) => or(x, NOT_ENTERED_FTE);

export const msoStaffingByContractYear: InvestorDataTable = {
  tableId: "mso.staffing-by-contract-year",
  version: VERSION,
  reportId: "mso-profitability",
  title: "Delivery FTEs per firm by contract year: initial, mature and avoided",
  period: "year",
  columns: () => CONTRACT_YEARS,
  rows: (r) =>
    sizesOf(r).flatMap((s) => {
      const f = r.metrics.bySize[s]!.ftes;
      return [
        row(`${SIZE_LABEL[s]}: delivery FTEs`, "count", f.byContractYear.map(fte), { emphasis: "subtotal" }),
        row(`${SIZE_LABEL[s]}: the firm's own FTEs for the same scope`, "count", f.baseline.map(fte)),
        row(`${SIZE_LABEL[s]}: FTEs avoided`, "count", f.avoided.map(fte)),
      ];
    }),
  dependsOn: { outputs: ["metrics.bySize.ftes"], parameters: [...msoParameters, ...STAFF_PARAMETERS, "rampSmall", "rampMedium", "rampLarge"] },
  notes: [
    ILLUSTRATIVE,
    "Average FTEs over each contract year of one firm of each size, from go-live. Delivery FTEs are the delivery personnel cost over the loaded cost per delivery FTE. With the three levers on, the personnel cost is the existing operations' cost times the firm's personnel share today.",
    "The firm's own FTEs are its personnel cost today at the same activated scope, over the same cost per FTE. FTEs avoided are the difference: capacity released by the transformation, not layoffs or cash savings.",
    "Shown as Not entered until the loaded cost per delivery FTE is set.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleStaffingLeverage: InvestorDataTable = {
  tableId: "scale.staffing-leverage",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "FTEs, revenue and gross profit per FTE, and members per central FTE",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Delivery FTEs, average in the year", "count", y.map((x) => fte(x.deliveryFtes))),
      row("Onboarding FTEs, average in the year", "count", y.map((x) => fte(x.onboardingFtes))),
      row("Central FTEs, average in the year", "count", y.map((x) => fte(x.centralFtes))),
      row("All FTEs, average in the year", "count", y.map((x) => fte(x.totalFtes)), { emphasis: "subtotal" }),
      row("Recognized revenue per delivery FTE", "usd-k", y.map((x) => fte(x.revenuePerDeliveryFte))),
      row("Gross profit per delivery FTE", "usd-k", y.map((x) => fte(x.grossPerDeliveryFte))),
      row("Recognized revenue per FTE, all FTEs", "usd-k", y.map((x) => fte(x.revenuePerFte)), { emphasis: "subtotal" }),
      row("Gross profit per FTE, all FTEs", "usd-k", y.map((x) => fte(x.grossPerFte))),
      row("Contracted fee per delivery FTE at year end (capacity per FTE)", "usd-k", y.map((x) => fte(x.feePerDeliveryFte))),
      row("Live firms per central FTE at year end", "multiple", y.map((x) => fte(x.membersPerCentralFte))),
      row("Firms the central capacity supports at year end", "count", y.map((x) => or(x.centralSupported, "No capacity steps"))),
      row("Central capacity used", "percent", y.map((x) => or(x.centralUtilization, "No capacity steps"))),
    ];
  },
  dependsOn: {
    outputs: [
      "metrics.years.deliveryFtes",
      "metrics.years.onboardingFtes",
      "metrics.years.centralFtes",
      "metrics.years.totalFtes",
      "metrics.years.revenuePerDeliveryFte",
      "metrics.years.grossPerDeliveryFte",
      "metrics.years.revenuePerFte",
      "metrics.years.grossPerFte",
      "metrics.years.feePerDeliveryFte",
      "metrics.years.membersPerCentralFte",
      "metrics.years.centralSupported",
      "metrics.years.centralUtilization",
    ],
    parameters: [...scaleParameters, ...STAFF_PARAMETERS, "baseCapacity", "capacityIncrement", "capacityMode"],
  },
  notes: [
    ILLUSTRATIVE,
    "Per-FTE amounts in US dollars thousands; FTEs are averages over the year's months.",
    "Delivery FTEs are delivery personnel cost over the loaded cost per delivery FTE; central FTEs are central cost over the loaded cost per central FTE; onboarding FTEs are the onboarding team on each firm signed and not yet live. Each shows as Not entered until its input is set.",
    "The model has no metered unit of delivered work yet, so the live firms' full-scope contracted fee per delivery FTE stands in for capacity per FTE.",
    "Central capacity is shown only when central cost grows in capacity steps.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleConcurrentOnboarding: InvestorDataTable = {
  tableId: "scale.concurrent-onboarding",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Concurrent onboarding and onboarding team demand",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Firms onboarding at the peak month", "count", y.map((x) => x.onboardingFirmsPeak), { emphasis: "subtotal" }),
      row("Peak month", "text", y.map((x) => monthText(x.onboardingPeakMonth, "None onboarding"))),
      row("Firms onboarding, average in the year", "count", y.map((x) => x.onboardingFirmsAverage)),
      ...SIZE_ORDER.map((s) => row(`${SIZE_LABEL[s]}s onboarding at their peak`, "count", y.map((x) => x.onboardingPeakBySize[s]))),
      row("Onboarding team FTEs at the peak month", "count", y.map((x) => fte(x.onboardingFtesPeak))),
      row("Onboarding team FTEs, average in the year", "count", y.map((x) => fte(x.onboardingFtes))),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.onboardingFirmsPeak", "metrics.years.onboardingPeakMonth", "metrics.years.onboardingFirmsAverage", "metrics.years.onboardingPeakBySize", "metrics.years.onboardingFtesPeak", "metrics.years.onboardingFtes"],
    parameters: [...launchParameters, "onboardSmall", "onboardMedium", "onboardLarge", "onboardingTeam"],
  },
  notes: [
    ILLUSTRATIVE,
    "A firm is onboarding from the month it signs to the month before it goes live. Firm counts are whole firms; averages are over the year's months.",
    "Onboarding team FTEs are the onboarding team per firm, by size, times the firms onboarding. They are separate from the delivery staff of live firms. Shown as Not entered until the team is set.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

// Phase B gaps (additive, no new release): member counts and acquisition cost, firm economics by contract year,
// the recurring margin view, cash thresholds and break-even, and deployment of capital.
export const scaleMemberCounts: InvestorDataTable = {
  tableId: "scale.member-counts",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Firms signed, onboarding, live and fully active, exits, and acquisition cost",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Firms signed and not exited at year end", "count", y.map((x) => x.signedFirms), { emphasis: "subtotal" }),
      row("Of which onboarding (signed, not yet live)", "count", y.map((x) => x.onboardingFirms)),
      row("Of which live", "count", y.map((x) => x.liveFirms)),
      row("Live firms at full scope", "count", y.map((x) => x.fullyActiveFirms)),
      row("Firms signed in the year", "count", y.map((x) => x.signed)),
      row("Firms going live in the year", "count", y.map((x) => x.wentLive)),
      row("Firms exiting in the year", "count", y.map((x) => x.exited)),
      row("Firms not renewing in the year", "count", y.map((x) => x.notRenewed)),
      row("Allocated acquisition spend in the year", "usd-k", y.map((x) => x.acquisitionSpend)),
      row("Acquisition spend per firm signed", "usd-k", y.map((x) => or(x.acquisitionPerSigned, "No firms signed"))),
      row("Launch cost in the year", "usd-k", y.map((x) => x.launchCost)),
      row("Launch cost per firm going live", "usd-k", y.map((x) => or(x.launchCostPerLive, "No firms went live"))),
    ];
  },
  dependsOn: {
    outputs: [
      "metrics.years.signedFirms",
      "metrics.years.onboardingFirms",
      "metrics.years.liveFirms",
      "metrics.years.fullyActiveFirms",
      "metrics.years.signed",
      "metrics.years.wentLive",
      "metrics.years.exited",
      "metrics.years.notRenewed",
      "metrics.years.acquisitionSpend",
      "metrics.years.acquisitionPerSigned",
      "metrics.years.launchCost",
      "metrics.years.launchCostPerLive",
    ],
    parameters: [...launchParameters, "acquisitionSpend", "exitAfterMonths", "contractTerm", "renewalRate"],
  },
  notes: [
    ILLUSTRATIVE,
    "Amounts in US dollars thousands. Counts are firms (Firm-MSOs) at year end or in the year.",
    "Acquisition spend is an allocation of central cost, not an added cost; per firm signed it is the year's spend over the firms signed that year. Launch cost per firm going live is the year's launch cost over the firms that went live, so it mixes firm sizes and onboarding that starts in an earlier year.",
    "Exits are firms leaving at the set exit month; firms not renewing leave at a term end.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const msoFirmByContractYear: InvestorDataTable = {
  tableId: "mso.firm-by-contract-year",
  version: VERSION,
  reportId: "mso-profitability",
  title: "One firm by contract year: contracted fee, revenue, delivery cost and gross profit",
  period: "year",
  columns: () => CONTRACT_YEARS,
  rows: (r) =>
    sizesOf(r).flatMap((s) => {
      const c = r.metrics.bySize[s]!.byContractYear;
      const live = (x: number | null) => or(x, "Not live");
      return [
        row(`${SIZE_LABEL[s]}: months of the contract year within the 60 months`, "months", c.map((x) => x.months)),
        row(`${SIZE_LABEL[s]}: contracted annual fee`, "usd-k", c.map((x) => live(x.contractedFee))),
        row(`${SIZE_LABEL[s]}: recognized revenue`, "usd-k", c.map((x) => live(x.revenue))),
        row(`${SIZE_LABEL[s]}: delivery cost`, "usd-k", c.map((x) => live(x.delivery))),
        row(`${SIZE_LABEL[s]}: gross profit`, "usd-k", c.map((x) => live(x.gross)), { emphasis: "subtotal" }),
        row(`${SIZE_LABEL[s]}: gross margin`, "percent", c.map((x) => live(x.margin))),
      ];
    }),
  dependsOn: { outputs: ["metrics.bySize.byContractYear"], parameters: [...msoParameters, "rampSmall", "rampMedium", "rampLarge", "capabilityCost", "transformationLead"] },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    "One firm of each size from go-live, on its size's terms, ramp and transformation, as in Member investment and payback. Contract year 1 includes the activation ramp; the contracted fee is at full scope.",
    "Unlike the constant-volume maturity view, these years carry the ramp and any exit within the 60 months. A contract year that runs past month 60 is partial: its months are shown, and its revenue and cost cover those months only.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeRecurringMargin: InvestorDataTable = {
  tableId: "finance.recurring-margin",
  version: VERSION,
  reportId: "financial-performance",
  title: "Recurring service margin and free cash flow",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Recognized revenue (all recurring)", "usd", y.map((x) => x.revenue)),
      row("Delivery cost", "usd", y.map((x) => x.delivery)),
      row("Recurring service gross margin", "percent", y.map((x) => or(x.grossMargin)), { emphasis: "subtotal" }),
      row("Launch cost (one-time, below gross profit)", "usd", y.map((x) => x.launchCost)),
      row("Margin after launch cost", "percent", y.map((x) => or(x.marginAfterLaunch))),
      row("Free cash flow", "usd", y.map((x) => x.freeCashFlow)),
      row("Free cash flow margin", "percent", y.map((x) => or(x.fcfMargin))),
      row("Cumulative free cash flow", "usd", y.map((x) => x.cumulativeFreeCashFlow), { emphasis: "total" }),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.revenue", "metrics.years.delivery", "metrics.years.grossMargin", "metrics.years.launchCost", "metrics.years.marginAfterLaunch", "metrics.years.freeCashFlow", "metrics.years.fcfMargin", "metrics.years.cumulativeFreeCashFlow"],
    parameters: financeParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "The model has no one-time fees, so all recognized revenue is recurring and the recurring service gross margin is the gross margin. Launch cost is the one-time cost of bringing firms live and sits below gross profit; the margin after launch cost shows its weight.",
    "Capex and tax are not modeled, so free cash flow is operating cash flow.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const capitalLiquidity: InvestorDataTable = {
  tableId: "capital.liquidity",
  version: VERSION,
  reportId: "capital-requirements",
  title: "Cash thresholds and runway",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    return [
      row("Cash at year end", "usd", y.map((x) => or(x.cashEnd)), { emphasis: "subtotal" }),
      row("Lowest cash in the year", "usd", y.map((x) => or(x.lowestCash))),
      row("Months below zero cash", "count", y.map((x) => or(x.monthsBelowZero))),
      row("Months below the minimum cash balance", "count", y.map((x) => or(x.monthsBelowMinimum))),
      row("Runway at year end (cash over the year's average monthly burn)", "months", y.map((x) => or(x.runwayMonths, "Cash flow positive"))),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.cashEnd", "metrics.years.lowestCash", "metrics.years.monthsBelowZero", "metrics.years.monthsBelowMinimum", "metrics.years.runwayMonths"],
    parameters: fundingParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Cash follows the funding mode: the fixed seed or the auto-sized raise. A negative balance is a shortfall the plan does not fill.",
    "Runway divides year-end cash by the year's average monthly operating cash used. It is shown only for years with negative operating cash flow.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const capitalMilestones: InvestorDataTable = {
  tableId: "capital.milestones",
  version: VERSION,
  reportId: "capital-requirements",
  title: "Cash and break-even milestones, and where the capital goes",
  period: "point",
  columns: () => ["Plan"],
  rows: (r) => {
    const c = r.metrics.capital;
    const d = c.deployment;
    return [
      row("Month of lowest cash", "text", [monthText(c.lowestCashMonth, "None")]),
      row("Lowest cash", "usd", [or(c.lowestCash)]),
      row("First month below zero cash", "text", [monthText(c.firstBelowZeroMonth, "Never within 60 months")]),
      row("First month below the minimum cash balance", "text", [monthText(c.firstBelowMinimumMonth, "Never within 60 months")]),
      row("First month of positive EBITDA", "text", [monthText(c.firstPositiveEbitdaMonth, "Not within 60 months")]),
      row("EBITDA break-even (positive from this month on)", "text", [monthText(c.sustainedEbitdaMonth, "Not within 60 months")], { emphasis: "subtotal" }),
      row("Cash flow break-even (positive from this month on)", "text", [monthText(c.sustainedCashFlowMonth, "Not within 60 months")], { emphasis: "subtotal" }),
      row("Month of the deepest cumulative operating cash need", "text", [monthText(d.month, "None")]),
      row("Central cost to that month", "usd", [d.central]),
      row("Launch cost to that month", "usd", [d.launch]),
      row("Working capital placed to that month", "usd", [d.workingCapital]),
      row("Less member contribution to that month (collections less delivery cost)", "usd", [-d.contribution]),
      row("Operating funding need (deepest cumulative operating cash need, before reserves)", "usd", [d.capitalConsumed], { emphasis: "total" }),
      row("Opening cash", "usd", [d.openingCash]),
      row("Funding received over the 60 months", "usd", [d.funding]),
      row("Cash shortfall not funded (deepest negative balance)", "usd", [d.shortfall]),
    ];
  },
  dependsOn: {
    outputs: ["metrics.capital"],
    parameters: fundingParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Break-even months are the first month from which EBITDA, or operating cash flow, stays at or above zero through month 60.",
    "The uses of cash run from month 1 to the month of the deepest cumulative operating cash need and add to the operating funding need: central cost, launch cost and working capital, less what live firms contribute.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

// Engine 05.15 (financial spec Phase E): the pipeline and the capacity gaps, report only.
export const scalePipeline: InvestorDataTable = {
  tableId: "scale.pipeline",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Pipeline: conversion, opportunities needed and the sales cycle",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    const cycle = (x: number | null) => or(x, "Sales cycle not entered");
    return [
      row("Firms signed in the year", "count", y.map((x) => x.signed)),
      row("Conversion, qualified opportunity to signing", "percent", y.map((x) => or(x.conversion, "Funnel not set"))),
      row("Qualified opportunities needed for the signings", "count", y.map((x) => or(x.opportunitiesNeeded, "Funnel not set")), { emphasis: "subtotal" }),
      // Engine 05.21: the secured pipeline and the sales capacity against the opportunities needed.
      row("Covered by the secured pipeline (opportunities in hand)", "count", y.map((x) => or(x.securedCovered, "No secured pipeline entered"))),
      row("Opportunities still to find", "count", y.map((x) => or(x.stillToFind, "No secured pipeline entered")), { emphasis: "subtotal" }),
      row("Sales capacity: opportunities the sales team can work", "count", y.map((x) => or(x.salesCapacity, "Sales capacity not entered"))),
      row("Opportunities needed above sales capacity", "count", y.map((x) => or(x.salesCapacityGap, x.salesCapacity === null ? "Sales capacity not entered" : "Funnel not set")), { emphasis: "subtotal" }),
      row("Opportunities to qualify in the year, given the sales cycle", "count", y.map((x) => cycle(x.opportunitiesToQualify))),
      row("Opportunities in progress at year end", "count", y.map((x) => cycle(x.pipelineAtYearEnd))),
      row("Contracted annual fee of the firms in progress at year end", "usd", y.map((x) => cycle(x.pipelineValue))),
      row("Average sales cycle of the firms signed", "months", y.map((x) => cycle(x.averageSalesCycle))),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.signed", "metrics.years.conversion", "metrics.years.opportunitiesNeeded", "metrics.years.opportunitiesToQualify", "metrics.years.pipelineAtYearEnd", "metrics.years.pipelineValue", "metrics.years.averageSalesCycle", "metrics.years.securedCovered", "metrics.years.stillToFind", "metrics.years.salesCapacity", "metrics.years.salesCapacityGap"],
    parameters: [...launchParameters, "qualified", "designRate", "signRate", "salesCycle", "securedPipeline", "sellers1", "sellers2", "sellers3", "sellers4", "sellers5", "opportunitiesPerSeller"],
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Conversion is the share of qualified opportunities that advance to design times the share of designs that sign. The opportunities needed are the year's signings over that conversion.",
    "The secured pipeline is the opportunities actually in hand at the start, used against each year's opportunities needed in turn. Sales capacity is the year's sales headcount times the opportunities one seller can work a year.",
    "With a sales cycle by firm size, each signing's opportunities are qualified that many months before it signs. Signings early in Year 1 may need opportunities qualified before the plan starts, so they fall outside the years shown. Signings after month 60 are not modeled, so the late Year 5 pipeline reads low.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const scaleCapacityGaps: InvestorDataTable = {
  tableId: "scale.capacity-gaps",
  version: VERSION,
  reportId: "enterprise-scale",
  title: "Capacity gaps: signings, onboarding and central capacity",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const y = r.metrics.years;
    const limit = (x: number | null) => or(x, "No limit set");
    return [
      row("Firms signed in the year", "count", y.map((x) => x.signed)),
      row("Signings the funnel is expected to deliver", "count", y.map((x) => x.expectedSignings)),
      row("Signings above the funnel", "count", y.map((x) => x.funnelShortfall), { emphasis: "subtotal" }),
      row("Onboarding team FTEs needed at the peak month", "count", y.map((x) => fte(x.onboardingFtesPeak))),
      row("Onboarding FTEs available", "count", y.map((x) => limit(x.onboardingCapacity))),
      row("Onboarding FTEs short at the peak", "count", y.map((x) => limit(x.onboardingGap)), { emphasis: "subtotal" }),
      row("Months onboarding demand exceeds the FTEs available", "count", y.map((x) => limit(x.monthsOverOnboardingCapacity))),
      row("Live firms above central capacity at year end", "count", y.map((x) => or(x.centralGap, "No capacity steps")), { emphasis: "subtotal" }),
    ];
  },
  dependsOn: {
    outputs: ["metrics.years.signed", "metrics.years.expectedSignings", "metrics.years.funnelShortfall", "metrics.years.onboardingFtesPeak", "metrics.years.onboardingCapacity", "metrics.years.onboardingGap", "metrics.years.monthsOverOnboardingCapacity", "metrics.years.centralGap"],
    parameters: [...launchParameters, "qualified", "designRate", "signRate", "onboardingTeam", "onboardingCapacity1", "onboardingCapacity2", "onboardingCapacity3", "onboardingCapacity4", "onboardingCapacity5", "baseCapacity", "capacityIncrement", "capacityMode"],
  },
  notes: [
    ILLUSTRATIVE,
    "Counts of firms and FTEs. The gaps are reported only: revenue, cost and cash follow the plan as entered.",
    "The funnel's expected signings are the qualified opportunities a year times the conversion. Onboarding demand is the onboarding team per firm times the firms onboarding each month, against the FTEs available that year; it needs both inputs.",
    "Central capacity is shown only when central cost grows in capacity steps. Steps are added as firms go live, so a gap shows only where steps do not yet apply.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};
