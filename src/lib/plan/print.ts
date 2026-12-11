/**
 * The printable report (BP-01 FR-58; task 058): the executive and financial
 * report as sections of tables, read from the same report catalogue as the
 * CSV and the workbook. Annual sections come first; the monthly figures
 * follow in their own sections, one table per year (12 months and the year),
 * so no table is wider than a landscape page. Pure.
 */
import { buildReports, type Cell, type ReportTable } from "./reports";
import { periodLabels } from "./periods";
import type { PlanResultSet } from "./results";

/** How a table's numbers print: amounts in USD thousands, or plain values. */
export type PrintTable = ReportTable & { amounts: boolean };
export type PrintSection = { id: string; title: string; intro?: string; tables: PrintTable[]; monthly?: true };

const AMOUNT_TABLES = new Set([
  "summary-headlines",
  "summary-annual",
  "statement-pl",
  "statement-bs",
  "statement-cf",
  "funding-measures",
  "funding-events",
  "funding-sensitivities",
  "funding-monthly",
  "comparison-scenarios",
  "comparison-reference",
]);

export function printSections(set: PlanResultSet): PrintSection[] {
  const tables = new Map<string, ReportTable>(buildReports(set).flatMap((r) => r.tables.map((t) => [t.id, t] as const)));
  const get = (id: string): PrintTable | null => {
    const t = tables.get(id);
    return t ? { ...t, amounts: AMOUNT_TABLES.has(id) || id.startsWith("comparison-bridge-") } : null;
  };
  const only = (...ts: (PrintTable | null)[]) => ts.filter((t): t is PrintTable => t !== null);
  const months = periodLabels("month", set.inputs.fiscalStart);
  const years = periodLabels("year", set.inputs.fiscalStart);

  const annual = (id: string) => {
    const t = get(id)!;
    const ms = t.columns.indexOf(months[0]);
    // Line, then the five years: the account id and the months are left to the monthly sections.
    return { ...t, note: undefined, columns: [t.columns[0], ...t.columns.slice(ms + 60)], rows: t.rows.map((r) => [r[0], ...r.slice(ms + 60)]) };
  };

  const sections: PrintSection[] = [
    {
      id: "summary",
      title: "Executive summary",
      tables: only(get("summary-about"), get("summary-headlines"), get("summary-annual"), get("summary-notes")),
    },
    {
      id: "statements",
      title: "Financial statements, annual",
      intro: "USD thousands. Costs and cash outflows are negative. Balance sheet figures are at the end of each year.",
      tables: [annual("statement-pl"), annual("statement-bs"), annual("statement-cf")],
    },
    { id: "funding", title: "Funding", tables: only(get("funding-measures"), get("funding-events"), get("funding-sensitivities")) },
    {
      id: "comparison",
      title: "Scenario comparison",
      tables: only(get("comparison-scenarios"), get("comparison-reference"), ...[...tables.keys()].filter((k) => k.startsWith("comparison-bridge-")).map(get)),
    },
    { id: "assumptions", title: "Assumptions", intro: "Every assumption with its value. The full input snapshot is in the workbook and the CSV exports.", tables: only(get("assumptions-register"), get("assumptions-scenarios")) },
    { id: "checks", title: "Checks and approval status", tables: only(get("checks-reconciliation"), get("checks-warnings"), get("approval-status"), get("approval-requirements")) },
  ];

  for (const [id, title] of [
    ["statement-pl", "Income statement by month"],
    ["statement-bs", "Balance sheet by month"],
    ["statement-cf", "Cash flow by month"],
  ] as const) {
    sections.push({ id: `monthly-${id}`, title, monthly: true, tables: byYear(get(id)!, months, years, "statement") });
  }
  sections.push({ id: "monthly-funding", title: "Cash by month", monthly: true, tables: byYear(get("funding-monthly")!, months, years, "point") });
  return sections;
}

/**
 * One table per year: the label column, that year's 12 months and the year.
 * "statement" takes the year from the table's own annual column (the
 * result's annual figure); "point" takes the year's last month.
 */
export function byYear(t: PrintTable, months: string[], years: string[], rule: "statement" | "point"): PrintTable[] {
  const ms = t.columns.indexOf(months[0]);
  return years.map((label, y) => ({
    ...t,
    id: `${t.id}-y${y + 1}`,
    title: `${t.title}, ${label}`,
    note: undefined,
    columns: [t.columns[0], ...months.slice(y * 12, y * 12 + 12), label],
    rows: t.rows.map((r): Cell[] => {
      const m = r.slice(ms + y * 12, ms + y * 12 + 12);
      return [r[0], ...m, rule === "statement" ? r[ms + 60 + y] : m[11]];
    }),
  }));
}
