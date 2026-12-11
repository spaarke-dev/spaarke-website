/** Display periods (task 052): flows sum, points take the last month, launch months round-trip. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { horizonTotal, launchCounts, launchMonths, periodLabels, periodize } from "./periods";

const ramp = Array.from({ length: 60 }, (_, i) => i + 1);

test("flows sum over the period and points take its last month", () => {
  assert.deepEqual(periodize(ramp, "quarter", "flow").slice(0, 2), [6, 15]);
  assert.deepEqual(periodize(ramp, "year", "point"), [12, 24, 36, 48, 60]);
  assert.equal(periodize(ramp, "month", "flow").length, 60);
  assert.equal(horizonTotal(ramp, "flow"), 1830);
  assert.equal(horizonTotal(ramp, "point"), 60);
});

test("labels follow the fiscal start, or count months without one", () => {
  assert.equal(periodLabels("month", null)[59], "M60");
  assert.deepEqual(periodLabels("month", "2027-11").slice(0, 3), ["Nov 2027", "Dec 2027", "Jan 2028"]);
  assert.equal(periodLabels("quarter", null)[4], "Q1 Year 2");
  assert.deepEqual(periodLabels("year", "2027-01"), ["FY2027", "FY2028", "FY2029", "FY2030", "FY2031"]);
});

test("launch months and monthly counts convert both ways, keeping months past the horizon", () => {
  const months = [1, 1, 4, 60, 72];
  const counts = launchCounts(months);
  assert.equal(counts[0], 2);
  assert.equal(counts.reduce((s, v) => s + v, 0), 4);
  assert.deepEqual(launchMonths(counts, months), months);
});
