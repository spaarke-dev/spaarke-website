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

const exhibits = (entries: PrintEntry[]) => entries.filter((e): e is PrintExhibitEntry => e.kind === "exhibit");
const ids = (entries: PrintEntry[], section?: string) => exhibits(entries).filter((e) => !section || e.section === section).map((e) => e.exhibitId);

const STANDARD = [
  "summary.headlines",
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

test("Executive: cover, summary, member value, capital and cash (four pages)", () => {
  const plan = printPlan("executive", "investor");
  assert.equal(plan.length, 4);
  assert.equal(plan[0].kind, "cover");
  assert.deepEqual(ids(plan), ["summary.headlines", "member.fee-bridge", "capital.monthly-cash"]);
  assert.ok(exhibits(plan).every((e) => e.variant === "exhibit"));
});

test("Standard: the design's pages in order, each in the exhibit variant", () => {
  const plan = printPlan("standard", "investor");
  assert.equal(plan[0].kind, "cover");
  assert.deepEqual(ids(plan), STANDARD);
  assert.equal(plan.length, 1 + STANDARD.length);
  assert.ok(exhibits(plan).every((e) => e.variant === "exhibit" && e.section === "main"));
  // Technology-Led Margin Expansion is labeled a target.
  const margin = exhibits(plan).find((e) => e.exhibitId === "mso.maturity")!;
  assert.equal(margin.heading, "Technology-Led Margin Expansion");
  assert.equal(margin.target, true);
  assert.deepEqual(exhibits(plan).filter((e) => e.target).map((e) => e.exhibitId), ["mso.maturity"]);
});

test("Detailed: Standard, supporting exhibits, every printed exhibit's schedule, methodology and the assumptions register", () => {
  const plan = printPlan("detailed", "investor");
  assert.deepEqual(ids(plan, "main"), STANDARD);
  assert.deepEqual(ids(plan, "supporting"), ["member.alternatives", "mso.released-hours", "scale.launch-feasibility", "finance.revenue-to-cash", "capital.funding-summary"]);
  const shown = [...ids(plan, "main"), ...ids(plan, "supporting")];
  assert.deepEqual(ids(plan, "schedules"), shown);
  assert.ok(exhibits(plan).filter((e) => e.section === "schedules").every((e) => e.variant === "detailed"));
  assert.deepEqual(plan.slice(-2).map((e) => e.kind), ["methodology", "assumptions"]);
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
  assert.equal(printPlan("executive", "staff", [], STAFF_EXHIBITS).length, 4);
});

test("a stored print pins its exhibit versions and set, and reprints exactly that", () => {
  const record = printRecord("standard", "investor", "1");
  assert.equal(record.mode, "standard");
  assert.equal(record.rendererVersion, "1");
  assert.deepEqual(record.exhibits.map((p) => p.exhibitId), STANDARD);
  assert.deepEqual(printPins(printPlan("standard", "investor", record.exhibits)), record.exhibits);
  // Read back from storage (JSON) it is the same; anything malformed is refused.
  assert.deepEqual(readPrintRecord(JSON.parse(JSON.stringify(record))), record);
  assert.equal(readPrintRecord({ ...record, mode: "everything" }), null);
  assert.equal(readPrintRecord({ ...record, exhibits: [{ exhibitId: "x", version: "1" }] }), null);
  assert.equal(readPrintRecord(null), null);
  // A pin to a version that is not registered prints nothing in its place.
  const plan = printPlan("standard", "investor", [{ exhibitId: "summary.headlines", version: 99 }]);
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
