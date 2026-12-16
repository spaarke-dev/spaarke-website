/**
 * R4 Financial Performance: the consolidated annual P&L and its monthly
 * schedule. Selections of `network.annual` and `network.rows`; the annual
 * figures are the engine's own sums of its months.
 */
import { ENGINE, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, MONTHS, NETWORK_UNITS, NOT_DEFINED, NOT_MODELED, VERSION, YEARS, derivedPercent, row, type InvestorDataTable } from "./common";
import { cashParameters, financeParameters } from "./params";

const EBITDA = "Consolidated operating EBITDA, before capex and tax";

/**
 * Engine 05.19: a row of figures when the scenario enters its input, otherwise "Not modeled" text in every column, never
 * zeros (decision M7). `on` reads `network.financials.entered`.
 */
const modeled = (label: string, on: boolean, cells: number[], columns: readonly string[], extra: Parameters<typeof row>[3] = {}) =>
  on ? row(label, "usd", cells, extra) : row(label, "text", columns.map(() => NOT_MODELED));
const ENGINE_0519_PARAMETERS = ["capex1", "capex2", "capex3", "capex4", "capex5", "depreciationLife", "taxRate", "payablesDays", "badDebtRate", "onboardingLimit"];
const BELOW_EBITDA_NOTE =
  "Engine 05.19: bad debt (the share of billed revenue never collected) sits inside EBITDA. EBIT is EBITDA less straight-line depreciation of the capital expenditure; the model has no interest, so EBIT is the pre-tax income. Income tax is the tax rate on each year's positive EBIT after losses carried forward, booked and paid in the year's last month. Free cash flow is operating cash flow less capital expenditure and income tax paid. The Rule of 40 adds revenue growth to the EBITDA margin (or the free cash flow margin) and is not defined in Year 1. Capex, depreciation, tax, payables and bad debt read Not modeled while their inputs are not entered.";

export const financeAnnualPl: InvestorDataTable = {
  tableId: "finance.annual-pl",
  version: VERSION,
  reportId: "financial-performance",
  title: "Consolidated annual P&L",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const a = r.network.annual;
    const on = r.network.financials.entered;
    return [
      row("Base fees", "usd", a.map((y) => y.fees.base)),
      row("Options", "usd", a.map((y) => y.fees.options)),
      row("Overage", "usd", a.map((y) => y.fees.overage)),
      row("Dedicated capacity", "usd", a.map((y) => y.fees.dedicated)),
      row("Reimbursables", "usd", a.map((y) => y.fees.reimbursables)),
      row("Less credits", "usd", a.map((y) => y.fees.credits)),
      row("Recognized revenue", "usd", a.map((y) => y.revenue), { emphasis: "subtotal" }),
      row("Delivery personnel", "usd", a.map((y) => y.costs.personnel)),
      row("Technology and AI", "usd", a.map((y) => y.costs.technology)),
      row("Other delivery cost", "usd", a.map((y) => y.costs.other)),
      row("Dedicated capacity cost", "usd", a.map((y) => y.costs.dedicated)),
      row("Assurance and minimum cost", "usd", a.map((y) => y.costs.assurance)),
      row("Delivery cost", "usd", a.map((y) => y.delivery), { emphasis: "subtotal" }),
      row("Firm-MSO gross profit, before central cost", "usd", a.map((y) => y.gross), { emphasis: "subtotal" }),
      row("Gross margin", "percent", a.map((y) => y.margin)),
      row("Less central cost", "usd", a.map((y) => y.central)),
      row("Central cost, share of revenue (derived)", "percent", a.map((y) => derivedPercent(y.central, y.revenue) ?? NOT_DEFINED)),
      row("Less launch expense", "usd", a.map((y) => y.launchExpense)),
      modeled("Less bad debt", on.badDebt, a.map((y) => y.badDebt), YEARS),
      row(EBITDA, "usd", a.map((y) => y.ebitda), { emphasis: "total" }),
      row("EBITDA margin (derived: EBITDA over recognized revenue)", "percent", a.map((y) => derivedPercent(y.ebitda, y.revenue) ?? NOT_DEFINED)),
      row("Operating cash flow", "usd", a.map((y) => y.operatingCashFlow)),
      row("Contracted fees, annualized at full scope, operating Firm-MSOs at year end (not revenue)", "usd", a.map((y) => y.contractedFees)),
      modeled("Capital expenditure", on.capex, a.map((y) => y.capex), YEARS),
      modeled("Income tax", on.tax, a.map((y) => y.tax), YEARS),
      // Engine 05.19: below EBITDA to net income, and free cash flow after capex and tax.
      modeled("Less depreciation", on.capex, a.map((y) => y.depreciation), YEARS),
      row("EBIT (EBITDA less depreciation; pre-tax income, no interest modeled)", "usd", a.map((y) => y.ebit), { emphasis: "subtotal" }),
      row("Net income", "usd", a.map((y) => y.netIncome), { emphasis: "total" }),
      row("Free cash flow, after capex and tax", "usd", a.map((y) => y.freeCashFlow), { emphasis: "subtotal" }),
      row("Free cash flow margin", "percent", a.map((y) => y.fcfMargin ?? NOT_DEFINED)),
      row("Revenue growth over the prior year", "percent", a.map((y) => y.revenueGrowth ?? NOT_DEFINED)),
      row("Rule of 40: revenue growth plus EBITDA margin", "percent", a.map((y) => y.ruleOf40 ?? NOT_DEFINED)),
      row("Rule of 40: revenue growth plus free cash flow margin", "percent", a.map((y) => y.ruleOf40Fcf ?? NOT_DEFINED)),
      modeled("Losses carried forward at year end", on.tax, a.map((y) => y.lossCarryforward), YEARS),
    ];
  },
  dependsOn: {
    outputs: [
      "network.annual.fees.base",
      "network.annual.fees.options",
      "network.annual.fees.overage",
      "network.annual.fees.dedicated",
      "network.annual.fees.reimbursables",
      "network.annual.fees.credits",
      "network.annual.revenue",
      "network.annual.costs.personnel",
      "network.annual.costs.technology",
      "network.annual.costs.other",
      "network.annual.costs.dedicated",
      "network.annual.costs.assurance",
      "network.annual.delivery",
      "network.annual.gross",
      "network.annual.margin",
      "network.annual.central",
      "network.annual.launchExpense",
      "network.annual.ebitda",
      "network.annual.operatingCashFlow",
      "network.annual.contractedFees",
      "network.annual.badDebt",
      "network.annual.capex",
      "network.annual.tax",
      "network.annual.depreciation",
      "network.annual.ebit",
      "network.annual.netIncome",
      "network.annual.freeCashFlow",
      "network.annual.fcfMargin",
      "network.annual.revenueGrowth",
      "network.annual.ruleOf40",
      "network.annual.ruleOf40Fcf",
      "network.annual.lossCarryforward",
      "network.financials.entered",
    ],
    parameters: [...new Set([...financeParameters, ...ENGINE_0519_PARAMETERS])],
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Recognized revenue is earned as Firm-MSOs activate; contracted fees are the annualized full-scope fees of the Firm-MSOs operating at year end and are not revenue.",
    "Firm-MSO gross profit is before central cost; consolidated operating EBITDA is after central cost and launch expense.",
    BELOW_EBITDA_NOTE,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const financeMonthly: InvestorDataTable = {
  tableId: "finance.monthly",
  version: VERSION,
  reportId: "financial-performance",
  title: "Monthly revenue, cost, EBITDA and operating cash flow",
  period: "month",
  columns: () => MONTHS,
  rows: (r) => {
    const m = r.network.rows;
    const on = r.network.financials.entered;
    return [
      row("Recognized revenue", "usd", m.map((x) => x.revenue)),
      row("Less delivery cost", "usd", m.map((x) => x.delivery)),
      row("Firm-MSO gross profit, before central cost", "usd", m.map((x) => x.gross), { emphasis: "subtotal" }),
      row("Less central cost", "usd", m.map((x) => x.central)),
      row("Less launch expense", "usd", m.map((x) => x.launchExpense)),
      modeled("Less bad debt", on.badDebt, m.map((x) => x.badDebt), MONTHS),
      row(EBITDA, "usd", m.map((x) => x.ebitda), { emphasis: "total" }),
      row("Operating cash flow", "usd", m.map((x) => x.operatingCashFlow)),
      // Engine 05.19
      modeled("Less depreciation", on.capex, m.map((x) => x.depreciation), MONTHS),
      row("EBIT", "usd", m.map((x) => x.ebit), { emphasis: "subtotal" }),
      modeled("Income tax (booked in the year's last month)", on.tax, m.map((x) => x.tax), MONTHS),
      row("Net income", "usd", m.map((x) => x.netIncome), { emphasis: "total" }),
      modeled("Capital expenditure", on.capex, m.map((x) => x.capex), MONTHS),
      modeled("Income tax paid", on.tax, m.map((x) => x.taxPaid), MONTHS),
      row("Free cash flow, after capex and tax", "usd", m.map((x) => x.freeCashFlow), { emphasis: "subtotal" }),
      modeled("Payables at month end", on.payables, m.map((x) => x.payables), MONTHS),
    ];
  },
  dependsOn: {
    outputs: [
      "network.rows.revenue",
      "network.rows.delivery",
      "network.rows.gross",
      "network.rows.central",
      "network.rows.launchExpense",
      "network.rows.ebitda",
      "network.rows.operatingCashFlow",
      "network.rows.badDebt",
      "network.rows.depreciation",
      "network.rows.ebit",
      "network.rows.tax",
      "network.rows.netIncome",
      "network.rows.capex",
      "network.rows.taxPaid",
      "network.rows.freeCashFlow",
      "network.rows.payables",
      "network.financials.entered",
    ],
    parameters: [...new Set([...financeParameters, ...ENGINE_0519_PARAMETERS])],
  },
  notes: [ILLUSTRATIVE, NETWORK_UNITS, "Each year of the annual P&L is the sum of its twelve months.", BELOW_EBITDA_NOTE],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

/**
 * Revenue to cash by year (owner brief "05 Financial Performance", 2026-12-16): earned, billed and collected, the
 * year-end balances between them, and operating EBITDA to operating cash flow. The year's other working capital is
 * the change in the engine's cumulative balance; every other cell is an engine output.
 */
export const financeCashConversion: InvestorDataTable = {
  tableId: "finance.cash-conversion",
  version: VERSION,
  reportId: "financial-performance",
  title: "Revenue earned, billed and collected, and operating EBITDA to operating cash flow",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const a = r.network.annual;
    const on = r.network.financials.entered;
    return [
      row("Revenue earned", "usd", a.map((y) => y.revenue)),
      row("Billed", "usd", a.map((y) => y.billed)),
      row("Collected", "usd", a.map((y) => y.collected)),
      row("Collected less earned (derived)", "usd", a.map((y) => y.collected - y.revenue)),
      row("Receivables at year end", "usd", a.map((y) => y.receivables)),
      row("Contract assets at year end", "usd", a.map((y) => y.contractAssets)),
      row("Contract liabilities at year end", "usd", a.map((y) => y.contractLiabilities)),
      row(EBITDA, "usd", a.map((y) => y.ebitda), { emphasis: "subtotal" }),
      row("Other working capital in the year (derived)", "usd", a.map((y, i) => y.otherWC - (i === 0 ? 0 : a[i - 1].otherWC))),
      row("Operating cash flow", "usd", a.map((y) => y.operatingCashFlow), { emphasis: "total" }),
      modeled("Capital expenditure", on.capex, a.map((y) => y.capex), YEARS),
      modeled("Income tax", on.tax, a.map((y) => y.taxPaid), YEARS),
      modeled("Payables", on.payables, a.map((y) => y.payables), YEARS),
      // Engine 05.19
      modeled("Bad debt written off", on.badDebt, a.map((y) => y.badDebt), YEARS),
      row("Free cash flow, after capex and tax", "usd", a.map((y) => y.freeCashFlow), { emphasis: "total" }),
    ];
  },
  dependsOn: {
    outputs: [
      "network.annual.revenue",
      "network.annual.billed",
      "network.annual.collected",
      "network.annual.receivables",
      "network.annual.contractAssets",
      "network.annual.contractLiabilities",
      "network.annual.ebitda",
      "network.annual.otherWC",
      "network.annual.operatingCashFlow",
      "network.annual.capex",
      "network.annual.taxPaid",
      "network.annual.payables",
      "network.annual.badDebt",
      "network.annual.freeCashFlow",
      "network.financials.entered",
    ],
    parameters: [...new Set([...financeParameters, ...cashParameters, ...ENGINE_0519_PARAMETERS])],
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Operating cash flow is operating EBITDA plus cash collected less revenue earned, less the year's other working capital; with bad debt or payables entered, plus the bad debt expense and the change in payables.",
    "Contract liabilities are a year-end balance of services billed in advance and not yet delivered, not additional revenue. Collections are paid after the collection lag, less the bad debt share of billed revenue when it is entered.",
    "Income tax is the tax paid in the year. Free cash flow is operating cash flow less capital expenditure and income tax paid. Capex, tax, payables and bad debt read Not modeled while their inputs are not entered, never zero.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const FINANCE_TABLES: InvestorDataTable[] = [financeAnnualPl, financeCashConversion, financeMonthly];
