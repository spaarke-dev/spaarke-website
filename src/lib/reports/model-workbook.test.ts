import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { currentEngineVersion, parseAssumptionSet } from "@/lib/scenario/assumption-sets";
import { syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { V5_0509_KEYS, V5_0510_KEYS, V5_0511_KEYS, V5_0512_KEYS, V5_0513_KEYS, V5_0514_KEYS, V5_0515_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { AxisSet } from "@/lib/scenario/axis-options";
import { resolveInputs, stateFromInputs } from "@/lib/scenario/state";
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

const publish = async (set: V5Set, buf: Buffer) =>
  (await parseAssumptionSet(applyModelWorkbook(set, await readModelWorkbook(buf), { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
// As the lab opens a case: the set's inputs, then the preset's.
const opened = (set: V5Set, id: string) => ({ ...set.inputs, ...set.presets!.find((p) => p.id === id)!.inputs }) as InvestorV5Inputs;

test("Plan firm size edits patch the size over the base terms, and the cases follow", async () => {
  const set = await source();
  const next = await publish(set, await edit(await buildModelWorkbook(set, META), "Firm sizes", "partners", "Plan Large", 44));
  assert.equal((next.firmSizes as InvestorV5Inputs["firmSizes"])?.large?.partners, 44);
  assert.equal(opened(next, "downside").firmSizes?.large?.partners, 44);
  assert.deepEqual(
    modelChanges(set, next).map((c) => `${c.area}|${c.key}`),
    ["Large firms|partners", "Large firms, Downside Case|partners", "Large firms, Upside Case|partners"],
  );
});

test("a case's own firm terms apply to that case only and survive a later Plan edit", async () => {
  const set = await source();
  const planSmall = set.firmSizes!.small!.firmRevenue!;
  const next = await publish(set, await edit(await buildModelWorkbook(set, META), "Firm sizes", "firmRevenue", "Downside Small", planSmall - 1000));
  assert.equal(opened(next, "downside").firmSizes?.small?.firmRevenue, planSmall - 1000);
  assert.equal(opened(next, "upside").firmSizes?.small?.firmRevenue, planSmall);
  assert.equal(next.firmSizes?.small?.firmRevenue, planSmall);
  assert.equal(caseInputs(next, "downside").firmSizes?.large?.partners, next.firmSizes?.large?.partners);
  assert.deepEqual(
    modelChanges(set, next).map((c) => `${c.area}|${c.key}`),
    ["Small firms, Downside Case|firmRevenue"],
  );
  // Read back untouched: no changes, and the Downside cell is its own value again.
  const again = await publish(next, await buildModelWorkbook(next, META));
  assert.deepEqual(modelChanges(next, again), []);
  // A Plan Small edit moves Upside, not the Downside term it pins.
  const later = await publish(next, await edit(await buildModelWorkbook(next, META), "Firm sizes", "firmRevenue", "Plan Small", planSmall + 500));
  assert.equal(opened(later, "upside").firmSizes?.small?.firmRevenue, planSmall + 500);
  assert.equal(opened(later, "downside").firmSizes?.small?.firmRevenue, planSmall - 1000);
});

test("a workbook without per-case firm columns keeps each case's firm terms", async () => {
  const set = await source();
  const withTerms = await publish(set, await edit(await buildModelWorkbook(set, META), "Firm sizes", "firmRevenue", "Upside Large", 99999));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buildModelWorkbook(withTerms, META)) as unknown as ArrayBuffer);
  const head = wb.getWorksheet("Firm sizes")!.getRow(5);
  // The old headings: "Small", "Medium (base)", "Large", and no case columns.
  head.eachCell((c) => {
    const v = String(c.value);
    c.value = v === "Plan Small" ? "Small" : v === "Plan Medium" ? "Medium (base)" : v === "Plan Large" ? "Large" : /^(Downside|Upside) /.test(v) ? `old ${v}` : v;
  });
  const values = await readModelWorkbook(Buffer.from(await wb.xlsx.writeBuffer()));
  assert.deepEqual(values.caseSizes, {});
  const next = (await parseAssumptionSet(applyModelWorkbook(withTerms, values, { version: "2026-01-03", approvedAt: "2026-01-03" }), "investor-v5")) as V5Set;
  assert.equal(opened(next, "upside").firmSizes?.large?.firmRevenue, 99999);
  assert.deepEqual(modelChanges(withTerms, next), []);
});

test("a preset's firm terms are checked like the set's", async () => {
  const bad = structuredClone(RAW) as typeof RAW & { presets: { inputs: Record<string, unknown> }[] };
  bad.presets[1].inputs.firmSizes = { small: { mixSmall: 10 } };
  await assert.rejects(parseAssumptionSet(bad, "investor-v5"), /not a firm profile input/);
  bad.presets[1].inputs.firmSizes = 5;
  await assert.rejects(parseAssumptionSet(bad, "investor-v5"), /firmSizes must be an object/);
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

test("a case's firm terms ride on its business scenario too, so the scenario bar applies them", async () => {
  const raw = structuredClone(RAW) as typeof RAW & { scenarios?: unknown };
  raw.scenarios = [
    { id: "plan", label: "Plan Case", inputs: {}, investors: true },
    { id: "downside", label: "Downside Case", inputs: {}, investors: true },
    { id: "upside", label: "Upside Case", inputs: {}, investors: true },
  ];
  const set = (await parseAssumptionSet(raw, "investor-v5")) as V5Set;
  const planSmall = set.firmSizes!.small!.firmRevenue!;
  const next = await publish(set, await edit(await buildModelWorkbook(set, META), "Firm sizes", "firmRevenue", "Downside Small", planSmall - 1000));
  const scenario = (id: string) => next.scenarios!.find((o) => o.id === id)!;
  assert.deepEqual(scenario("downside").inputs.firmSizes, next.presets!.find((p) => p.id === "downside")!.inputs.firmSizes);
  assert.equal(scenario("upside").inputs.firmSizes, undefined);
  const axes = next as unknown as AxisSet;
  const pick = (id: string) => ({ profile: null, scenario: id, investment: null });
  const down = resolveInputs(axes, { ...pick("downside"), overrides: {} });
  assert.equal(down.firmSizes?.small?.firmRevenue, planSmall - 1000);
  const plan = resolveInputs(axes, { ...pick("plan"), overrides: {} });
  assert.equal(plan.firmSizes?.small?.firmRevenue, planSmall);
  // Back on Plan with the Plan terms: no override left behind.
  assert.deepEqual(stateFromInputs(axes, plan, pick("plan")).overrides, {});
  // Only a business scenario may carry firm terms.
  const bad = structuredClone(raw) as typeof raw & { profiles?: unknown };
  bad.profiles = [{ id: "p", label: "P", inputs: { firmSizes: {} } }];
  await assert.rejects(parseAssumptionSet(bad, "investor-v5"), /not the profile axis/);
});

test("model review F7: inputs a case does not use are grey with a reason, and a change to one is flagged", async () => {
  const set = await source();
  let buf = await buildModelWorkbook(set, META);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.getWorksheet("Assumptions")!;
  const rowOf = (key: string) => { for (let r = 6; r <= ws.rowCount; r++) if (ws.getRow(r).getCell(1).value === key) return ws.getRow(r); throw new Error(key); };
  // The fixture runs without the levers, so the lever inputs are unused and the planned cost lines are read.
  const lever = rowOf("operatingSavings").getCell(4);
  assert.match(String(lever.note), /three levers/);
  assert.equal((lever.fill as ExcelJS.FillPattern).fgColor?.argb, "FFEDEDED");
  assert.equal(rowOf("costPersonnel").getCell(4).note, undefined);
  assert.match(String(rowOf("smallFee").getCell(4).note), /firm sizes/);

  buf = await edit(buf, "Assumptions", "operatingSavings", "Plan Case (base)", 12);
  buf = await edit(buf, "Assumptions", "costOther", "Plan Case (base)", 300);
  const next = (await parseAssumptionSet(applyModelWorkbook(set, await readModelWorkbook(buf), { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
  const plan = modelChanges(set, next).filter((c) => c.area === "Plan Case (base)");
  assert.match(plan.find((c) => c.key === "operatingSavings")?.unused ?? "", /three levers/);
  assert.equal(plan.find((c) => c.key === "costOther")?.unused, undefined);
});

test("a workbook from before engine 05.09 to 05.15 still uploads: the newer inputs keep the live values", async () => {
  const set = await source();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buildModelWorkbook(set, META)) as unknown as ArrayBuffer);
  const ws = wb.getWorksheet("Assumptions")!;
  // Take out the 05.09 to 05.15 rows, as in a workbook downloaded on 05.08: a row without a key is not read.
  const later: readonly string[] = [...V5_0509_KEYS, ...V5_0510_KEYS, ...V5_0511_KEYS, ...V5_0512_KEYS, ...V5_0513_KEYS, ...V5_0514_KEYS, ...V5_0515_KEYS];
  for (let r = 6; r <= ws.rowCount; r++) if (later.includes(String(ws.getRow(r).getCell(1).value))) ws.getRow(r).getCell(1).value = null;
  const values = await readModelWorkbook(Buffer.from(await wb.xlsx.writeBuffer()));
  for (const k of later) assert.equal(values.base[k as keyof typeof values.base], undefined, k);
  const next = (await parseAssumptionSet(applyModelWorkbook(set, values, { version: "2026-01-02", approvedAt: "2026-01-02" }), "investor-v5")) as V5Set;
  assert.deepEqual(modelChanges(set, next), []);
  // Any other missing row is still a problem.
  ws.getRow(6).getCell(1).value = null;
  await assert.rejects(readModelWorkbook(Buffer.from(await wb.xlsx.writeBuffer())), /missing a row/);
});
