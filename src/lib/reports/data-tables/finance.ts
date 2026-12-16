/**
 * R4 Financial Performance: the consolidated annual P&L and its monthly
 * schedule. Selections of `network.annual` and `network.rows`; the annual
 * figures are the engine's own sums of its months.
 */
import { ENGINE, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, MONTHS, NETWORK_UNITS, NOT_DEFINED, NOT_MODELED, VERSION, YEARS, derivedPercent, row, type InvestorDataTable } from "./common";
import { cashParameters, financeParameters } from "./params";

const EBITDA = "Consolidated operating EBITDA, before capex and tax";

export const financeAnnualPl: InvestorDataTable = {
  tableId: "finance.annual-pl",
  version: VERSION,
  reportId: "financial-performance",
  title: "Consolidated annual P&L",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const a = r.network.annual;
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
      row(EBITDA, "usd", a.map((y) => y.ebitda), { emphasis: "total" }),
      row("EBITDA margin (derived: EBITDA over recognized revenue)", "percent", a.map((y) => derivedPercent(y.ebitda, y.revenue) ?? NOT_DEFINED)),
      row("Operating cash flow", "usd", a.map((y) => y.operatingCashFlow)),
      row("Contracted fees, annualized at full scope, operating Firm-MSOs at year end (not revenue)", "usd", a.map((y) => y.contractedFees)),
      row("Capital expenditure", "text", a.map(() => NOT_MODELED)),
      row("Income tax", "text", a.map(() => NOT_MODELED)),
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
    ],
    parameters: financeParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Recognized revenue is earned as Firm-MSOs activate; contracted fees are the annualized full-scope fees of the Firm-MSOs operating at year end and are not revenue.",
    "Firm-MSO gross profit is before central cost; consolidated operating EBITDA is after central cost and launch expense.",
    "Capex, tax and payables are not modeled in the investor engine, so they read Not modeled, never zero.",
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
    return [
      row("Recognized revenue", "usd", m.map((x) => x.revenue)),
      row("Less delivery cost", "usd", m.map((x) => x.delivery)),
      row("Firm-MSO gross profit, before central cost", "usd", m.map((x) => x.gross), { emphasis: "subtotal" }),
      row("Less central cost", "usd", m.map((x) => x.central)),
      row("Less launch expense", "usd", m.map((x) => x.launchExpense)),
      row(EBITDA, "usd", m.map((x) => x.ebitda), { emphasis: "total" }),
      row("Operating cash flow", "usd", m.map((x) => x.operatingCashFlow)),
    ];
  },
  dependsOn: {
    outputs: ["network.rows.revenue", "network.rows.delivery", "network.rows.gross", "network.rows.central", "network.rows.launchExpense", "network.rows.ebitda", "network.rows.operatingCashFlow"],
    parameters: financeParameters,
  },
  notes: [ILLUSTRATIVE, NETWORK_UNITS, "Each year of the annual P&L is the sum of its twelve months."],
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
      row("Capital expenditure", "text", a.map(() => NOT_MODELED)),
      row("Income tax", "text", a.map(() => NOT_MODELED)),
      row("Payables", "text", a.map(() => NOT_MODELED)),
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
    ],
    parameters: [...new Set([...financeParameters, ...cashParameters])],
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Operating cash flow is operating EBITDA plus cash collected less revenue earned, less the year's other working capital.",
    "Contract liabilities are a year-end balance of services billed in advance and not yet delivered, not additional revenue. Collections assume every invoice is paid after the collection lag; bad debt is not modeled.",
    "Capex, tax and payables are not modeled in the investor engine, so they read Not modeled, never zero, and no free cash flow is shown.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const FINANCE_TABLES: InvestorDataTable[] = [financeAnnualPl, financeCashConversion, financeMonthly];
