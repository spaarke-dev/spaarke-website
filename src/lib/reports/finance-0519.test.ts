/**
 * Engine 05.19 in the report library: finance.five-year-summary and
 * finance.revenue-to-cash version 2, the finance data tables, and the model
 * workbook without the 05.19 rows. Synthetic fixtures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { V5_0519_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { currentEngineVersion, parseAssumptionSet } from "@/lib/scenario/assumption-sets";
import { exhibitById } from "./registry";
import { dataTableById } from "./data-tables";
import { applyModelWorkbook, buildModelWorkbook, modelChanges, readModelWorkbook, type V5Set } from "./model-workbook";

const ENTERED: Partial<InvestorV5Inputs> = { capex1: 400, capex2: 400, depreciationLife: 4, taxRate: 21, payablesDays: 30, badDebtRate: 1.5 };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = (id: string, metric: string, r: any) => exhibitById(id)!.metrics.find((m: { metricId: string }) => m.metricId === metric)!.read(r);

test("finance exhibits version 2 are the latest and read the 05.19 outputs by metric id", () => {
  const five = exhibitById("finance.five-year-summary")!;
  const cash = exhibitById("finance.revenue-to-cash")!;
  assert.equal(five.version, 2);
  assert.equal(cash.version, 2);
  const r = calculate({ ...syntheticV5, ...ENTERED });
  const y5 = r.network.annual[4];
  const expected: Record<string, number | null> = {
    ebitda5: y5.ebitda,
    depreciation5: y5.depreciation,
    ebit5: y5.ebit,
    tax5: y5.tax,
    netIncome5: y5.netIncome,
    capex5: y5.capex,
    fcf5: y5.freeCashFlow,
    fcfMargin5: y5.fcfMargin,
    ruleOf40Ebitda5: y5.ruleOf40,
    ruleOf40Fcf5: y5.ruleOf40Fcf,
  };
  for (const [id, v] of Object.entries(expected)) assert.equal(read("finance.five-year-summary", id, r), v, id);
  for (const [id, v] of Object.entries({ badDebt5: y5.badDebt, payables5: y5.payables, operatingCashFlow5: y5.operatingCashFlow, freeCashFlow5: y5.freeCashFlow }))
    assert.equal(read("finance.revenue-to-cash", id, r), v, id);
  assert.match(five.conclusion(r), /net income/);
  assert.match(cash.conclusion(r), /bad debt/);
  for (const e of [five, cash]) for (const row of e.table.rows(r)) assert.equal(row.cells.length, 5, row.label);
});

test("at the defaults the new rows and metrics read Not modeled, never zero, and version 2 starts with version 1's figures", () => {
  const r = calculate(syntheticV5);
  for (const id of ["depreciation5", "tax5", "capex5"]) assert.equal(read("finance.five-year-summary", id, r), null, id);
  for (const id of ["badDebt5", "payables5"]) assert.equal(read("finance.revenue-to-cash", id, r), null, id);
  const five = exhibitById("finance.five-year-summary")!;
  const v1 = exhibitById("finance.five-year-summary", 1)!;
  assert.equal(five.conclusion(r), v1.conclusion(r));
  assert.deepEqual(five.metrics.slice(0, 4).map((m) => m.read(r)), v1.metrics.map((m) => m.read(r)));
  for (const label of ["Capital expenditure", "Income tax", "Depreciation", "Payables at year end", "Bad debt"]) {
    const row = five.table.rows(r).find((x) => x.label === label)!;
    assert.deepEqual(row.cells, Array(5).fill("Not modeled"), label);
  }
  const cash = exhibitById("finance.revenue-to-cash")!;
  const c1 = exhibitById("finance.revenue-to-cash", 1)!;
  assert.deepEqual(cash.table.rows(r).slice(0, c1.table.rows(r).length), c1.table.rows(r));
});

test("finance data tables: figures when entered, Not modeled otherwise", () => {
  const base = calculate(syntheticV5);
  const r = calculate({ ...syntheticV5, ...ENTERED });
  const pl = dataTableById("finance.annual-pl")!;
  const row = (res: typeof r, label: string) => pl.rows(res).find((x) => x.label === label)!;
  assert.deepEqual(row(base, "Capital expenditure").cells, Array(5).fill("Not modeled"));
  assert.deepEqual(row(r, "Capital expenditure").cells, r.network.annual.map((y) => y.capex));
  assert.deepEqual(row(r, "Income tax").cells, r.network.annual.map((y) => y.tax));
  assert.deepEqual(row(r, "Net income").cells, r.network.annual.map((y) => y.netIncome));
  assert.deepEqual(row(base, "Net income").cells, base.network.annual.map((y) => y.ebitda));
  const monthly = dataTableById("finance.monthly")!.rows(r);
  for (const x of monthly) assert.equal(x.cells.length, 60, x.label);
  assert.deepEqual(monthly.find((x) => x.label === "Free cash flow, after capex and tax")!.cells, r.network.rows.map((m) => m.freeCashFlow));
  const conv = dataTableById("finance.cash-conversion")!.rows(r);
  assert.deepEqual(conv.find((x) => x.label === "Payables")!.cells, r.network.annual.map((y) => y.payables));
});

test("a workbook without the 05.19 rows still uploads: the new inputs keep their values", async () => {
  const { firmSizes, ...numbers } = syntheticV5Mix;
  const raw = {
    engine: "investor-v5",
    engineVersion: currentEngineVersion("investor-v5"),
    version: "2026-01-01",
    modelVersion: "05.08",
    status: "reconciled",
    approvedAt: "2026-01-01",
    defaultPreset: "plan",
    presets: [{ id: "plan", label: "Plan Case", inputs: {}, investors: true }],
    firmSizes,
    inputs: { ...numbers, taxRate: 20 },
  };
  const set = (await parseAssumptionSet(structuredClone(raw), "investor-v5")) as V5Set;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buildModelWorkbook(set, { campaignName: "Test program", versionLine: "Engine test", asOf: "2026-01-02T00:00:00.000Z" })) as unknown as ArrayBuffer);
  const ws = wb.getWorksheet("Assumptions")!;
  let found = 0;
  for (let i = 6; i <= ws.rowCount; i++)
    if ((V5_0519_KEYS as readonly string[]).includes(String(ws.getRow(i).getCell(1).value))) {
      ws.getRow(i).getCell(1).value = null;
      found += 1;
    }
  assert.equal(found, V5_0519_KEYS.length, "the workbook lists every 05.19 input");
  const values = await readModelWorkbook(Buffer.from(await wb.xlsx.writeBuffer()));
  const next = (await parseAssumptionSet(applyModelWorkbook(set, values, { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
  assert.deepEqual(modelChanges(set, next), []);
  assert.equal(next.inputs.taxRate, 20);
});
