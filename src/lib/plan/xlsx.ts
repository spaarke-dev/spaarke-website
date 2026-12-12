/**
 * The plan workbook (BP-01 FR-58; task 057): values only, built with
 * exceljs from the same report tables as the CSVs (reports.ts), so every
 * cell is a figure from one result set. No formulas: the Readme says it is
 * not an editable model.
 *
 * Monthly tables carry 60 month columns and five annual summaries: flows
 * sum their months, balances and levels take the year's last month. The
 * statements already carry their annual totals from the result.
 */
import ExcelJS from "exceljs";
import { periodize } from "./periods";
import { buildReports, type Cell, type ReportTable } from "./reports";
import type { PlanResultSet } from "./results";
import { periodLabels } from "./periods";
import { isCommercial, type PlanInputs } from "./types";

export const XLSX_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type Rule = "flow" | "point";
/** One table placed on a sheet; `rule` adds annual summaries to a monthly table. */
type Block = { table: ReportTable; rule?: (row: Cell[]) => Rule };

const flow = () => "flow" as const;
const point = () => "point" as const;
// Network months: counts of live cohorts and annualized fee levels are levels; the rest are flows.
const NETWORK_POINT = new Set(["Live cohorts", "Cohorts at full scope", "Contracted fees, annualized", "Activated fees, annualized"]);

export const SHEETS = ["Readme", "Inputs", "Launches", "Cohorts", "CommercialFees", "Assurance", "Productivity", "Workforce", "Opex", "WC", "Capex", "Financing", "P&L", "BS", "CF", "Funding", "Scenarios", "Checks"] as const;

/** The sheets a plan's workbook has: CommercialFees only in commercial mode (BP-02 task 086). */
const COMMERCIAL_SHEETS = new Set<string>(["CommercialFees", "Assurance", "Productivity"]);
export const sheetsFor = (inputs: PlanInputs) => SHEETS.filter((n) => !COMMERCIAL_SHEETS.has(n) || isCommercial(inputs));

const DEFINITIONS: [string, string][] = [
  ["Units", "USD thousands unless a column says otherwise. Months are M1 to M60 from the plan's start; years are the five 12-month periods."],
  ["Sign convention", "On the statements, costs and cash outflows are negative. Schedule lines are posted amounts in their account's direction, so a cost or outflow is positive there."],
  ["Annual summaries", "Flows sum their 12 months. Balances, cohort counts and annualized fee levels take the year's last month."],
  ["Requirements", "The 24- and 60-month requirements are the single initial raise that covers the deepest cumulative shortfall before funding within that horizon, plus the reserve, less opening cash."],
  ["Reserve", "A level held in cash, a share of the peak deficit or a fixed amount. It is never spent."],
  ["Lowest cash and gaps", "Lowest cash is the lowest closing cash with the included funding events. The amounts still to fund are what the funding schedule lacks to stay above zero or to keep the reserve; the plan shows them and does not fill them."],
  ["Variance bridge", "From the reference to this plan, one group of inputs at a time, recalculated after each. It shows timing and driver changes, not causal attribution: another order would split the total differently."],
  ["Checks", "The balance sheet balances, cash rolls forward, direct and indirect operating cash agree, and schedules roll forward, each to within one cent."],
  ["Unconfirmed lines", "Depreciation, interest and tax are marked unconfirmed until their policies are approved or reviewed; net income is not approved net income until then."],
];

const SHEET_GUIDE: [string, string][] = [
  ["Inputs", "The assumptions register and every saved input."],
  ["Launches", "Launches, live cohorts and cohorts at full scope by month."],
  ["Cohorts", "Fees, revenue, delivery cost and launch cost by month, and the network schedule."],
  ["CommercialFees", "Commercial mode: fees earned by component, delivery cost by line, billing, contract balances and the year-one fee bridge."],
  ["Assurance", "Commercial mode: live Firm-MSOs by readiness gate and the floor and assurance cost, by month."],
  ["Productivity", "Commercial mode: the productivity ledger for one process, annual; analysis, not in the statements."],
  ["Workforce", "Central payroll and burden by position, headcount and FTE."],
  ["Opex", "Central nonpayroll expense lines."],
  ["WC", "Working capital: receivables, payables and their balances."],
  ["Capex", "Capital spending, depreciation and tax."],
  ["Financing", "Funding events, debt and distributions."],
  ["P&L, BS, CF", "The three statements by month with annual totals."],
  ["Funding", "Funding measures, cash by month and sensitivities."],
  ["Scenarios", "The scenarios side by side, the bridge from the reference and each scenario's changes."],
  ["Checks", "Reconciliation checks, planning warnings and what approval still needs."],
];

/** Every sheet's blocks, from the report tables. */
export function workbookSheets(set: PlanResultSet): { name: (typeof SHEETS)[number]; title: string; blocks: Block[] }[] {
  const tables = new Map<string, ReportTable>(buildReports(set).flatMap((r) => r.tables.map((t) => [t.id, t] as const)));
  const t = (id: string) => tables.get(id);
  const only = (...b: (Block | null)[]) => b.filter((x): x is Block => x !== null);
  const block = (id: string, rule?: Block["rule"]): Block | null => (t(id) ? { table: t(id)!, rule } : null);
  const network = t("schedule-network-months")!;
  const launches: ReportTable = { ...network, id: "launches", title: "Launches and cohorts", rows: network.rows.filter((r) => ["Launches", "Live cohorts", "Cohorts at full scope"].includes(String(r[0]))), note: "Counts of cohorts." };
  const cohorts: ReportTable = { ...network, id: "cohorts", title: "Network fees and costs", rows: network.rows.filter((r) => !["Launches", "Live cohorts", "Cohorts at full scope"].includes(String(r[0]))) };
  const networkRule = (row: Cell[]): Rule => (NETWORK_POINT.has(String(row[0])) ? "point" : "flow");
  const sheets: { name: (typeof SHEETS)[number]; title: string; blocks: Block[] }[] = [
    { name: "Readme", title: "About this workbook", blocks: [] },
    { name: "Inputs", title: "Inputs", blocks: only(block("assumptions-register"), block("assumptions-snapshot")) },
    { name: "Launches", title: "Launches", blocks: [{ table: launches, rule: networkRule }] },
    { name: "Cohorts", title: "Cohorts", blocks: only({ table: cohorts, rule: networkRule }, block("schedule-operating", flow), block("schedule-operating-balances", point)) },
    {
      name: "CommercialFees",
      title: "Commercial fees and costs",
      blocks: only(block("schedule-commercial-fees", flow), block("schedule-commercial-costs", flow), block("schedule-commercial-billing", flow), block("schedule-commercial-billing-balances", point), block("schedule-commercial-fee-bridge")),
    },
    { name: "Assurance", title: "Readiness gates", blocks: only(block("schedule-commercial-assurance", (row) => (String(row[0]).startsWith("Floor") ? "flow" : "point"))) },
    { name: "Productivity", title: "Productivity ledger", blocks: only(block("schedule-commercial-productivity")) },
    { name: "Workforce", title: "Workforce", blocks: only(block("schedule-workforce", flow), block("schedule-workforce-metrics", point)) },
    { name: "Opex", title: "Central expenses", blocks: only(block("schedule-expenses", flow)) },
    { name: "WC", title: "Working capital", blocks: only(block("schedule-working-capital", flow), block("schedule-working-capital-balances", point)) },
    { name: "Capex", title: "Capex and tax", blocks: only(block("schedule-capex", flow), block("schedule-capex-balances", point), block("schedule-tax", flow), block("schedule-tax-balances", point)) },
    { name: "Financing", title: "Financing", blocks: only(block("funding-events"), block("schedule-financing", flow), block("schedule-financing-balances", point)) },
    { name: "P&L", title: "Income statement", blocks: only(block("statement-pl")) },
    { name: "BS", title: "Balance sheet", blocks: only(block("statement-bs")) },
    { name: "CF", title: "Cash flow", blocks: only(block("statement-cf")) },
    { name: "Funding", title: "Funding", blocks: only(block("funding-measures"), block("funding-monthly", point), block("funding-sensitivities")) },
    {
      name: "Scenarios",
      title: "Scenarios",
      blocks: only(block("comparison-scenarios"), block("comparison-reference"), ...[...tables.keys()].filter((k) => k.startsWith("comparison-bridge-")).map((k) => block(k)), block("assumptions-scenarios")),
    },
    { name: "Checks", title: "Checks", blocks: only(block("checks-reconciliation"), block("checks-warnings"), block("approval-requirements")) },
  ];
  const shown = sheetsFor(set.inputs);
  return sheets.filter((x) => shown.includes(x.name));
}

/**
 * A monthly table with its annual summaries: label columns, 60 months, five
 * years and, for flows, the existing Total column. Statements, which already
 * carry their years, and tables without months are returned unchanged.
 */
export function withAnnual(table: ReportTable, monthLabels: string[], yearLabels: string[], rule?: Block["rule"]): ReportTable {
  const ms = table.columns.indexOf(monthLabels[0]);
  if (!rule || ms < 0) return table;
  const after = table.columns.slice(ms + 60);
  const keepTotal = after.length === 1 && after[0] === "Total";
  return {
    ...table,
    columns: [...table.columns.slice(0, ms + 60), ...yearLabels, ...(keepTotal ? ["Total"] : [])],
    rows: table.rows.map((row) => {
      const months = row.slice(ms, ms + 60).map((v) => (typeof v === "number" ? v : 0));
      const r = rule(row);
      const years = periodize(months, "year", r === "flow" ? "flow" : "point");
      return [...row.slice(0, ms + 60), ...years, ...(keepTotal ? [row[ms + 60]] : [])];
    }),
  };
}

const AMOUNT = '#,##0.0;-#,##0.0;0';
const INTEGER_COLUMN = /^(month|version|parent version|failing checks|month of lowest cash)$/i;

export async function buildWorkbook(set: PlanResultSet): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Spaarke Business Planning Lab";
  wb.created = new Date(set.generatedAt);
  wb.modified = new Date(set.generatedAt);
  wb.title = `${set.plan.name}, version ${set.plan.version}`;
  const monthLabels = periodLabels("month", set.inputs.fiscalStart);
  const yearLabels = periodLabels("year", set.inputs.fiscalStart);

  for (const sheet of workbookSheets(set)) {
    const ws = wb.addWorksheet(sheet.name);
    if (sheet.name === "Readme") {
      writeReadme(ws, set);
      continue;
    }
    ws.addRow([sheet.title]).font = { bold: true, size: 14 };
    ws.addRow([`${set.plan.name}, version ${set.plan.version}, ${set.scenario?.label ?? "base"} scenario. Values only; see Readme.`]).font = { italic: true, color: { argb: "FF555555" } };
    let frozen: { x: number; y: number } | null = null;
    for (const b of sheet.blocks) {
      const table = withAnnual(b.table, monthLabels, yearLabels, b.rule);
      ws.addRow([]);
      ws.addRow([table.title]).font = { bold: true };
      if (table.note) ws.addRow([table.note]).font = { italic: true, color: { argb: "FF555555" } };
      const head = ws.addRow(table.columns);
      head.font = { bold: true };
      head.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F0EE" } }));
      const ms = table.columns.indexOf(monthLabels[0]);
      if (!frozen) frozen = { x: ms > 0 ? ms : 1, y: head.number };
      for (const r of table.rows) {
        const row = ws.addRow(r.map((v) => (v === null || v === "" ? null : v)));
        row.eachCell((c, col) => {
          if (typeof c.value === "number") c.numFmt = INTEGER_COLUMN.test(table.columns[col - 1] ?? "") ? "0" : AMOUNT;
        });
      }
    }
    if (frozen) ws.views = [{ state: "frozen", xSplit: frozen.x, ySplit: frozen.y }];
    ws.columns.forEach((col, i) => (col.width = i === 0 ? 38 : i < 3 ? 22 : 12));
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function writeReadme(ws: ExcelJS.Worksheet, set: PlanResultSet): void {
  const reports = buildReports(set);
  const table = (id: string) => reports.flatMap((r) => r.tables).find((t) => t.id === id);
  ws.addRow(["Spaarke business plan workbook"]).font = { bold: true, size: 14 };
  ws.addRow(["Values only. This workbook is not an editable model: it has no formulas, and changing a cell recalculates nothing. Change the plan in the Business Planning Lab and export again."]).font = { bold: true };
  const section = (title: string, rows: Cell[][]) => {
    ws.addRow([]);
    ws.addRow([title]).font = { bold: true };
    for (const r of rows) {
      const row = ws.addRow(r);
      row.eachCell((c) => {
        if (typeof c.value === "number") c.numFmt = AMOUNT;
      });
    }
  };
  section("Plan, engine and sources", [
    ...(table("summary-about")?.rows ?? []),
    ["Reference compared against", set.reference ? `${set.reference.name}, version ${set.reference.version}` : "None"],
  ]);
  section("Approval status", table("approval-status")?.rows ?? []);
  section("Headline figures (USD thousands)", table("summary-headlines")?.rows ?? []);
  section("Open points", table("summary-notes")?.rows ?? []);
  section("Calculation definitions", DEFINITIONS);
  section("Sheets", SHEET_GUIDE.filter(([name]) => !COMMERCIAL_SHEETS.has(name) || isCommercial(set.inputs)));
  section("Input snapshot", [["The full input snapshot the engine read is on the Inputs sheet, under Input snapshot."]]);
  ws.getColumn(1).width = 34;
  ws.getColumn(2).width = 110;
  ws.eachRow((row) => row.eachCell((c) => (c.alignment = { wrapText: true, vertical: "top" })));
}
