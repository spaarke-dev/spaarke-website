/** Lever tests on small synthetic schedules; no approved figures (contract C4). */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { InvestorInputs } from "./investor";
import { centralBudgetPct, firmsBy, LAUNCH_MAX, NETWORK_MAX, setCentralBudget, setNetworkSize } from "./levers";

const withLaunches = (l: number[], extra: Partial<InvestorInputs> = {}) =>
  ({ launches1: l[0], launches2: l[1], launches3: l[2], launches4: l[3], launches5: l[4], direct1: 1000, direct2: 2000, ...extra }) as InvestorInputs;

const launches = (p: Partial<InvestorInputs>) => [p.launches1, p.launches2, p.launches3, p.launches4, p.launches5];

test("network-size by Year 5 adds up exactly and keeps the shape", () => {
  const a = withLaunches([1, 3, 6, 9, 12]);
  for (const firms of [1, 7, 31, 100, 250, NETWORK_MAX]) {
    const r = setNetworkSize(a, firms);
    assert.ok(r.ok, `${firms}`);
    const l = launches(r.patch) as number[];
    assert.equal(l.reduce((s, n) => s + n, 0), firms);
    for (let i = 1; i < 5; i++) assert.ok(l[i] >= l[i - 1], `non-decreasing at ${firms}`);
    l.forEach((n, i) => assert.ok(Number.isInteger(n) && n >= 0 && n <= LAUNCH_MAX[i]));
  }
});

test("network-size by Year 3 scales later years in proportion", () => {
  const r = setNetworkSize(withLaunches([2, 2, 6, 10, 20]), 20, 3);
  assert.ok(r.ok);
  assert.deepEqual(launches(r.patch), [4, 4, 12, 20, 40]);
  assert.equal(firmsBy({ ...withLaunches([0, 0, 0, 0, 0]), ...r.patch } as InvestorInputs, 3), 20);
});

test("network-size spreads an empty schedule evenly", () => {
  const r = setNetworkSize(withLaunches([0, 0, 0, 0, 0]), 10);
  assert.ok(r.ok);
  assert.deepEqual(launches(r.patch), [2, 2, 2, 2, 2]);
});

test("network-size refuses values outside the range, and says how far the shape reaches", () => {
  assert.equal(setNetworkSize(withLaunches([1, 3, 6, 9, 12]), 0).ok, false);
  assert.equal(setNetworkSize(withLaunches([1, 3, 6, 9, 12]), NETWORK_MAX + 1).ok, false);
  assert.equal(setNetworkSize(withLaunches([1, 3, 6, 9, 12]), 2.5).ok, false);
  // A back-loaded schedule hits Year 5's limit before 500.
  const r = setNetworkSize(withLaunches([0, 0, 0, 1, 9]), 400);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.reason, /at most 277 member firms/);
});

test("central-budget sets both years against the plan, and reads back", () => {
  const plan = withLaunches([1, 1, 1, 1, 1]);
  const r = setCentralBudget(plan, 20);
  assert.ok(r.ok);
  assert.deepEqual(r.patch, { direct1: 1200, direct2: 2400 });
  assert.equal(centralBudgetPct({ ...plan, ...r.patch } as InvestorInputs, plan), 20);
  assert.equal(setCentralBudget(plan, -31).ok, false);
  assert.equal(setCentralBudget(plan, 51).ok, false);
});
