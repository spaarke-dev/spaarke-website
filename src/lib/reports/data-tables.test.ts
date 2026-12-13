/**
 * Supporting data tables (BP-03 task 102). Synthetic fixtures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { DATA_TABLES, dataTableById, dataTablesFor } from "./data-tables";
import { STAFF_DATA_TABLES } from "./data-tables/staff";
import { investmentSource } from "./staff-exhibits";
import { SYNTHETIC_STAFF_INVESTMENT, syntheticDownside } from "./r6/fixture";
import { exhibitById, reportById } from "./registry";
import { INVESTOR_REPORT_ORDER } from "./reports";
import type { DataRow, DataTableDef } from "./types";

const FIXTURES = { syntheticV5, syntheticV5Catalogue, syntheticV5Mix };
const UNITS = ["usd", "usd-k", "percent", "count", "months", "hours", "multiple", "text"];
const close = (a: number, b: number, msg: string) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)), `${msg}: ${a} vs ${b}`);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function checkShape(t: DataTableDef<any>, result: unknown) {
  const columns = t.columns(result);
  assert.ok(columns.length > 0, `${t.tableId} has columns`);
  if (t.period === "month") assert.equal(columns.length, 60, `${t.tableId}: 60 months`);
  const rows = t.rows(result);
  assert.ok(rows.length > 0, `${t.tableId} has rows`);
  for (const r of rows) {
    assert.equal(r.cells.length, columns.length, `${t.tableId} / ${r.label}: cells match columns`);
    assert.ok(UNITS.includes(r.unit), `${t.tableId} / ${r.label}: unit ${r.unit}`);
    for (const c of r.cells) {
      assert.ok(c === null || typeof c === "string" || Number.isFinite(c), `${t.tableId} / ${r.label}: cell ${String(c)}`);
      if (r.unit === "text") assert.ok(typeof c === "string", `${t.tableId} / ${r.label}: text rows hold text`);
    }
    if (r.emphasis) assert.ok(r.emphasis === "total" || r.emphasis === "subtotal");
  }
  return rows;
}

const rowOf = (rows: DataRow[], label: string) => {
  const r = rows.find((x) => x.label === label);
  assert.ok(r, `row ${label}`);
  return r.cells.map((c) => c as number);
};

test("table ids are unique across the investor and staff registries, and every report exists", () => {
  const all = [...DATA_TABLES, ...STAFF_DATA_TABLES];
  assert.equal(new Set(all.map((t) => t.tableId)).size, all.length);
  for (const t of all) {
    assert.ok(reportById(t.reportId), `${t.tableId}: report ${t.reportId}`);
    assert.ok(INVESTOR_REPORT_ORDER.includes(t.reportId), t.reportId);
    assert.match(t.tableId, /^[a-z]+(\.[a-z0-9-]+)+$/);
    assert.equal(t.version, 1);
    assert.ok(t.notes.length > 0 && t.dependsOn.outputs.length > 0 && t.dependsOn.parameters.length > 0, `${t.tableId}: notes and dependencies`);
    assert.equal(dataTableById(t.tableId) ?? STAFF_DATA_TABLES.find((s) => s.tableId === t.tableId), t);
  }
});

test("every report R0 to R5 has tables; R6 tables are staff-only and outside the investor registry", () => {
  for (const id of INVESTOR_REPORT_ORDER.filter((x) => x !== "investment-value")) assert.ok(dataTablesFor(id, "investor").length > 0, id);
  assert.deepEqual(dataTablesFor("investment-value", "investor"), []);
  assert.deepEqual(dataTablesFor("investment-value", "staff"), []);
  for (const t of DATA_TABLES) {
    assert.notEqual(t.reportId, "investment-value", t.tableId);
    assert.ok(t.audiences.includes("investor") && t.audiences.includes("staff"), `${t.tableId} audiences`);
    assert.ok(!t.audiences.includes("public"), `${t.tableId} is not public`);
    assert.equal(t.engine, "investor-v5");
  }
  for (const t of STAFF_DATA_TABLES) {
    assert.deepEqual(t.audiences, ["staff"], t.tableId);
    assert.equal(t.reportId, "investment-value");
    assert.ok(!DATA_TABLES.some((x) => x.tableId === t.tableId), `${t.tableId} stays out of DATA_TABLES`);
  }
});

test("the investor registry never imports the staff module, R6 or the investment module", () => {
  const dir = join(process.cwd(), "src/lib/reports/data-tables");
  const banned = /from "(?:\.\/staff|\.\.\/r6\/[^"]*|\.\.\/staff-exhibits|@\/lib\/scenario\/investment)"/;
  const files = readdirSync(dir).filter((n) => n.endsWith(".ts") && n !== "staff.ts");
  assert.ok(files.includes("index.ts"));
  for (const f of files) assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), banned, `${f} reaches a staff-only module`);
  assert.match('import { x } from "./staff";', banned, "the guard sees an import");
});

test("labels and notes: no em dashes, and members are never partners", () => {
  for (const [name, inputs] of Object.entries(FIXTURES)) {
    const r = calculate(inputs);
    for (const t of DATA_TABLES) {
      const text = [t.title, ...t.notes, ...t.columns(r), ...t.rows(r).map((x) => x.label)].join("\n");
      assert.doesNotMatch(text, /—/, `${name} ${t.tableId}`);
      assert.doesNotMatch(text, /partner/i, `${name} ${t.tableId}`);
    }
  }
});

for (const [name, inputs] of Object.entries(FIXTURES)) {
  const r = calculate(inputs);
  const rows = (id: string) => dataTableById(id)!.rows(r);

  test(`${name}: every table renders rows whose cells match its columns`, () => {
    for (const t of DATA_TABLES) checkShape(t, r);
  });

  test(`${name}: monthly revenue and EBITDA sum to the annual figures`, () => {
    const monthly = rows("finance.monthly");
    const annual = rows("finance.annual-pl");
    for (const [m, a] of [
      ["Recognized revenue", "Recognized revenue"],
      ["Consolidated operating EBITDA, before capex and tax", "Consolidated operating EBITDA, before capex and tax"],
      ["Less delivery cost", "Delivery cost"],
      ["Operating cash flow", "Operating cash flow"],
    ]) {
      const months = rowOf(monthly, m);
      rowOf(annual, a).forEach((v, y) => close(months.slice(y * 12, y * 12 + 12).reduce((s, x) => s + x, 0), v, `${m} Year ${y + 1}`));
    }
  });

  test(`${name}: P&L identities hold in the tables`, () => {
    for (const id of ["finance.annual-pl", "finance.monthly"]) {
      const t = rows(id);
      const revenue = rowOf(t, "Recognized revenue");
      const delivery = rowOf(t, id === "finance.monthly" ? "Less delivery cost" : "Delivery cost");
      const gross = rowOf(t, "Firm-MSO gross profit, before central cost");
      const central = rowOf(t, "Less central cost");
      const launch = rowOf(t, "Less launch expense");
      const ebitda = rowOf(t, "Consolidated operating EBITDA, before capex and tax");
      revenue.forEach((v, i) => {
        close(v - delivery[i], gross[i], `${id} gross ${i}`);
        close(gross[i] - central[i] - launch[i], ebitda[i], `${id} EBITDA ${i}`);
      });
    }
    const pl = rows("finance.annual-pl");
    const fees = ["Base fees", "Options", "Overage", "Dedicated capacity", "Reimbursables"].map((l) => rowOf(pl, l));
    const credits = rowOf(pl, "Less credits");
    rowOf(pl, "Recognized revenue").forEach((v, i) => close(fees.reduce((s, f) => s + f[i], 0) - credits[i], v, `fees to revenue ${i}`));
    const costs = ["Delivery personnel", "Technology and AI", "Other delivery cost", "Dedicated capacity cost", "Assurance and minimum cost"].map((l) => rowOf(pl, l));
    rowOf(pl, "Delivery cost").forEach((v, i) => close(costs.reduce((s, f) => s + f[i], 0), v, `costs to delivery ${i}`));
  });

  test(`${name}: Year 5 revenue, EBITDA and operating Firm-MSOs equal the exhibits' metrics`, () => {
    const metric = (exhibit: string, id: string) => exhibitById(exhibit)!.metrics.find((m: { metricId: string }) => m.metricId === id)!.read(r);
    const revenue5 = metric("network.annual-revenue", "revenue5");
    const firms5 = metric("network.annual-revenue", "firms5");
    const ebitda5 = metric("finance.five-year-summary", "ebitda5");
    const five = rows("summary.five-year");
    assert.equal(rowOf(five, "Recognized revenue")[4], revenue5);
    assert.equal(rowOf(five, "Consolidated operating EBITDA, before capex and tax")[4], ebitda5);
    assert.equal(rowOf(five, "Operating Firm-MSOs at year end")[4], firms5);
    const head = rows("summary.headline-metrics");
    assert.equal(rowOf(head, "Year 5 recognized revenue")[0], revenue5);
    assert.equal(rowOf(head, "Year 5 consolidated operating EBITDA, before capex and tax")[0], ebitda5);
    assert.equal(rowOf(head, "Year 5 operating Firm-MSOs at year end")[0], firms5);
    assert.equal(rowOf(rows("finance.annual-pl"), "Recognized revenue")[4], revenue5);
    assert.equal(rowOf(rows("scale.annual-activation"), "Operating Firm-MSOs at year end")[4], firms5);
    assert.equal(rowOf(rows("scale.monthly-cohorts"), "Operating Firm-MSOs")[59], firms5);
    assert.equal(rowOf(rows("summary.headline-metrics"), "Year-one contracted fee, one member at full scope (not revenue)")[0], metric("member.fee-bridge", "fee"));
  });

  test(`${name}: the cash table closes at month 60's balance and matches the funding summary`, () => {
    const cash = rowOf(rows("capital.monthly-cash"), "Cash balance");
    assert.equal(cash[59], r.network.rows[59].cash);
    assert.equal(Math.min(...cash), r.network.funding.troughCash);
    assert.equal(rowOf(rows("capital.funding-summary"), "Cash at month 60")[0], r.network.rows[59].cash);
    const flows = rowOf(rows("capital.monthly-cash"), "Operating cash flow");
    const annual = r.network.annual.map((y) => y.operatingCashFlow);
    annual.forEach((v, y) => close(flows.slice(y * 12, y * 12 + 12).reduce((s, x) => s + x, 0), v, `operating cash flow Year ${y + 1}`));
  });

  test(`${name}: launches, exits and activation reconcile`, () => {
    const monthly = rowOf(rows("scale.monthly-cohorts"), "Firm-MSOs launched");
    const yearly = rowOf(rows("scale.annual-activation"), "Firm-MSOs launched in the year");
    yearly.forEach((v, y) => assert.equal(monthly.slice(y * 12, y * 12 + 12).reduce((s, x) => s + x, 0), v));
    const mix = rows("scale.firm-mix");
    const total = rowOf(mix, "Firm-MSOs launched");
    total.forEach((v, i) => assert.equal(mix.slice(0, 3).reduce((s, x) => s + (x.cells[i] as number), 0), v));
    for (const [i, y] of r.network.annual.entries()) assert.ok(y.fullScope <= y.live, `fully activated within operating, Year ${i + 1}`);
    assert.equal(rows("capital.sensitivities").length, r.sensitivities.length + 2);
  });

  test(`${name}: missing figures are text, never zero`, () => {
    const alt = rows("member.alternatives");
    const build = alt.find((x) => x.label.startsWith("Internal build"))!;
    if (!r.alternatives.entered.internalBuild) assert.ok(build.cells.every((c) => c === "Not entered"));
    const pl = rows("finance.annual-pl");
    assert.ok(pl.find((x) => x.label === "Capital expenditure")!.cells.every((c) => c === "Not modeled"));
    const crossover = rows("member.scale-economics")[0].cells[0];
    if (r.alternatives.crossoverGrowth === null) assert.equal(crossover, "Not meaningful");
  });
}

test("staff R6 tables render on the synthetic staff fixture", () => {
  const base = calculate(syntheticV5);
  const down = calculate(syntheticDownside(syntheticV5));
  const source = investmentSource(SYNTHETIC_STAFF_INVESTMENT, { outputs: base }, { outputs: down });
  for (const t of STAFF_DATA_TABLES) checkShape(t, source);
});
