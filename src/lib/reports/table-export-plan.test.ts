/**
 * The export route's decision (BP-03 task 104): who may export which tables.
 * Synthetic tables only; the registry is not read.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AUDIENCES } from "./audience";
import type { Audience, DataTableDef } from "./types";
import { planExport, type ExportCatalog } from "./table-export-plan";

const t = (tableId: string, reportId: string, audiences: Audience[]): DataTableDef<unknown> => ({
  tableId,
  version: 1,
  reportId,
  title: tableId,
  period: "year",
  columns: () => [],
  rows: () => [],
  dependsOn: { outputs: [], parameters: [] },
  notes: [],
  audiences,
  engine: "synthetic",
});

const INV: Audience[] = ["investor", "investor-plan", "staff"];
const catalog: ExportCatalog<unknown> = {
  tables: [t("rev.annual", "revenue", INV), t("rev.monthly", "revenue", INV), t("rev.internal", "revenue", ["staff"]), t("val.matrix", "valuation", ["staff"])],
  reports: [
    { reportId: "revenue", title: "Revenue", audiences: INV },
    { reportId: "valuation", title: "Valuation", audiences: ["staff"] },
  ],
};

const investor = new Set<Audience>(["public", "investor"]);
const staff = new Set<Audience>(AUDIENCES);

test("unauthenticated callers are refused", () => {
  const p = planExport({ held: null, reportId: "revenue" }, catalog);
  assert.deepEqual(p.ok ? null : p.status, 401);
});

test("a report's tables are those the audience may see, in order", () => {
  const p = planExport({ held: investor, reportId: "revenue" }, catalog);
  assert.ok(p.ok);
  assert.deepEqual(
    p.tables.map((x) => x.tableId),
    ["rev.annual", "rev.monthly"],
  );
  assert.equal(p.reportTitle, "Revenue");
  const s = planExport({ held: staff, reportId: "revenue" }, catalog);
  assert.ok(s.ok);
  assert.equal(s.tables.length, 3);
});

test("staff-only tables and reports are refused to investors, never dropped", () => {
  const named = planExport({ held: investor, reportId: "revenue", tableIds: ["rev.annual", "rev.internal"] }, catalog);
  assert.equal(named.ok ? 0 : named.status, 403);
  const r6 = planExport({ held: investor, reportId: "valuation" }, catalog);
  assert.equal(r6.ok ? 0 : r6.status, 403);
  const r6t = planExport({ held: investor, tableIds: ["val.matrix"] }, catalog);
  assert.equal(r6t.ok ? 0 : r6t.status, 403);
  const staffR6 = planExport({ held: staff, tableIds: ["val.matrix"] }, catalog);
  assert.ok(staffR6.ok);
  assert.equal(staffR6.reportId, "valuation");
});

test("unknown tables and reports are refused", () => {
  const p = planExport({ held: investor, tableIds: ["nope"] }, catalog);
  assert.equal(p.ok ? 0 : p.status, 404);
  const r = planExport({ held: investor, reportId: "nope" }, catalog);
  assert.equal(r.ok ? 0 : r.status, 404);
});

test("malformed requests are refused", () => {
  for (const req of [
    {},
    { reportId: 5 },
    { reportId: "Bad Id" },
    { tableIds: [] },
    { tableIds: "rev.annual" },
    { tableIds: [1] },
    { tableIds: Array.from({ length: 41 }, (_, i) => `t${i}`) },
  ]) {
    const p = planExport({ held: investor, ...req }, catalog);
    assert.equal(p.ok ? 0 : p.status, 400, JSON.stringify(req).slice(0, 60));
  }
  const other = planExport({ held: staff, reportId: "revenue", tableIds: ["val.matrix"] }, catalog);
  assert.equal(other.ok ? 0 : other.status, 400);
});

test("named tables keep the request's order, without duplicates", () => {
  const p = planExport({ held: investor, tableIds: ["rev.monthly", "rev.annual", "rev.monthly"] }, catalog);
  assert.ok(p.ok);
  assert.deepEqual(
    p.tables.map((x) => x.tableId),
    ["rev.monthly", "rev.annual"],
  );
  assert.equal(p.reportId, "revenue");
});

test("the default catalog is the registry and the investor reports", () => {
  const p = planExport({ held: investor, reportId: "valuation-does-not-exist" });
  assert.equal(p.ok ? 0 : p.status, 404);
});
