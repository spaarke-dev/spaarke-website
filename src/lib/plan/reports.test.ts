/**
 * Reports and CSV (task 056): every table comes from the one result set,
 * CSV totals equal the result object, and cells are safe to open in a
 * spreadsheet. Synthetic fixture only; no storage.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, exportFilename, toCsv } from "./csv";
import { displayValue } from "./drill";
import { calculatePlan } from "./engine";
import { buildReports, findTable, REPORT_CATALOGUE, type Cell } from "./reports";
import { BRIDGE_MEASURES, composeResultSet } from "./results";
import { MEASURES, varianceBridge } from "./compare";
import { planFixture, scenarioFixtures } from "./test-fixture";
import { accountsFor, PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, type AccountId, type PlanRecord } from "./types";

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
// A synthetic "reference": the fixture with a later launch, so the bridge has something to explain.
const refInputs = structuredClone(planFixture);
refInputs.operating.drivers.launchDelay += 2;
const reference = {
  name: "Synthetic reference",
  version: 1,
  result: calculatePlan(refInputs, undefined, "r"),
  bridges: BRIDGE_MEASURES.map((id) => ({ measure: id, bridge: varianceBridge(refInputs, planFixture, MEASURES.find((m) => m.id === id)!) })),
};
const set = composeResultSet(record, planFixture, null, "e".repeat(64), result, reference, new Date("2026-12-10T00:00:00Z"));

/** A small RFC 4180 reader, enough for these files. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" && s[i + 1] === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else cell += ch;
  }
  return rows;
}

test("the catalogue has every report, and every table is rectangular with a unique id", () => {
  const reports = buildReports(set);
  assert.deepEqual(reports.map((r) => r.id), REPORT_CATALOGUE.map((r) => r.id));
  const ids = new Set<string>();
  for (const r of reports) {
    assert.ok(r.tables.length > 0, r.id);
    for (const t of r.tables) {
      assert.ok(!ids.has(t.id), `duplicate ${t.id}`);
      assert.match(t.id, /^[a-z][a-z0-9-]{0,60}$/, "the export route accepts every table id");
      ids.add(t.id);
      for (const row of t.rows) assert.equal(row.length, t.columns.length, `${t.id}: ${row[0]}`);
      assert.deepEqual(findTable(set, t.id), t);
    }
  }
  assert.equal(findTable(set, "statement-xx"), null);
  for (const id of ["statement-pl", "statement-bs", "statement-cf", "funding-measures", "summary-headlines", "assumptions-snapshot", "checks-reconciliation", "approval-status", "comparison-scenarios", "comparison-reference", "comparison-bridge-ebitda-total", "schedule-workforce", "schedule-working-capital"]) assert.ok(ids.has(id), id);
});

test("statement CSVs equal the result object, month by month and year by year", () => {
  for (const st of ["pl", "bs", "cf"]) {
    const rows = parseCsv(toCsv(findTable(set, `statement-${st}`)!));
    const [head, ...body] = rows;
    assert.equal(head.length, 2 + 60 + 5);
    const accounts = accountsFor(planFixture).filter((a) => a.statement === st);
    assert.equal(body.length, accounts.length);
    for (const row of body) {
      const id = row[1] as AccountId;
      const months = row.slice(2, 62).map(Number);
      const years = row.slice(62).map(Number);
      months.forEach((v, i) => assert.ok(v === displayValue(id, result.statements.months[i].values[id]), `${id} M${i + 1}`));
      years.forEach((v, y) => assert.ok(v === displayValue(id, result.statements.years[y].values[id]), `${id} Y${y + 1}`));
      if (st !== "bs") years.forEach((v, y) => assert.ok(Math.abs(months.slice(y * 12, y * 12 + 12).reduce((s, x) => s + x, 0) - v) < 1e-6, `${id} Y${y + 1} sums its months`));
    }
  }
});

test("schedule totals and funding measures equal the result object", () => {
  const wf = parseCsv(toCsv(findTable(set, "schedule-workforce")!)).slice(1);
  const lines = result.schedules.workforce!.lines;
  assert.equal(wf.length, lines.length);
  wf.forEach((row, i) => assert.ok(Math.abs(Number(row[row.length - 1]) - lines[i].values.reduce((s, v) => s + v, 0)) < 1e-9));
  const fm = Object.fromEntries(parseCsv(toCsv(findTable(set, "funding-measures")!)).slice(1).map(([k, v]) => [k, v]));
  assert.equal(Number(fm["24-month requirement, with reserve"]), result.funding.requirement24);
  assert.equal(Number(fm["Lowest cash"]), result.funding.troughCash);
  const monthly = parseCsv(toCsv(findTable(set, "funding-monthly")!));
  assert.deepEqual(monthly[2].slice(1).map(Number), result.funding.cashAfterFunding);
});

test("each scenario in the comparison is its own recalculation", () => {
  const t = findTable(set, "comparison-scenarios")!;
  assert.equal(t.columns.length, 1 + scenarioFixtures.length);
  const down = scenarioFixtures.find((s) => s.kind !== "base")!;
  const col = t.columns.indexOf(down.label);
  const expected = calculatePlan(planFixture, down, record.inputHash).funding.requirement24;
  assert.equal(t.rows.find((r) => r[0] === "24-month requirement, with reserve")![col], expected);
});

test("cells are quoted and formula-safe, and filenames carry plan, version and hash", () => {
  const cells: [Cell, string][] = [
    [12.5, "12.5"],
    [-3, "-3"],
    [null, ""],
    ["plain", "plain"],
    ['a "b", c', '"a ""b"", c"'],
    ["=HYPERLINK(1)", "'=HYPERLINK(1)"],
    ["@x", "'@x"],
    ["line\nbreak", '"line\nbreak"'],
  ];
  for (const [c, out] of cells) assert.equal(csvCell(c), out);
  assert.equal(exportFilename({ name: "Base plan, 2027!", version: 3, inputHash: "abcdef0123456789" }, "statement-pl", null), "base-plan-2027_v3_abcdef01_statement-pl.csv");
  assert.equal(exportFilename({ name: "X", version: 1, inputHash: "abcdef0123456789" }, "funding-measures", "downside"), "x_v1_abcdef01_funding-measures_downside.csv");
});

test("the result set is frozen", () => {
  assert.ok(Object.isFrozen(set));
  assert.ok(Object.isFrozen(set.result.funding.cashAfterFunding));
});

test("the reference bridge's CSV adds up from the reference to this plan", () => {
  const rows = parseCsv(toCsv(findTable(set, "comparison-bridge-req24")!)).slice(1);
  const start = Number(rows[0][1]);
  const end = Number(rows[rows.length - 1][1]);
  const steps = rows.slice(1, -1).reduce((s, r) => s + Number(r[1]), 0);
  assert.ok(Math.abs(start + steps - end) < 1e-6);
  assert.equal(end, result.funding.requirement24);
});
