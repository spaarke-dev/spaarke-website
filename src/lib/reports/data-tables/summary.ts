/**
 * R0 Executive Financial Summary: headline metrics and the five-year
 * consolidated summary. Selections of `network.annual`, `network.funding`
 * and `bridge`; the same figures the R1 to R5 exhibits report.
 */
import { summaryParameters } from "./params";
import { ENGINE, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, NETWORK_UNITS, NOT_DEFINED, VERSION, YEARS, derivedPercent, monthText, row, type InvestorDataTable } from "./common";

export const summaryHeadlineMetrics: InvestorDataTable = {
  tableId: "summary.headline-metrics",
  version: VERSION,
  reportId: "summary",
  title: "Headline metrics",
  period: "point",
  columns: () => ["Value"],
  rows: (r) => {
    const y5 = r.network.annual[4];
    const f = r.network.funding;
    return [
      row("Year 5 operating Firm-MSOs at year end", "count", [y5.live]),
      row("Year 5 fully activated Firm-MSOs at year end", "count", [y5.fullScope]),
      row("Year 5 recognized revenue", "usd", [y5.revenue]),
      row("Year 5 Firm-MSO gross profit, before central cost", "usd", [y5.gross]),
      row("Year 5 gross margin", "percent", [y5.margin]),
      row("Year 5 consolidated operating EBITDA, before capex and tax", "usd", [y5.ebitda]),
      row("Year 5 EBITDA margin (derived: EBITDA over recognized revenue)", "percent", [derivedPercent(y5.ebitda, y5.revenue) ?? NOT_DEFINED]),
      row("Year-one contracted fee, one member at full scope (not revenue)", "usd-k", [r.bridge.total]),
      row("Selected funding in the scenario", "usd", [f.capitalSelected ?? null]),
      row("Auto-sized 24-month raise", "usd", [f.autoRaise24]),
      row("Funding through sustainability: 60-month peak cash need less opening cash", "usd", [f.fundingToSustainability ?? null]),
      row("Lowest cash balance with the selected funding", "usd", [f.troughCash]),
      row("First month below zero", "text", [monthText(f.firstBreachMonth, "None")]),
      row("Further funding needed to stay above zero", "usd", [f.gapToZero]),
      row("First month operating cash flow stays positive", "text", [monthText(f.firstSustainedPositiveMonth, "Not within 60 months")]),
    ];
  },
  dependsOn: {
    outputs: [
      "network.annual.live",
      "network.annual.fullScope",
      "network.annual.revenue",
      "network.annual.gross",
      "network.annual.margin",
      "network.annual.ebitda",
      "bridge.total",
      "network.funding.capitalSelected",
      "network.funding.autoRaise24",
      "network.funding.fundingToSustainability",
      "network.funding.troughCash",
      "network.funding.firstBreachMonth",
      "network.funding.gapToZero",
      "network.funding.firstSustainedPositiveMonth",
    ],
    parameters: summaryParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS + " The contracted fee is one member's, in thousands.",
    "Recognized revenue is earned over the year as Firm-MSOs activate; the contracted fee is one member's annual fee at full scope and is not revenue.",
    "Firm-MSO gross profit is before central cost; consolidated operating EBITDA is after central cost and launch expense.",
    "Positive Year 5 EBITDA alone does not mean cash flow is sustainable; see the first month operating cash flow stays positive.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const summaryFiveYear: InvestorDataTable = {
  tableId: "summary.five-year",
  version: VERSION,
  reportId: "summary",
  title: "Five-year consolidated summary",
  period: "year",
  columns: () => YEARS,
  rows: (r) => {
    const a = r.network.annual;
    return [
      row("Firm-MSOs launched in the year", "count", a.map((y) => y.launches)),
      row("Operating Firm-MSOs at year end", "count", a.map((y) => y.live)),
      row("Fully activated Firm-MSOs at year end", "count", a.map((y) => y.fullScope)),
      row("Recognized revenue", "usd", a.map((y) => y.revenue)),
      row("Less delivery cost", "usd", a.map((y) => y.delivery)),
      row("Firm-MSO gross profit, before central cost", "usd", a.map((y) => y.gross), { emphasis: "subtotal" }),
      row("Gross margin", "percent", a.map((y) => y.margin)),
      row("Less central cost", "usd", a.map((y) => y.central)),
      row("Less launch expense", "usd", a.map((y) => y.launchExpense)),
      row("Consolidated operating EBITDA, before capex and tax", "usd", a.map((y) => y.ebitda), { emphasis: "total" }),
      row("EBITDA margin (derived: EBITDA over recognized revenue)", "percent", a.map((y) => derivedPercent(y.ebitda, y.revenue) ?? NOT_DEFINED)),
      row("Operating cash flow", "usd", a.map((y) => y.operatingCashFlow)),
      row("Funding received", "usd", a.map((y) => y.financing)),
      row("Cash at year end", "usd", a.map((y) => y.cashEnd), { emphasis: "total" }),
    ];
  },
  dependsOn: {
    outputs: [
      "network.annual.launches",
      "network.annual.live",
      "network.annual.fullScope",
      "network.annual.revenue",
      "network.annual.delivery",
      "network.annual.gross",
      "network.annual.margin",
      "network.annual.central",
      "network.annual.launchExpense",
      "network.annual.ebitda",
      "network.annual.operatingCashFlow",
      "network.annual.financing",
      "network.annual.cashEnd",
    ],
    parameters: summaryParameters,
  },
  notes: [
    ILLUSTRATIVE,
    NETWORK_UNITS,
    "Launched counts Firm-MSOs whose launch month falls in the year; operating counts those live at year end; fully activated counts those at full scope at year end.",
    "Capex, tax and payables are not modeled in the investor engine.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const SUMMARY_TABLES: InvestorDataTable[] = [summaryHeadlineMetrics, summaryFiveYear];
