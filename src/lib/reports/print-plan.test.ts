import { test } from "node:test";
import assert from "node:assert/strict";
import { exhibitById, reportById } from "./registry";
import { R6_EXHIBIT_IDS, STAFF_EXHIBITS } from "./staff-exhibits";
import {
  investmentExhibits,
  resolvePrintExhibit,
  isPrintMode,
  printPins,
  printPlan,
  printRecord,
  PRINT_MODES,
  readPrintRecord,
  type PrintEntry,
  type PrintExhibitEntry,
} from "./print-plan";
import { printSelections } from "./print-selections";
import { DATA_TABLES, dataTablesFor } from "./data-tables";
import { STAFF_DATA_TABLES } from "./data-tables/staff";
import { DASHBOARD_EXHIBITS, KEY_TABLES, printTablePins, tableBlocks, type PrintTableEntry } from "./print-plan";

const exhibits = (entries: PrintEntry[]) => entries.filter((e): e is PrintExhibitEntry => e.kind === "exhibit");
const ids = (entries: PrintEntry[], section?: string) => exhibits(entries).filter((e) => !section || e.section === section).map((e) => e.exhibitId);
const tables = (entries: PrintEntry[], section?: string) =>
  entries.filter((e): e is PrintTableEntry => e.kind === "table" && (!section || e.section === section)).map((e) => e.tableId);

/** The report pages after the dashboard (which carries the headline table). */
const STANDARD = [
  "member.fee-bridge",
  "member.value-capture",
  "mso.unit-economics",
  "mso.maturity",
  "network.annual-revenue",
  "scale.operating-leverage",
  "finance.five-year-summary",
  "capital.monthly-cash",
  "capital.tornado",
];

const KEY = ["member.cost-comparison", "mso.revenue-cost", "scale.annual-activation", "finance.annual-pl", "capital.funding-summary"];

test("Executive: cover, the executive dashboard, then member value; no chart the dashboard already shows", () => {
  const plan = printPlan("executive", "investor");
  assert.deepEqual(plan.map((e) => e.kind), ["cover", "dashboard", "exhibit"]);
  const dash = plan[1];
  assert.ok(dash.kind === "dashboard");
  assert.deepEqual(dash.exhibits.map((p) => p.exhibitId), [...DASHBOARD_EXHIBITS]);
  for (const p of dash.exhibits) assert.equal(exhibitById(p.exhibitId)?.version, p.version);
  assert.deepEqual(ids(plan), ["member.fee-bridge"]);
  // The dashboard's headline table and 60-month cash line replace these.
  assert.ok(!ids(plan).includes("summary.headlines") && !ids(plan).includes("capital.monthly-cash"));
  assert.deepEqual(tables(plan), []);
  assert.ok(exhibits(plan).every((e) => e.variant === "exhibit"));
});

test("Standard: the dashboard first, then each report's pages with one key table after them", () => {
  const plan = printPlan("standard", "investor");
  assert.equal(plan[0].kind, "cover");
  assert.equal(plan[1].kind, "dashboard");
  assert.deepEqual(ids(plan), STANDARD);
  assert.deepEqual(tables(plan), KEY);
  assert.deepEqual(tables(plan, "main"), KEY);
  assert.equal(plan.length, 2 + STANDARD.length + KEY.length);
  // Each key table follows the last page of its own report and is that report's.
  for (const [i, e] of plan.entries()) {
    if (e.kind !== "table") continue;
    assert.equal(KEY_TABLES[e.reportId], e.tableId);
    const before = plan[i - 1];
    assert.ok(before.kind === "exhibit" && before.reportId === e.reportId, `${e.tableId} after its report`);
  }
  assert.ok(exhibits(plan).every((e) => e.variant === "exhibit" && e.section === "main"));
  // Technology-Led Margin Expansion is labeled a target.
  const margin = exhibits(plan).find((e) => e.exhibitId === "mso.maturity")!;
  assert.equal(margin.heading, "Technology-Led Margin Expansion");
  assert.equal(margin.target, true);
  assert.deepEqual(exhibits(plan).filter((e) => e.target).map((e) => e.exhibitId), ["mso.maturity"]);
});

test("Detailed: Standard, supporting exhibits, schedules, every data table, methodology, assumptions and dependencies", () => {
  const plan = printPlan("detailed", "investor");
  assert.equal(plan[1].kind, "dashboard");
  assert.deepEqual(ids(plan, "main"), STANDARD);
  assert.deepEqual(tables(plan, "main"), KEY);
  // Every investor table of every printed report (R0 to R5), each once.
  const all = tables(plan);
  assert.equal(new Set(all).size, all.length);
  const expected = ["summary", "member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"].flatMap((r) => dataTablesFor(r, "investor").map((t) => t.tableId));
  assert.deepEqual([...all].sort(), [...expected].sort());
  assert.deepEqual([...all].sort(), DATA_TABLES.map((t) => t.tableId).sort());
  assert.deepEqual(ids(plan, "supporting"), ["member.alternatives", "mso.released-hours", "scale.launch-feasibility", "finance.revenue-to-cash", "capital.funding-summary"]);
  const shown = [...ids(plan, "main"), ...ids(plan, "supporting")];
  assert.deepEqual(ids(plan, "schedules"), shown);
  assert.ok(exhibits(plan).filter((e) => e.section === "schedules").every((e) => e.variant === "detailed"));
  assert.deepEqual(plan.slice(-3).map((e) => e.kind), ["methodology", "assumptions", "dependencies"]);
  // Every page key is unique (they key the rendered pages).
  assert.equal(new Set(plan.map((e) => e.key)).size, plan.length);
});

test("every exhibit an investor print shows is registered, approved, for investors and offered in its variant", () => {
  for (const mode of PRINT_MODES)
    for (const e of exhibits(printPlan(mode, "investor"))) {
      const def = exhibitById(e.exhibitId, e.version)!;
      assert.ok(def, e.exhibitId);
      assert.ok(def.audiences.includes("investor"), e.exhibitId);
      assert.ok(def.variants.includes(e.variant), `${e.exhibitId} ${e.variant}`);
      assert.notEqual(def.status, "retired");
      assert.ok(reportById(e.reportId)?.audiences.includes("investor"), e.reportId);
    }
});

test("R6: the staff hook prints the staff registry's investment-value exhibits for staff, never for investors", () => {
  const r6 = investmentExhibits(STAFF_EXHIBITS);
  assert.deepEqual(r6.map((e) => e.exhibitId), [...R6_EXHIBIT_IDS]);
  // Without the staff exhibits, staff and investors print the same pages; the shared registry cannot resolve R6.
  assert.deepEqual(ids(printPlan("standard", "staff")), STANDARD);
  for (const id of R6_EXHIBIT_IDS) assert.equal(exhibitById(id), null);
  for (const mode of PRINT_MODES) {
    // Even when a host passes them, an investor print leaves them out.
    const investor = printPlan(mode, "investor", [], STAFF_EXHIBITS);
    assert.ok(!ids(investor).some((id) => id.startsWith("investment.")), `${mode}: R6 in an investor print`);
    assert.ok(!exhibits(investor).some((e) => e.reportId === "investment-value" || e.staffOnly));
  }
  const staff = printPlan("standard", "staff", [], STAFF_EXHIBITS);
  // After Risk and Sensitivities, marked staff-only, drafts included.
  assert.deepEqual(ids(staff), [...STANDARD, ...R6_EXHIBIT_IDS]);
  for (const e of exhibits(staff).filter((x) => x.exhibitId.startsWith("investment."))) {
    assert.equal(e.staffOnly, true);
    assert.equal(e.reportId, "investment-value");
    assert.equal(resolvePrintExhibit(e.exhibitId, e.version, STAFF_EXHIBITS)?.exhibitId, e.exhibitId);
  }
  // Detailed adds their schedules; Executive stays four pages.
  const detailed = ids(printPlan("detailed", "staff", [], STAFF_EXHIBITS), "schedules");
  for (const id of R6_EXHIBIT_IDS) assert.ok(detailed.includes(id), id);
  assert.deepEqual(printPlan("executive", "staff", [], STAFF_EXHIBITS).map((e) => e.kind), ["cover", "dashboard", "exhibit"]);
});

test("data tables: investors never print staff tables; staff print the R6 tables the host passes", () => {
  for (const mode of PRINT_MODES) {
    const investor = printPlan(mode, "investor", [], STAFF_EXHIBITS, { staffTables: STAFF_DATA_TABLES });
    for (const id of tables(investor)) {
      const t = DATA_TABLES.find((x) => x.tableId === id);
      assert.ok(t && t.audiences.includes("investor"), `${mode}: ${id}`);
    }
    assert.ok(!tables(investor).some((id) => id.startsWith("investment.")), `${mode}: R6 table in an investor print`);
  }
  const staff = printPlan("detailed", "staff", [], STAFF_EXHIBITS, { staffTables: STAFF_DATA_TABLES });
  for (const t of STAFF_DATA_TABLES) assert.ok(tables(staff).includes(t.tableId), t.tableId);
  const r6 = staff.filter((e): e is PrintTableEntry => e.kind === "table" && e.reportId === "investment-value");
  assert.ok(r6.length > 0 && r6.every((e) => e.staffOnly === true));
  // Standard prints R6's key table after its exhibits.
  assert.ok(tables(printPlan("standard", "staff", [], STAFF_EXHIBITS, { staffTables: STAFF_DATA_TABLES }), "main").includes(KEY_TABLES["investment-value"]));
});

test("a wide table splits into blocks of at most twelve value columns (13 with the row labels)", () => {
  assert.deepEqual(tableBlocks(60).map((b) => [b.start, b.end]), [[0, 12], [12, 24], [24, 36], [36, 48], [48, 60]]);
  assert.deepEqual(tableBlocks(5), [{ start: 0, end: 5 }]);
  assert.deepEqual(tableBlocks(13).map((b) => b.end - b.start), [12, 1]);
  for (const n of [1, 11, 12, 25, 59, 60, 61]) {
    const blocks = tableBlocks(n);
    assert.ok(blocks.every((b) => b.end - b.start <= 12 && b.end - b.start >= 1), String(n));
    assert.equal(blocks.reduce((s, b) => s + b.end - b.start, 0), n);
  }
});

test("a stored print pins its exhibit versions and set, and reprints exactly that", () => {
  const record = printRecord("standard", "investor", "1");
  assert.equal(record.mode, "standard");
  assert.equal(record.rendererVersion, "1");
  assert.deepEqual(record.exhibits.map((p) => p.exhibitId), [...DASHBOARD_EXHIBITS, ...STANDARD]);
  assert.deepEqual(record.tables?.map((p) => p.tableId), KEY);
  assert.deepEqual(printPins(printPlan("standard", "investor", record.exhibits, [], { tablePins: record.tables })), record.exhibits);
  assert.deepEqual(printTablePins(printPlan("standard", "investor", record.exhibits, [], { tablePins: record.tables })), record.tables);
  // A print stored before tables were recorded reprints without any (and without the dashboard it never pinned).
  const old = printPlan("standard", "investor", STANDARD.map((exhibitId) => ({ exhibitId, version: exhibitById(exhibitId)!.version })));
  assert.deepEqual(tables(old), []);
  assert.ok(!old.some((e) => e.kind === "dashboard"));
  assert.deepEqual(ids(old), STANDARD);
  // A table pinned at a version that is not registered prints nothing in its place.
  assert.deepEqual(tables(printPlan("standard", "investor", record.exhibits, [], { tablePins: [{ tableId: "finance.annual-pl", version: 99 }] })), []);
  const legacy = { mode: record.mode, exhibits: record.exhibits, rendererVersion: "1" };
  assert.deepEqual(readPrintRecord(legacy), legacy);
  assert.equal(readPrintRecord({ ...record, tables: [{ tableId: "x", version: "1" }] }), null);
  assert.equal(readPrintRecord({ ...record, tables: "x" }), null);
  // Read back from storage (JSON) it is the same; anything malformed is refused.
  assert.deepEqual(readPrintRecord(JSON.parse(JSON.stringify(record))), record);
  assert.equal(readPrintRecord({ ...record, mode: "everything" }), null);
  assert.equal(readPrintRecord({ ...record, exhibits: [{ exhibitId: "x", version: "1" }] }), null);
  assert.equal(readPrintRecord(null), null);
  // A pin to a version that is not registered prints nothing in its place.
  const plan = printPlan("standard", "investor", [{ exhibitId: "member.fee-bridge", version: 99 }]);
  assert.deepEqual(ids(plan), []);
  // Exhibits registered after the print do not appear in its reprint.
  const pinned = printPlan("detailed", "investor", record.exhibits);
  assert.deepEqual(ids(pinned, "supporting"), []);
});

test("modes and selections", () => {
  assert.ok(isPrintMode("executive") && isPrintMode("detailed"));
  assert.equal(isPrintMode("everything"), false);
  const choices = [
    { axis: "profile", label: "Firm profile", options: [{ id: "mid", label: "Mid-size" }] },
    { axis: "scenario", label: "Business scenario", options: [{ id: "base", label: "Base" }] },
  ];
  assert.deepEqual(printSelections(choices, { profile: "mid", scenario: "base", investment: null }), {
    scenarioLabel: "Mid-size · Base",
    selections: [
      { axis: "Firm profile", label: "Mid-size" },
      { axis: "Business scenario", label: "Base" },
    ],
  });
  assert.deepEqual(printSelections(choices, null), { scenarioLabel: "Your scenario", selections: [] });
});

test("print selections: a segment's profile prints as the Segment, with the Method", async () => {
  const { printSelections } = await import("./print-selections");
  const choices = [
    { axis: "profile", label: "Firm mix", options: [{ id: "p-mix", label: "Medium-focused" }, { id: "p-all", label: "Pitch deck (all Medium)" }] },
    { axis: "scenario", label: "Business scenario", options: [{ id: "s1", label: "Standard" }] },
  ];
  const segments = [{ label: "Mix", profile: "p-mix" }];
  const a = printSelections(choices, { profile: "p-mix", scenario: "s1" }, { segments, launchDriver: 2 });
  assert.equal(a.scenarioLabel, "Mix · Standard · Top-down");
  assert.deepEqual(a.selections[0], { axis: "Segment", label: "Mix" });
  const b = printSelections(choices, { profile: "p-all", scenario: "s1" }, { segments, launchDriver: 0 });
  assert.equal(b.scenarioLabel, "Pitch deck (all Medium) · Standard · Bottom-up");
  assert.equal(printSelections(choices, { profile: "p-mix", scenario: "s1" }).scenarioLabel, "Medium-focused · Standard");
});
