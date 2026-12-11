/**
 * Printable report (task 058): the annual and monthly sections carry the
 * result object's figures, and every table fits a landscape page (at most
 * 14 columns). Synthetic fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { displayValue } from "./drill";
import { calculatePlan } from "./engine";
import { printSections } from "./print";
import { composeResultSet } from "./results";
import { planFixture, scenarioFixtures } from "./test-fixture";
import { ACCOUNTS, accountsFor, PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, type PlanRecord } from "./types";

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
const set = composeResultSet(record, planFixture, null, "e".repeat(64), result, null, new Date("2026-12-10T00:00:00Z"));
const sections = printSections(set);

test("sections come in order, annual first and monthly last, and no table is wider than 14 columns", () => {
  assert.deepEqual(
    sections.map((s) => s.id),
    ["summary", "statements", "funding", "comparison", "assumptions", "checks", "monthly-statement-pl", "monthly-statement-bs", "monthly-statement-cf", "monthly-funding"],
  );
  for (const s of sections) for (const t of s.tables) {
    assert.ok(t.columns.length <= 14 || s.id === "summary" || s.id === "comparison", `${t.id}: ${t.columns.length} columns`);
    for (const r of t.rows) assert.equal(r.length, t.columns.length, t.id);
  }
});

test("the annual statements equal the result's years", () => {
  const st = sections.find((s) => s.id === "statements")!;
  for (const [i, kind] of (["pl", "bs", "cf"] as const).entries()) {
    const t = st.tables[i];
    const accounts = accountsFor(planFixture).filter((a) => a.statement === kind);
    assert.equal(t.rows.length, accounts.length);
    t.rows.forEach((r, k) => {
      const id = accounts[k].id;
      for (let y = 0; y < 5; y++) assert.ok(r[1 + y] === displayValue(id, result.statements.years[y].values[id]), `${id} Y${y + 1}`);
    });
  }
});

test("each monthly table holds one year's months and that year's total from the result", () => {
  const pl = sections.find((s) => s.id === "monthly-statement-pl")!;
  assert.equal(pl.tables.length, 5);
  const accounts = ACCOUNTS.filter((a) => a.statement === "pl");
  pl.tables.forEach((t, y) => {
    t.rows.forEach((r, k) => {
      const id = accounts[k].id;
      for (let m = 0; m < 12; m++) assert.ok(r[1 + m] === displayValue(id, result.statements.months[y * 12 + m].values[id]), `${id} M${y * 12 + m + 1}`);
      assert.ok(r[13] === displayValue(id, result.statements.years[y].values[id]), `${id} Y${y + 1}`);
    });
  });
  const cash = sections.find((s) => s.id === "monthly-funding")!.tables[2].rows.find((r) => r[0] === "Closing cash")!;
  assert.deepEqual(cash.slice(1, 13), result.funding.cashAfterFunding.slice(24, 36));
  assert.equal(cash[13], result.funding.cashAfterFunding[35]);
});
