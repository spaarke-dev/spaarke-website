import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { currentEngineVersion, parseAssumptionSet } from "@/lib/scenario/assumption-sets";
import { syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import {
  applyModelWorkbook,
  buildModelWorkbook,
  caseInputs,
  headlineImpact,
  modelChanges,
  nextSetVersion,
  readModelWorkbook,
  WorkbookError,
  type V5Set,
} from "./model-workbook";

// A synthetic set: invented figures, never the approved assumptions (contract C4).
const { firmSizes, ...numbers } = syntheticV5Mix;
const RAW = {
  engine: "investor-v5",
  engineVersion: currentEngineVersion("investor-v5"),
  version: "2026-01-01",
  modelVersion: "05.08",
  status: "reconciled",
  approvedAt: "2026-01-01",
  defaultPreset: "plan",
  presets: [
    { id: "plan", label: "Plan Case", inputs: {}, investors: true },
    { id: "downside", label: "Downside Case", inputs: { seedAmount: 7000, transformationMonths: numbers.transformationMonths }, investors: true },
    { id: "upside", label: "Upside Case", inputs: { seedAmount: 12000 }, investors: true },
    { id: "neutral", label: "Neutral", inputs: { priceAdjustment: 0 }, investors: false },
  ],
  firmSizes,
  inputs: numbers,
};

const source = async () => (await parseAssumptionSet(structuredClone(RAW), "investor-v5")) as V5Set;
const META = { campaignName: "Test program", versionLine: "Engine test", asOf: "2026-01-02T00:00:00.000Z" };

async function edit(buf: Buffer, sheet: string, key: string, header: string, value: unknown): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.getWorksheet(sheet)!;
  let col = 0;
  ws.getRow(5).eachCell((c, n) => {
    if (c.value === header) col = n;
  });
  assert.ok(col, `column ${header}`);
  for (let r = 6; r <= ws.rowCount; r++) {
    if (ws.getRow(r).getCell(1).value === key) {
      ws.getRow(r).getCell(col).value = value as ExcelJS.CellValue;
      return Buffer.from(await wb.xlsx.writeBuffer());
    }
  }
  throw new Error(`no row ${key}`);
}

test("an untouched workbook reads back to the same set: no changes", async () => {
  const set = await source();
  const buf = await buildModelWorkbook(set, META);
  const values = await readModelWorkbook(buf);
  assert.equal(values.sourceVersion, "2026-01-01");
  const next = (await parseAssumptionSet(applyModelWorkbook(set, values, { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
  assert.deepEqual(modelChanges(set, next), []);
  for (const c of ["plan", "downside", "upside"] as const) assert.deepEqual(caseInputs(next, c), caseInputs(set, c));
  assert.deepEqual(next.presets?.find((p) => p.id === "neutral"), set.presets?.find((p) => p.id === "neutral"));
});

test("the workbook has the editable sheets and a results sheet per data table", async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buildModelWorkbook(await source(), META)) as unknown as ArrayBuffer);
  const names = wb.worksheets.map((w) => w.name);
  assert.deepEqual(names.slice(0, 3), ["Readme", "Assumptions", "Firm sizes"]);
  assert.ok(names.filter((n) => n.startsWith("Results")).length > 5);
  const head = wb.getWorksheet("Assumptions")!.getRow(5).values as unknown[];
  assert.ok(head.includes("Plan Case (base)") && head.includes("Downside Case") && head.includes("Upside Case"));
});

test("a Plan edit changes the base; cases that do not pin it follow, one that pins it keeps its value", async () => {
  const set = await source();
  let buf = await buildModelWorkbook(set, META);
  buf = await edit(buf, "Assumptions", "seedAmount", "Plan Case (base)", 9500);
  buf = await edit(buf, "Assumptions", "costOther", "Plan Case (base)", 300);
  const next = (await parseAssumptionSet(applyModelWorkbook(set, await readModelWorkbook(buf), { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
  assert.equal(next.inputs.seedAmount, 9500);
  assert.equal(next.presets?.find((p) => p.id === "plan")?.inputs && Object.keys(next.presets.find((p) => p.id === "plan")!.inputs).length, 0);
  assert.equal(caseInputs(next, "downside").seedAmount, 7000); // pinned by the Downside Case
  assert.equal(caseInputs(next, "upside").costOther, 300); // follows the plan
  const changes = modelChanges(set, next);
  assert.deepEqual(
    changes.map((c) => `${c.area}|${c.key}`).sort(),
    ["Downside Case|costOther", "Plan Case (base)|costOther", "Plan Case (base)|seedAmount", "Upside Case|costOther"].sort(),
  );
  const plan = headlineImpact(set, next);
  assert.ok(plan.length > 5);
});

test("a case edit becomes part of that case only, and the new version is approved", async () => {
  const set = await source();
  const buf = await edit(await buildModelWorkbook(set, META), "Assumptions", "priceAdjustment", "Upside Case", 12);
  const raw = applyModelWorkbook(set, await readModelWorkbook(buf), { version: "2026-01-02", approvedAt: "2026-01-02" });
  assert.equal(raw.status, "reconciled");
  assert.equal(raw.approvedAt, "2026-01-02");
  const next = (await parseAssumptionSet(raw, "investor-v5")) as V5Set;
  assert.deepEqual(
    modelChanges(set, next).map((c) => [c.area, c.key, c.to]),
    [["Upside Case", "priceAdjustment", 12]],
  );
});

test("firm size edits patch the size over the base terms", async () => {
  const set = await source();
  const buf = await edit(await buildModelWorkbook(set, META), "Firm sizes", "partners", "Large", 44);
  const next = (await parseAssumptionSet(applyModelWorkbook(set, await readModelWorkbook(buf), { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
  assert.equal((next.firmSizes as InvestorV5Inputs["firmSizes"])?.large?.partners, 44);
  assert.deepEqual(
    modelChanges(set, next).map((c) => `${c.area}|${c.key}`),
    ["Large firms|partners"],
  );
});

test("problems are listed with their cells: text, blank and fractional counts", async () => {
  const set = await source();
  let buf = await buildModelWorkbook(set, META);
  buf = await edit(buf, "Assumptions", "seedAmount", "Plan Case (base)", "lots");
  buf = await edit(buf, "Assumptions", "costOther", "Downside Case", null);
  buf = await edit(buf, "Assumptions", "partners", "Plan Case (base)", 7.5);
  await assert.rejects(readModelWorkbook(buf), (err: unknown) => {
    assert.ok(err instanceof WorkbookError);
    assert.equal(err.problems.length, 3);
    assert.ok(err.problems.some((p) => /is not a number/.test(p)));
    assert.ok(err.problems.some((p) => /is empty/.test(p)));
    assert.ok(err.problems.some((p) => /whole number/.test(p)));
    return true;
  });
  await assert.rejects(readModelWorkbook(Buffer.from("not a workbook")), WorkbookError);
});

test("next version: today, then lettered", () => {
  assert.equal(nextSetVersion("2026-12-16", ["2026-12-15"]), "2026-12-16");
  assert.equal(nextSetVersion("2026-12-16", ["2026-12-16"]), "2026-12-16b");
  assert.equal(nextSetVersion("2026-12-16", ["2026-12-16", "2026-12-16b"]), "2026-12-16c");
});
