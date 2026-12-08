import { test } from "node:test";
import assert from "node:assert/strict";
import { BOUNDS, DEFAULTS, calculateNetwork, isValid, type NetworkInputs } from "./model";
import { millions } from "./format";

const M = 1_000_000;
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

/** The acceptance table from the calculator handoff (README, 2026-12-08). */
const cases: { in: NetworkInputs; revenue: number; grossProfit: number; deliveryCost: number }[] = [
  { in: { members: 10, annualRevenuePerMember: 2.3 * M, grossMarginPercent: 30 }, revenue: 23 * M, grossProfit: 6.9 * M, deliveryCost: 16.1 * M },
  { in: { members: 44, annualRevenuePerMember: 2.3 * M, grossMarginPercent: 30 }, revenue: 101.2 * M, grossProfit: 30.36 * M, deliveryCost: 70.84 * M },
  { in: { members: 1, annualRevenuePerMember: 0.5 * M, grossMarginPercent: 5 }, revenue: 0.5 * M, grossProfit: 0.025 * M, deliveryCost: 0.475 * M },
  { in: { members: 100, annualRevenuePerMember: 5 * M, grossMarginPercent: 60 }, revenue: 500 * M, grossProfit: 300 * M, deliveryCost: 200 * M },
];

for (const c of cases) {
  test(`${c.in.members} MSOs at ${c.in.annualRevenuePerMember / M}M and ${c.in.grossMarginPercent}%`, () => {
    const r = calculateNetwork(c.in);
    close(r.revenue, c.revenue);
    close(r.grossProfit, c.grossProfit);
    close(r.deliveryCost, c.deliveryCost);
    close(r.grossProfit + r.deliveryCost, r.revenue);
  });
}

test("the defaults are the first acceptance case", () => {
  assert.deepEqual(DEFAULTS, cases[0].in);
});

test("gross profit plus delivery cost equals revenue across the grid", () => {
  for (let members = BOUNDS.members.min; members <= BOUNDS.members.max; members += 9) {
    for (let fee = BOUNDS.annualRevenuePerMember.min; fee <= BOUNDS.annualRevenuePerMember.max; fee += 300_000) {
      for (let margin = BOUNDS.grossMarginPercent.min; margin <= BOUNDS.grossMarginPercent.max; margin += 5) {
        const r = calculateNetwork({ members, annualRevenuePerMember: fee, grossMarginPercent: margin });
        assert.ok(Math.abs(r.grossProfit + r.deliveryCost - r.revenue) < 1e-6);
      }
    }
  }
});

test("rejects invalid, nonfinite and out-of-range inputs", () => {
  const bad: Partial<NetworkInputs>[] = [
    { members: 0 },
    { members: 101 },
    { members: 10.5 },
    { members: Number.NaN },
    { annualRevenuePerMember: 499_999 },
    { annualRevenuePerMember: 5_000_001 },
    { annualRevenuePerMember: Number.POSITIVE_INFINITY },
    { grossMarginPercent: 4 },
    { grossMarginPercent: 61 },
    { grossMarginPercent: Number.NaN },
  ];
  for (const b of bad) {
    const i = { ...DEFAULTS, ...b };
    assert.equal(isValid(i), false, JSON.stringify(b));
    assert.throws(() => calculateNetwork(i), RangeError);
  }
});

test("formats dollars as millions", () => {
  assert.equal(millions(23 * M, 1), "$23.0M");
  assert.equal(millions(6.9 * M), "$6.90M");
  assert.equal(millions(0.025 * M), "$0.03M");
  assert.equal(millions(2.3 * M, 1), "$2.3M");
});
