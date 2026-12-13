/**
 * Data table export (BP-03 task 104): CSV structure and quoting, the
 * workbook's sheets, number formats and metadata, and determinism.
 * Synthetic tables and figures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import type { DataTableDef } from "./types";
import { cleanLabel, exportFileName, sheetNames, tablesToCsv, tablesToWorkbook, UNIT_FORMATS, type TableExportMeta } from "./table-export";

type R = { revenue: number[]; margin: number[] };
const result: R = { revenue: [100, 250.5, -40], margin: [12.5, -3, 0] };

const table = (id: string, title: string, over: Partial<DataTableDef<R>> = {}): DataTableDef<R> => ({
  tableId: id,
  version: 1,
  reportId: "synthetic",
  title,
  period: "year",
  columns: () => ["Year 1", "Year 2", "Year 3"],
  rows: (r) => [
    { label: "Revenue, gross", cells: r.revenue, unit: "usd-k" },
    { label: 'Margin "core"', cells: r.margin, unit: "percent", note: "Before tax, illustrative" },
    { label: "Assurance", cells: ["Not modeled", null, 5], unit: "usd" },
    { label: "=SUM(A1)", cells: [1, 2, 3], unit: "count" },
    { label: "Total", cells: [r.revenue[0] + 1, null, 3], unit: "usd-k", emphasis: "total" },
  ],
  dependsOn: { outputs: [], parameters: [] },
  notes: ["Medium terms only"],
  audiences: ["investor", "staff"],
  engine: "synthetic",
  ...over,
});

const meta: TableExportMeta = {
  scenarioLabel: "Synthetic, base case",
  versionLine: "Engine v00.00 | Model v00.00",
  engineVersion: "synthetic-v0",
  asOf: "2026-12-13T10:00:00.000Z",
  reportTitle: "Synthetic Report",
  inputHash: "a".repeat(64),
};

const tables = [table("syn.one", "Revenue schedule"), table("syn.two", "Second table")];

test("CSV: metadata block, blank-line-separated tables with title and header rows, CRLF and BOM", () => {
  const csv = tablesToCsv(tables, result, meta);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.endsWith("\r\n"));
  assert.ok(!/[^\r]\n/.test(csv), "every line ends CRLF");
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines[0], 'Scenario,"Synthetic, base case"');
  assert.ok(lines.includes("Report,Synthetic Report"));
  assert.ok(lines.includes(`Input hash,${"a".repeat(64)}`));
  assert.ok(lines.includes("As of,2026-12-13T10:00:00.000Z"));
  const blanks = lines.map((l, i) => (l === "" ? i : -1)).filter((i) => i >= 0);
  assert.equal(blanks.length, 3, "two separators plus the trailing newline");
  const first = lines[blanks[0] + 1];
  assert.equal(first, "Revenue schedule");
  assert.equal(lines[blanks[0] + 2], "Label,Unit,Year 1,Year 2,Year 3,Note");
  assert.equal(lines[blanks[1] + 1], "Second table");
});

test("CSV: commas, quotes, negatives, nulls, text cells, formula text and totals", () => {
  const lines = tablesToCsv([tables[0]], result, meta).slice(1).split("\r\n");
  assert.ok(lines.includes('"Revenue, gross",USD thousands,100,250.5,-40,'));
  assert.ok(lines.includes('"Margin ""core""",Percent,12.5,-3,0,"Before tax, illustrative"'));
  assert.ok(lines.includes("Assurance,USD thousands,Not modeled,,5,"), "null is empty, text is kept");
  assert.ok(lines.includes("'=SUM(A1),Count,1,2,3,"), "formula-like text is neutralized");
  assert.ok(lines.includes("Total,USD thousands,101,,3,"));
  assert.ok(lines.includes("Note: Medium terms only"));
});

async function readBack(buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb;
}

function findRow(ws: ExcelJS.Worksheet, label: string): ExcelJS.Row {
  let hit: ExcelJS.Row | undefined;
  ws.eachRow((row) => {
    if (row.getCell(1).value === label) hit = row;
  });
  assert.ok(hit, `row ${label}`);
  return hit!;
}

test("workbook: one sheet per table, metadata rows, numeric cells with unit formats, empty nulls, bold totals", async () => {
  const wb = await readBack(await tablesToWorkbook(tables, result, meta));
  assert.deepEqual(
    wb.worksheets.map((w) => w.name),
    ["Revenue schedule", "Second table"],
  );
  const ws = wb.worksheets[0];
  assert.equal(ws.getCell("A1").value, "Revenue schedule");
  assert.equal(findRow(ws, "Scenario").getCell(2).value, "Synthetic, base case");
  assert.equal(findRow(ws, "Version").getCell(2).value, meta.versionLine);
  assert.equal(findRow(ws, "Engine").getCell(2).value, "synthetic-v0");
  assert.equal(findRow(ws, "Input hash").getCell(2).value, meta.inputHash);
  assert.ok(String(findRow(ws, "Units").getCell(2).value).includes("$K"));

  const head = findRow(ws, "Label");
  assert.deepEqual((head.values as unknown[]).slice(1), ["Label", "Unit", "Year 1", "Year 2", "Year 3", "Note"]);

  const rev = findRow(ws, "Revenue, gross");
  assert.equal(rev.getCell(3).value, 100);
  assert.equal(rev.getCell(5).value, -40);
  assert.equal(rev.getCell(3).numFmt, UNIT_FORMATS["usd-k"]);
  const margin = findRow(ws, 'Margin "core"');
  assert.equal(margin.getCell(3).numFmt, UNIT_FORMATS.percent);
  assert.equal(margin.getCell(6).value, "Before tax, illustrative");
  const assurance = findRow(ws, "Assurance");
  assert.equal(assurance.getCell(3).value, "Not modeled");
  assert.equal(assurance.getCell(4).value, null);
  assert.equal(assurance.getCell(5).numFmt, UNIT_FORMATS.usd);
  const total = findRow(ws, "Total");
  assert.equal(total.getCell(1).font?.bold, true);
  assert.equal(rev.getCell(1).font?.bold, undefined);
  ws.eachRow((row) => row.eachCell((c) => assert.ok(c.type !== ExcelJS.ValueType.Formula, "no formulas")));
});

test("sheet names: Excel-safe, at most 31 characters, unique regardless of case", () => {
  const long = "A very long table title that runs well past the limit";
  const names = sheetNames([long, long, "Cash: by month [K]", "cash  by month  K ", "'quoted'", "", long.toUpperCase()]);
  for (const n of names) {
    assert.ok(n.length <= 31, n);
    assert.doesNotMatch(n, /[[\]:*?/\\]|^'|'$/);
  }
  assert.equal(new Set(names.map((n) => n.toLowerCase())).size, names.length);
  assert.equal(names[0], long.slice(0, 31).trim());
  assert.ok(names[1].endsWith(" (2)"));
  assert.equal(names[5], "Table");
});

test("workbook with duplicate titles gets unique sheets", async () => {
  const wb = await readBack(await tablesToWorkbook([table("a", "Same"), table("b", "same")], result, meta));
  assert.deepEqual(
    wb.worksheets.map((w) => w.name),
    ["Same", "same (2)"],
  );
});

test("deterministic: identical inputs give identical files", async () => {
  assert.equal(tablesToCsv(tables, result, meta), tablesToCsv(tables, result, meta));
  const dump = async () => {
    const wb = await readBack(await tablesToWorkbook(tables, result, meta));
    return JSON.stringify(wb.worksheets.map((w) => ({ name: w.name, rows: w.getSheetValues(), created: wb.created?.toISOString() })));
  };
  assert.equal(await dump(), await dump());
});

test("file names and labels", () => {
  assert.equal(exportFileName("member-value", "2026-12-13T10:00:00.000Z", "csv"), "spaarke-scenario-member-value-2026-12-13.csv");
  assert.equal(exportFileName("R0 Summary!", "2026-12-13", "xlsx"), "spaarke-scenario-r0-summary-2026-12-13.xlsx");
  assert.equal(cleanLabel("  My\nscenario\t1 "), "My scenario 1");
  assert.equal(cleanLabel(undefined), "Scenario");
  assert.equal(cleanLabel("x".repeat(500)).length, 120);
});
