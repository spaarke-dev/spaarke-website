import { test } from "node:test";
import assert from "node:assert/strict";
import { INVESTOR_VIEW_IDS } from "@/components/scenario/investor/views";
import { REPORT_IDS } from "@/lib/scenario/catalog";
import { allReports, exhibitById, reportById } from "./registry";
import { INVESTOR_REPORTS, reportForModel } from "./reports";
import { staffExhibitById } from "./staff-exhibits";

test("every lab model is evidence in exactly one report", () => {
  for (const id of INVESTOR_VIEW_IDS) {
    const owners = INVESTOR_REPORTS.filter((r) => r.evidence.includes(id));
    assert.equal(owners.length, 1, `${id} is owned by ${owners.length} reports`);
    assert.equal(reportForModel(id), owners[0].reportId);
  }
  for (const r of INVESTOR_REPORTS) for (const m of r.evidence) assert.ok((INVESTOR_VIEW_IDS as readonly string[]).includes(m), `${r.reportId}: unknown model ${m}`);
});

test("reports are registered, match the catalog's report ids and list registered exhibits", () => {
  assert.deepEqual(INVESTOR_REPORTS.map((r) => r.reportId), [...REPORT_IDS]);
  for (const r of INVESTOR_REPORTS) {
    assert.equal(reportById(r.reportId), r);
    // R6 exhibits are staff-only and live in the staff registry, never the shared one (task 071).
    for (const e of r.exhibits) assert.ok(r.reportId === "investment-value" ? staffExhibitById(e) && !exhibitById(e) : exhibitById(e), `${r.reportId}: ${e} registered`);
  }
  assert.equal(allReports().length, INVESTOR_REPORTS.length);
});

test("the investment report is staff-only until released", () => {
  assert.deepEqual(reportById("investment-value")?.audiences, ["staff"]);
});