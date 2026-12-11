import { test } from "node:test";
import assert from "node:assert/strict";
import { INVESTOR_ENGINE_VERSION, INVESTOR_KEYS } from "@/lib/scenario/investor";
import { inputHash, stableStringify } from "./hash";
import { planFixture } from "./test-fixture";
import {
  ACCOUNTS,
  HORIZON_MONTHS,
  PLAN_OPERATING_ENGINE,
  REQUIRED_FOR_APPROVAL,
  SCHEDULE_ORDER,
  emptySeries,
  rollupOf,
  type AccountId,
} from "./types";

test("account ids are unique and grouped by statement", () => {
  const ids = ACCOUNTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of ACCOUNTS) assert.ok(a.id.startsWith(`${a.statement}.`), a.id);
});

test("balance-sheet accounts roll up as balances, the rest as flows", () => {
  for (const a of ACCOUNTS) assert.equal(rollupOf(a.id as AccountId), a.statement === "bs" ? "balance" : "flow");
});

test("each statement has its subtotals and the bridge ends in indirect operating cash", () => {
  const subtotal = (id: string) => ACCOUNTS.find((a) => a.id === id && "subtotal" in a);
  for (const id of ["pl.gross", "pl.ebitda", "pl.netIncome", "bs.totalAssets", "bs.totalLiabilitiesEquity", "cf.operating", "cf.netChange", "cf.ind.operating"]) {
    assert.ok(subtotal(id), id);
  }
});

test("the plan runs on the investor engine", () => {
  assert.equal(PLAN_OPERATING_ENGINE, INVESTOR_ENGINE_VERSION);
});

test("schedules run in a fixed order, each once", () => {
  assert.equal(new Set(SCHEDULE_ORDER).size, SCHEDULE_ORDER.length);
  assert.equal(SCHEDULE_ORDER[0], "operating");
});

test("the synthetic fixture is complete", () => {
  assert.equal(emptySeries().length, HORIZON_MONTHS);
  for (const k of INVESTOR_KEYS) assert.equal(typeof planFixture.operating.drivers[k], "number", k);
  const { personnel, technology, other } = planFixture.operating.deliverySplit;
  assert.equal(personnel + technology + other, 100);
  const { setup, transition, migration } = planFixture.launchCosts.categories;
  assert.equal(setup + transition + migration, 100);
  assert.equal(REQUIRED_FOR_APPROVAL.length, 4);
});

test("the input hash ignores key order and sees every value", () => {
  assert.equal(stableStringify({ b: 1, a: [2, { d: 3, c: 4 }] }), stableStringify({ a: [2, { c: 4, d: 3 }], b: 1 }));
  const h = inputHash("plan-v1", planFixture);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, inputHash("plan-v1", JSON.parse(JSON.stringify(planFixture))));
  const changed = structuredClone(planFixture);
  changed.centralBudget.burdenPct += 1;
  assert.notEqual(h, inputHash("plan-v1", changed));
  assert.notEqual(h, inputHash("plan-v2", planFixture));
  assert.throws(() => stableStringify({ x: Number.NaN }));
});
