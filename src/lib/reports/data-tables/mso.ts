/**
 * R2 Firm-MSO Profitability: one representative Firm-MSO's fee, delivery
 * cost by category, gross profit and margin by contract year, the margin
 * maturity schedule, and the productivity ledger. Selections of `maturity`,
 * `sizes.bySize` and `ledger`.
 */
import { sizeRows } from "../exhibits/firm-sizes";
import { CONTRACT_YEARS, ENGINE, FIRM_UNITS, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, NOT_DEFINED, VERSION, row, type InvestorDataTable } from "./common";
import { ledgerParameters, msoParameters } from "./params";

const MIX_NOTE = "With a firm mix, the main rows are the mix-weighted average Firm-MSO and the rows by size show each size on its own terms.";
const BEFORE_CENTRAL = "Firm-MSO gross profit is before central cost; consolidated operating EBITDA, after central cost and launch expense, is in Financial Performance.";

export const msoRevenueCost: InvestorDataTable = {
  tableId: "mso.revenue-cost",
  version: VERSION,
  reportId: "mso-profitability",
  title: "Representative Firm-MSO: revenue, delivery cost by category and gross profit",
  period: "year",
  columns: () => CONTRACT_YEARS,
  rows: (r) => {
    const m = r.maturity;
    return [
      row("Firm-MSO revenue: contracted fee at full scope", "usd-k", m.map((y) => y.revenue)),
      row("Delivery personnel", "usd-k", m.map((y) => y.costByClass.personnel)),
      row("Technology and AI", "usd-k", m.map((y) => y.costByClass.technology)),
      row("Other delivery cost", "usd-k", m.map((y) => y.costByClass.other)),
      row("Dedicated capacity", "usd-k", m.map((y) => y.costByClass.dedicated)),
      row("Assurance and minimum cost", "usd-k", m.map((y) => y.costByClass.assurance)),
      row("Delivery cost", "usd-k", m.map((y) => y.cost), { emphasis: "subtotal" }),
      row("Firm-MSO gross profit, before central cost", "usd-k", m.map((y) => y.gross), { emphasis: "total" }),
      row("Gross margin", "percent", m.map((y) => y.margin)),
      row("Operating contribution after illustrative allocated overhead", "usd-k", m.map((y) => y.contribution)),
      ...sizeRows(r, "Firm-MSO revenue", "usd-k", (o) => o.maturity.map((y) => y.revenue)),
      ...sizeRows(r, "Delivery cost", "usd-k", (o) => o.maturity.map((y) => y.cost)),
      ...sizeRows(r, "Gross profit before central cost", "usd-k", (o) => o.maturity.map((y) => y.gross)),
    ];
  },
  dependsOn: {
    outputs: [
      "maturity.revenue",
      "maturity.costByClass.personnel",
      "maturity.costByClass.technology",
      "maturity.costByClass.other",
      "maturity.costByClass.dedicated",
      "maturity.costByClass.assurance",
      "maturity.cost",
      "maturity.gross",
      "maturity.margin",
      "maturity.contribution",
      "sizes.bySize.maturity",
    ],
    parameters: msoParameters,
  },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    "One Firm-MSO at full scope by contract year; the network's recognized revenue phases each Firm-MSO in over its activation ramp.",
    BEFORE_CENTRAL,
    "The operating contribution after an illustrative allocated overhead is a standalone diagnostic; the network model deducts the full central budget once instead.",
    MIX_NOTE,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const msoMarginMaturity: InvestorDataTable = {
  tableId: "mso.margin-maturity",
  version: VERSION,
  reportId: "mso-profitability",
  title: "Margin maturity schedule",
  period: "year",
  columns: () => CONTRACT_YEARS,
  rows: (r) => [
    row("Gross margin, representative Firm-MSO", "percent", r.maturity.map((y) => y.margin ?? NOT_DEFINED), { emphasis: "total" }),
    ...sizeRows(r, "Gross margin", "percent", (o) => o.maturity.map((y) => y.margin ?? NOT_DEFINED)),
    ...sizeRows(r, "Gross profit before central cost", "usd-k", (o) => o.maturity.map((y) => y.gross)),
  ],
  dependsOn: { outputs: ["maturity.margin", "sizes.bySize.maturity.margin", "sizes.bySize.maturity.gross"], parameters: msoParameters },
  notes: [
    ILLUSTRATIVE,
    "Margin expansion comes from the planned delivery cost by year, technology-led expansion included; it is a target, not an observed result.",
    BEFORE_CENTRAL,
    MIX_NOTE,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const msoProductivityLedger: InvestorDataTable = {
  tableId: "mso.productivity-ledger",
  version: VERSION,
  reportId: "mso-profitability",
  title: "Productivity ledger: released hours and realized savings",
  period: "point",
  columns: () => ["One repeatable process, annual"],
  rows: (r) => {
    const l = r.ledger;
    return [
      row("Baseline human hours", "hours", [l.hours.baseline]),
      row("Actual human hours, review and exceptions included", "hours", [l.hours.actual]),
      row("Released hours (capacity, not savings)", "hours", [l.hours.released], { emphasis: "subtotal" }),
      row("Released hours redeployed", "hours", [l.allocation.redeployed]),
      row("Released hours monetized as additional work", "hours", [l.allocation.monetized]),
      row("Released hours avoiding future hiring", "hours", [l.allocation.avoidedHiring]),
      row("Released hours retired", "hours", [l.allocation.retired]),
      row("Released hours unallocated", "hours", [l.allocation.unallocated]),
      row("Modeled baseline labor cost (not cash)", "usd-k", [l.modeled.baselineCost]),
      row("Modeled residual human cost (not cash)", "usd-k", [l.modeled.residualHuman]),
      row("Modeled AI and technology cost (not cash)", "usd-k", [l.modeled.ai]),
      row("Modeled cost reduction (not cash)", "percent", [l.modeled.reductionPercent ?? NOT_DEFINED]),
      row("Recurring cash savings: spend removed less recurring technology cost", "usd-k", [l.cash.recurring]),
      row("One-time cash cost", "usd-k", [l.cash.oneTime]),
      row("Net realized savings", "usd-k", [l.cash.net], { emphasis: "total" }),
      row("Avoided forecast increment (lowers a forecast, not current spend)", "usd-k", [l.cash.avoidedForecastIncrement]),
      row("Basis", "text", [l.cash.basis === "projected" ? "Projected" : "Realized"]),
    ];
  },
  dependsOn: {
    outputs: [
      "ledger.hours.baseline",
      "ledger.hours.actual",
      "ledger.hours.released",
      "ledger.allocation.redeployed",
      "ledger.allocation.monetized",
      "ledger.allocation.avoidedHiring",
      "ledger.allocation.retired",
      "ledger.allocation.unallocated",
      "ledger.modeled.baselineCost",
      "ledger.modeled.residualHuman",
      "ledger.modeled.ai",
      "ledger.modeled.reductionPercent",
      "ledger.cash.recurring",
      "ledger.cash.oneTime",
      "ledger.cash.net",
      "ledger.cash.avoidedForecastIncrement",
      "ledger.cash.basis",
    ],
    parameters: ledgerParameters,
  },
  notes: [
    ILLUSTRATIVE,
    "Amounts in US dollars thousands.",
    "Released hours are capacity, not savings. Cash savings come only from spend actually removed (the realization share), net of the full technology cost; never released hours times a rate.",
    "The ledger uses Medium terms for a firm mix: it is not weighted by firm size.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const MSO_TABLES: InvestorDataTable[] = [msoRevenueCost, msoProductivityLedger, msoMarginMaturity];
