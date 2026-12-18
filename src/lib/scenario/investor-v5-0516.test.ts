/**
 * Engine 05.16: advance billing continues past month 60 for firms still under
 * contract. Synthetic figures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { invoices } from "./commercial/billing";
import { firstSustainedPositive, network } from "./investor-v5";

const ADVANCE: InvestorV5Inputs = { ...syntheticV5, baseBilling: 1, advanceMonths: 1, collectionLag: 0 };

test("an advance invoice issued in the last month bills the month after the horizon at the last month's amount", () => {
  assert.deepEqual(invoices([0, 10, 20, 30], "advance", 1), [10, 20, 30, 0]);
  assert.deepEqual(invoices([0, 10, 20, 30], "advance", 1, 30), [10, 20, 30, 30]);
  // Quarterly: the last invoice covers the horizon's final month and the two after it.
  assert.deepEqual(invoices([0, 10, 10, 10, 10, 10], "advance", 3, 10), [30, 0, 0, 30, 0, 0]);
  assert.deepEqual(invoices([0, 10, 10, 10, 10, 10, 10], "advance", 3, 10), [30, 0, 0, 30, 0, 0, 30]);
  assert.deepEqual(invoices([0, 10, 10, 10, 10], "advance", 3, 10), [30, 0, 0, 30, 0]);
  // Same-month billing never reads past the horizon.
  assert.deepEqual(invoices([0, 10, 20], "sameMonth", 1, 20), [0, 10, 20]);
});

test("monthly advance billing no longer drops to nothing in month 60", () => {
  const rows = network(ADVANCE).rows;
  const last = rows[rows.length - 1];
  assert.ok(last.billed > 0, "month 60 bills month 61");
  close(last.billed, last.revenue, Math.max(1, last.revenue * 0.2));
  assert.ok(last.operatingCashFlow > rows[rows.length - 2].operatingCashFlow * 0.5, "no cliff in the last month");
});

test("same-month billing is unchanged", () => {
  const rows = network({ ...syntheticV5, baseBilling: 0, collectionLag: 0 }).rows;
  for (const r of rows) close(r.billed, r.revenue, 1e-6);
});

function close(a: number, b: number, eps: number) {
  assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
}

test("sustained positive cash flow is judged over each billing period", () => {
  // Quarterly invoices: one month up, two down, positive over each quarter.
  const quarterly = [-5, -5, -5, 9, -2, -2, 9, -2, -2, 9, -2, -2];
  assert.equal(firstSustainedPositive(quarterly), null);
  assert.equal(firstSustainedPositive(quarterly, 3), 5); // months 3 to 5 are the first quarter that nets positive
  assert.equal(firstSustainedPositive([-1, 2, -3, 4, 5], 1), 4);
  assert.equal(firstSustainedPositive([1, -1], 1), null);
  const q = { ...ADVANCE, advanceMonths: 3 };
  const n = network(q);
  assert.equal(n.funding.firstSustainedPositiveMonth, firstSustainedPositive(n.rows.map((r) => r.operatingCashFlow), 3));
});
