/**
 * Workbook (task 057): read the file back and compare every cell with the
 * report tables and the result object; no formulas anywhere; the Readme
 * says it is values only. Synthetic fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { MEASURES, varianceBridge } from "./compare";
import { displayValue } from "./drill";
import { calculatePlan } from "./engine";
import { periodLabels } from "./periods";
import { BRIDGE_MEASURES, composeResultSet } from "./results";
import { planFixture, scenarioFixtures } from "./test-fixture";
import { PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, type AccountId, type PlanRecord } from "./types";
import { buildWorkbook, SHEETS, sheetsFor, withAnnual, workbookSheets } from "./xlsx";
import type { PlanResultSet } from "./results";
import { seedFromV5Set } from "./seed";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { PlanInputsV2 } from "./types";

const record: PlanRecord = {
  planId: "0123456789ab",
  version: 2,
  parentVersion: 1,
  name: "Synthetic plan",
  status: "draft",
  seed: { kind: "reference", id: "synthetic", version: "t" },
  locked: false,
  engineVersion: PLAN_ENGINE_VERSION,
  operatingEngineVersion: PLAN_OPERATING_ENGINE,
  inputHash: "f".repeat(64),
  scenarios: scenarioFixtures,
  createdBy: "tester",
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedBy: "tester",
  updatedAt: "2026-12-10T00:00:00.000Z",
};
const result = calculatePlan(planFixture, undefined, record.inputHash);
const refInputs = structuredClone(planFixture);
refInputs.operating.drivers.launchDelay += 2;
const reference = {
  name: "Synthetic reference",
  version: 1,
  result: calculatePlan(refInputs, undefined, "r"),
  bridges: BRIDGE_MEASURES.map((id) => ({ measure: id, bridge: varianceBridge(refInputs, planFixture, MEASURES.find((m) => m.id === id)!) })),
};
const set = composeResultSet(record, planFixture, null, "e".repeat(64), result, reference, new Date("2026-12-10T00:00:00Z"));
const months = periodLabels("month", null);
const years = periodLabels("year", null);

async function readBack() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buildWorkbook(set)) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  return wb;
}

const valueOf = (v: ExcelJS.CellValue): string | number | null => (v === null || v === undefined ? null : typeof v === "number" || typeof v === "string" ? v : (assert.fail(`unexpected cell value ${JSON.stringify(v)}`) as never));

test("the workbook has every sheet, no formulas, and a Readme that says values only", async () => {
  const wb = await readBack();
  assert.deepEqual(wb.worksheets.map((w) => w.name), sheetsFor(planFixture));
  assert.ok(!sheetsFor(planFixture).includes("CommercialFees") && SHEETS.includes("CommercialFees"), "a legacy plan's workbook has no commercial sheet");
  for (const ws of wb.worksheets) {
    ws.eachRow((row) =>
      row.eachCell((c) => {
        assert.notEqual(c.type, ExcelJS.ValueType.Formula, `${ws.name}!${c.address}`);
        assert.equal(c.formula, undefined, `${ws.name}!${c.address}`);
      }),
    );
  }
  const readme: string[] = [];
  wb.getWorksheet("Readme")!.eachRow((r) => r.eachCell((c) => readme.push(String(c.value))));
  const text = readme.join("\n");
  assert.match(text, /Values only\. This workbook is not an editable model/);
  for (const s of [PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, record.inputHash, "e".repeat(64), "Synthetic reference, version 1", "Calculation definitions"]) assert.ok(text.includes(s), s);
});

test("every table cell on every sheet matches its report table, in place", async () => {
  await matchesTables(set, await readBack());
});

async function matchesTables(set: PlanResultSet, wb: ExcelJS.Workbook) {
  const months = periodLabels("month", set.inputs.fiscalStart);
  const years = periodLabels("year", set.inputs.fiscalStart);
  for (const sheet of workbookSheets(set)) {
    if (sheet.name === "Readme") continue;
    const ws = wb.getWorksheet(sheet.name)!;
    const rows: (string | number | null)[][] = [];
    ws.eachRow({ includeEmpty: true }, (r) => {
      const vals: (string | number | null)[] = [];
      for (let c = 1; c <= r.cellCount; c++) vals.push(valueOf(r.getCell(c).value));
      rows[r.number - 1] = vals;
    });
    let checked = 0;
    for (const b of sheet.blocks) {
      const t = withAnnual(b.table, months, years, b.rule);
      const at = rows.findIndex((r, i) => r?.[0] === t.title && rows[i + 1 + (t.note ? 1 : 0)]?.join("|") === t.columns.join("|"));
      assert.ok(at >= 0, `${sheet.name}: ${t.title}`);
      const first = at + 2 + (t.note ? 1 : 0);
      t.rows.forEach((expected, i) => {
        const got = rows[first + i] ?? [];
        expected.forEach((v, c) => {
          const g = got[c] ?? null;
          if (typeof v === "number") assert.ok(g === v || (v === 0 && g === 0), `${sheet.name} ${t.id} r${i} c${c}: ${g} vs ${v}`);
          else assert.equal(g, v === "" ? null : v, `${sheet.name} ${t.id} r${i} c${c}`);
          checked++;
        });
      });
    }
    assert.ok(sheet.blocks.length === 0 || checked > 0, sheet.name);
  }
}

test("a commercial plan's workbook adds CommercialFees, every cell from the result object", async () => {
  const inputs = seedFromV5Set({ inputs: syntheticV5, presets: [], reference: undefined, defaultPreset: undefined }).inputs as PlanInputsV2;
  const r = calculatePlan(inputs, undefined, record.inputHash);
  const cset = composeResultSet({ ...record, seed: { kind: "assumption-set", program: "inv-1", version: "t", engine: "investor-v5" } as PlanRecord["seed"], scenarios: [] }, inputs, null, "e".repeat(64), r, null, new Date("2026-12-10T00:00:00Z"));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buildWorkbook(cset)) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  assert.deepEqual(wb.worksheets.map((w) => w.name), sheetsFor(inputs));
  for (const n of ["CommercialFees", "Assurance", "Productivity"]) assert.ok(wb.getWorksheet(n), `the ${n} sheet is there`);
  await matchesTables(cset, wb);
  // The tables read the result: earned revenue is the P&L revenue, collected is the cash in, balances are the BS lines.
  const sheet = workbookSheets(cset).find((x) => x.name === "CommercialFees")!;
  const row = (id: string, label: string) => sheet.blocks.find((b) => b.table.id === id)!.table.rows.find((x) => x[0] === label)!.slice(1, 61) as number[];
  const near = (a: number[], b: number[], what: string) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${what} month ${i + 1}`));
  near(row("schedule-commercial-fees", "Earned revenue"), r.operating.map((o) => o.revenue), "earned revenue");
  near(row("schedule-commercial-billing", "Collected"), r.operating.map((o) => o.collected), "collected");
  near(row("schedule-commercial-billing-balances", "Contract assets (earned, not yet billed)"), r.statements.months.map((m) => m.values["bs.contractAssets"]), "contract assets");
  near(row("schedule-commercial-billing-balances", "Contract liabilities (billed in advance)"), r.statements.months.map((m) => m.values["bs.contractLiabilities"]), "contract liabilities");
  // Contract balances reach the BS and CF sheets.
  const labels: string[] = [];
  for (const n of ["BS", "CF"]) wb.getWorksheet(n)!.eachRow((x) => labels.push(String(x.getCell(1).value)));
  assert.ok(labels.filter((l) => /contract (assets|liabilities)/i.test(l)).length >= 4, "contract lines on BS and CF");
});

test("the P&L sheet equals the result object, and annual summaries follow their rule", async () => {
  const wb = await readBack();
  const ws = wb.getWorksheet("P&L")!;
  let found = 0;
  ws.eachRow((r) => {
    const id = r.getCell(2).value as AccountId;
    if (typeof id !== "string" || !id.startsWith("pl.")) return;
    found++;
    for (let m = 0; m < 60; m++) assert.ok(r.getCell(3 + m).value === displayValue(id, result.statements.months[m].values[id]), `${id} M${m + 1}`);
    for (let y = 0; y < 5; y++) assert.ok(r.getCell(63 + y).value === displayValue(id, result.statements.years[y].values[id]), `${id} Y${y + 1}`);
  });
  assert.ok(found > 10);

  // A flow sums its months; a balance takes the year's last month.
  const wf = withAnnual(workbookSheets(set).find((s) => s.name === "Workforce")!.blocks[0].table, months, years, () => "flow");
  const line = result.schedules.workforce!.lines[0].values;
  assert.ok(Math.abs((wf.rows[0][3 + 60] as number) - line.slice(0, 12).reduce((s, v) => s + v, 0)) < 1e-9);
  const fm = withAnnual(workbookSheets(set).find((s) => s.name === "Funding")!.blocks[1].table, months, years, () => "point");
  const closing = fm.rows.find((r) => r[0] === "Closing cash")!;
  assert.equal(closing[1 + 60], result.funding.cashAfterFunding[11]);
  assert.equal(closing[1 + 64], result.funding.cashAfterFunding[59]);
});
