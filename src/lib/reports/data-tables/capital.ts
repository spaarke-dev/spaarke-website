/**
 * R5 Capital Requirements: the 60-month cash schedule, the funding summary
 * and the sensitivity results. Selections of `network.rows`,
 * `network.funding`, `sensitivities` and `tornado`.
 */
import { ENGINE, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, MONTHS, NETWORK_UNITS, VERSION, monthText, row, type InvestorDataTable } from "./common";
import { cashParameters, fundingParameters, sensitivityParameters } from "./params";

const NOT_ADVICE = "Not funding advice and not the terms of any raise.";
const HORIZON = "Through month 60 only.";

export const capitalMonthlyCashTable: InvestorDataTable = {
  tableId: "capital.monthly-cash",
  version: VERSION,
  reportId: "capital-requirements",
  title: "Monthly cash: billing, collections, spend, financing and balance",
  period: "month",
  columns: () => MONTHS,
  rows: (r) => {
    const m = r.network.rows;
    return [
      row("Billed", "usd", m.map((x) => x.billed)),
      row("Collected", "usd", m.map((x) => x.collected)),
      row("Less delivery cost", "usd", m.map((x) => x.delivery)),
      row("Less central cost", "usd", m.map((x) => x.central)),
      row("Less launch spend", "usd", m.map((x) => x.launchExpense)),
      row("Operating cash flow", "usd", m.map((x) => x.operatingCashFlow), { emphasis: "subtotal" }),
      row("Cumulative operating cash flow", "usd", m.map((x) => x.cumulative)),
      row("Funding received", "usd", m.map((x) => x.financing)),
      row("Cash balance", "usd", m.map((x) => x.cash), { emphasis: "total" }),
      row("Receivables", "usd", m.map((x) => x.receivables)),
      row("Contract assets", "usd", m.map((x) => x.contractAssets)),
      row("Contract liabilities", "usd", m.map((x) => x.contractLiabilities)),
      row("Other working capital, cumulative", "usd", m.map((x) => x.otherWC)),
    ];
  },
  dependsOn: {
    outputs: [
      "network.rows.billed",
      "network.rows.collected",
      "network.rows.delivery",
      "network.rows.central",
      "network.rows.launchExpense",
      "network.rows.operatingCashFlow",
      "network.rows.cumulative",
      "network.rows.financing",
      "network.rows.cash",
      "network.rows.receivables",
      "network.rows.contractAssets",
      "network.rows.contractLiabilities",
      "network.rows.otherWC",
    ],
    parameters: cashParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Operating cash flow is cash collected less delivery cost, central cost, launch spend and the month's other working capital; the cumulative other working capital is shown.",
    "Cash is opening cash plus the funding events in the scenario plus cumulative operating cash flow. A negative balance is a shortfall; no financing outside the scenario fills it.",
    NOT_ADVICE,
    HORIZON,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const capitalFundingSummaryTable: InvestorDataTable = {
  tableId: "capital.funding-summary",
  version: VERSION,
  reportId: "capital-requirements",
  title: "Funding summary: reserve and gaps",
  period: "point",
  columns: () => ["Value"],
  rows: (r) => {
    const f = r.network.funding;
    const fixed = f.mode === "fixedSeed";
    return [
      row("Funding in the scenario", "text", [fixed ? `Fixed seed in month ${f.seedMonth}` : "Auto-sized raise in month 1"]),
      row("Selected funding", "usd", [f.capitalSelected ?? null], { emphasis: "subtotal" }),
      row("Opening cash", "usd", [f.openingCash ?? null]),
      row("Peak cash need, 24 months", "usd", [f.peak24]),
      row("Peak cash need, 60 months", "usd", [f.peak60]),
      row("Auto-sized raise: 24-month peak, any reserve and minimum cash, less opening cash", "usd", [f.autoRaise24]),
      row("Required operating capital: 60-month peak cumulative operating need, before reserves, less opening cash", "usd", [f.requiredOperatingCapital ?? f.fundingToSustainability ?? null]),
      row("Liquidity reserve: the minimum cash balance", "usd", [f.liquidityReserve ?? f.minimumLiquidity ?? null]),
      row("Contingency reserve: the reserve percentage on the peak need", "usd", [f.contingencyReserve ?? null]),
      ...((f.openingCashCredit ?? 0) > 0 ? [row("Less opening cash beyond the operating need, applied against the reserves", "usd", [-(f.openingCashCredit ?? 0)])] : []),
      row("Minimum capitalization (60-month funding requirement)", "usd", [f.autoRaise60], { emphasis: "subtotal" }),
      row("External capital raised over 60 months", "usd", [f.externalCapitalRaised ?? null]),
      row("Strategic capital headroom: capital raised above the minimum capitalization, unallocated", "usd", [f.strategicHeadroom ?? null]),
      row("Reserve percentage on the peak cash need", "percent", [f.reservePercent ?? null]),
      row("Lowest cash balance", "usd", [f.troughCash]),
      row("Month of the lowest cash balance", "text", [monthText(f.troughMonth, "None")]),
      row("First month below zero", "text", [monthText(f.firstBreachMonth, "None")]),
      row("Gap to zero: further funding to stay above zero", "usd", [f.gapToZero], { emphasis: "total" }),
      row("Gap to the minimum: further funding to hold minimum liquidity", "usd", [f.gapToMinimum], { emphasis: "total" }),
      row("Months below minimum liquidity", "count", [f.minimumBreaches]),
      row("First month operating cash flow stays positive", "text", [monthText(f.firstSustainedPositiveMonth, "Not within 60 months")]),
      row("Cash at month 24", "usd", [f.cash24]),
      row("Cash at month 60", "usd", [r.network.rows[59].cash]),
    ];
  },
  dependsOn: {
    outputs: [
      "network.funding.mode",
      "network.funding.seedMonth",
      "network.funding.capitalSelected",
      "network.funding.openingCash",
      "network.funding.peak24",
      "network.funding.peak60",
      "network.funding.autoRaise24",
      "network.funding.autoRaise60",
      "network.funding.fundingToSustainability",
      "network.funding.reservePercent",
      "network.funding.minimumLiquidity",
      "network.funding.requiredOperatingCapital",
      "network.funding.liquidityReserve",
      "network.funding.contingencyReserve",
      "network.funding.openingCashCredit",
      "network.funding.externalCapitalRaised",
      "network.funding.strategicHeadroom",
      "network.funding.troughCash",
      "network.funding.troughMonth",
      "network.funding.firstBreachMonth",
      "network.funding.gapToZero",
      "network.funding.gapToMinimum",
      "network.funding.minimumBreaches",
      "network.funding.firstSustainedPositiveMonth",
      "network.funding.cash24",
      "network.rows.cash",
    ],
    parameters: fundingParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "The selected funding is the scenario's initial funding; the 60-month requirement and funding through sustainability are the total need, which can be larger.",
    "The gap to zero keeps cash above zero; the gap to the minimum keeps it above the minimum liquidity, so it is at least as large.",
    "Profitability is not cash-flow sustainability: the first month operating cash flow stays positive is the sustainability test.",
    NOT_ADVICE,
    HORIZON,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const capitalSensitivities: InvestorDataTable = {
  tableId: "capital.sensitivities",
  version: VERSION,
  reportId: "capital-requirements",
  title: "Sensitivity results",
  period: "point",
  columns: () => [
    "Change in 60-month funding need",
    "60-month funding need",
    "Change in auto-sized raise",
    "Auto-sized 24-month raise",
    "Lowest cash balance",
    "Gap to zero",
    "First month below zero",
    "First month operating cash flow stays positive",
    "Rank by change in funding need",
  ],
  rows: (r) => {
    const f = r.network.funding;
    const rank = (i: number) => r.tornado.ranked.find((x) => x.caseIndex === i)?.rank ?? null;
    const need = f.fundingToSustainability ?? Math.max(0, f.peak60 - (f.openingCash ?? 0));
    const cells = (x: (typeof r.sensitivities)[number]) => [
      x.needDelta,
      x.fundingNeed60,
      x.autoRaiseDelta,
      x.autoRaise24,
      x.troughCash,
      x.gapToZero,
      monthText(x.firstBreachMonth, "None"),
      monthText(x.firstSustainedPositiveMonth, "Not within 60 months"),
    ];
    return [
      row("Scenario as entered", "usd", [
        "Baseline",
        need,
        "Baseline",
        f.autoRaise24,
        f.troughCash,
        f.gapToZero,
        monthText(f.firstBreachMonth, "None"),
        monthText(f.firstSustainedPositiveMonth, "Not within 60 months"),
        "Baseline",
      ]),
      ...r.sensitivities.map((x, i) => row(x.label, "usd", [...cells(x), rank(i) === null ? "Not ranked" : String(rank(i))]),
      ),
      row(r.tornado.combined.label, "usd", [...cells(r.tornado.combined), "Combined"], { emphasis: "total" }),
    ];
  },
  dependsOn: {
    outputs: [
      "sensitivities.label",
      "sensitivities.needDelta",
      "sensitivities.fundingNeed60",
      "network.funding.fundingToSustainability",
      "sensitivities.autoRaiseDelta",
      "sensitivities.autoRaise24",
      "sensitivities.troughCash",
      "sensitivities.gapToZero",
      "sensitivities.firstBreachMonth",
      "sensitivities.firstSustainedPositiveMonth",
      "tornado.ranked.rank",
      "tornado.ranked.caseIndex",
      "tornado.combined",
      "network.funding.autoRaise24",
      "network.funding.troughCash",
      "network.funding.gapToZero",
      "network.funding.firstBreachMonth",
      "network.funding.firstSustainedPositiveMonth",
    ],
    parameters: sensitivityParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Each case changes one assumption and keeps the scenario's funding events; the combined downside applies every case at once. Rank orders the cases by the absolute change in the 60-month funding need: the peak cash need through month 60 less opening cash.",
    "Each case applies to every firm size: it changes the base (Medium) terms and the same input in the Small and Large terms where those sizes set their own value.",
    "With the three levers, the price, delivery cost and readiness cases are operating savings +5 points, the process efficiency gain 10 points lower and the transformation 6 months longer.",
    NOT_ADVICE,
    HORIZON,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const CAPITAL_TABLES: InvestorDataTable[] = [capitalMonthlyCashTable, capitalFundingSummaryTable, capitalSensitivities];
