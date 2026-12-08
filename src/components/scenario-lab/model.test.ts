import { test } from "node:test";
import assert from "node:assert/strict";
import {
  annualFee,
  applyPreset,
  budget,
  central,
  defaults,
  indirectBreakdown,
  launchSchedule,
  maturity,
  member,
  network,
  portfolio,
  presets,
  roles,
  scale,
  validate,
  workflow,
  type Preset,
} from "./model";

const a = { ...defaults };
const close = (x: number | null, y: number, tol = 1e-6) => {
  assert.ok(x !== null, `expected ${y}, got null`);
  assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
};
const cents = (x: number | null, y: number) => close(x, y, 0.005);

// The reference suite from the v2 package (model.test.cjs), assertion for assertion.

test("staffing and indirect reference totals", () => {
  assert.equal(roles.reduce((s, r) => s + r[2], 0), 1675);
  assert.equal(roles.reduce((s, r) => s + r[3], 0), 2475);
  assert.equal(indirectBreakdown.reduce((s, r) => s + r[1], 0), 1117);
  assert.equal(indirectBreakdown.reduce((s, r) => s + r[2], 0), 1650);
});

test("indirect is 40% of the total budget, not a markup", () => {
  close(budget(1675, 40), 2791.666666666667);
  close(budget(2475, 40), 4125);
});

test("member economics baseline", () => {
  close(annualFee(a), 2313);
  close(member(a)[0].saving, 257);
  close(member(a)[4].cumulative, 1958.39338147);
  close(member(a)[0].partnerAfter, 701.4);
});

test("individual MSO maturity baseline", () => {
  close(maturity(a)[0].gross, 462.6);
  close(maturity(a)[4].margin, 35.26273324189765);
});

test("workflow baseline", () => {
  close(workflow(a).saving, 105);
  close(workflow(a).reduction, 58.3333333333333);
});

test("network baseline: schedule, cohorts, funding, year five", () => {
  const n = network(a);
  assert.deepEqual(launchSchedule(a).slice(0, 6), [6, 12, 15, 18, 21, 24]);
  assert.deepEqual(
    n.annual.map((r) => r.live),
    [2, 6, 14, 26, 44],
  );
  close(n.peak, 6677.473666666667);
  close(n.raise, 7679.094716666667);
  close(n.cash24, 1001.62105);
  close(n.annual[4].revenue, 79723.42705152);
  close(n.annual[4].exitFees, 98507.14873506);
});

test("monthly identities hold every month", () => {
  const n = network(a);
  let prev = 0;
  for (const r of n.rows) {
    close(r.revenue - r.delivery - r.central - r.launchExpense, r.operating);
    close(r.cumulative - prev, r.cashFlow);
    prev = r.cumulative;
  }
  close(
    n.last24.ar,
    n.rows.slice(0, 24).reduce((s, r) => s + r.revenue - r.receipts, 0),
  );
  assert.ok(n.after24Gap > 0);
});

test("zero launches, no collection lag, opening cash", () => {
  const z = network({ ...a, launches1: 0, launches2: 0, launches3: 0, launches4: 0, launches5: 0 });
  close(z.peak, z.central24);
  assert.equal(z.annual[4].revenue, 0);
  assert.equal(z.annual[4].margin, null);
  const noLag = network({ ...a, collectionLag: 0 });
  close(noLag.last24.ar, 0);
  assert.ok(noLag.raise < network(a).raise);
  close(network({ ...a, openingCash: 10000 }).raise, 0);
});

test("no declines keep year five equal to year one; negative savings; invalid inputs", () => {
  const flat = maturity({ ...a, feeDecline: 0, costDecline: 0 });
  close(flat[4].gross, flat[0].gross);
  assert.ok(workflow({ ...a, afterMinutes: 30 }).realized < 0);
  assert.throws(() => network({ ...a, indirectShare: 100 }));
  assert.throws(() => validate({ ...a, initialMargin: 50 }));
  assert.throws(() => validate({ ...a, launches1: 1.5 }));
});

// The planning baseline in the package README, figures the reference suite does not check.

test("README: member and MSO reconciliation", () => {
  cents(member(a)[4].cumulative, 1958.39);
  cents(maturity(a)[0].cost, 1850.4);
  cents(maturity(a)[4].revenue, 2047.68);
  cents(maturity(a)[4].cost, 1325.61);
  cents(maturity(a)[4].gross, 722.07);
  cents(maturity(a)[4].margin, 35.26);
  close(maturity(a)[0].margin, 20);
});

test("README: central budget", () => {
  const c = central(a);
  cents(c[0].total, 2791.67);
  close(c[1].total, 4125);
  cents(c[0].total + c[1].total, 6916.67);
  close(c[2].total, 4125 * 1.2);
  assert.equal(roles.filter((r) => r[2] > 0 && r[0] !== "Marketing allocation").length, 9);
  assert.equal(roles.filter((r) => r[3] > 0 && r[0] !== "Marketing allocation").length, 14);
});

test("README: network year five and funding", () => {
  const n = network(a);
  const y5 = n.annual[4];
  cents(n.peak, 6677.47);
  cents(n.buffer, 1001.62);
  cents(n.raise, 7679.09);
  cents(n.cash24, 1001.62);
  assert.equal(n.last24.live, 6);
  cents(n.last24.exitFees, 13739.22);
  cents(y5.revenue, 79723.43);
  cents(y5.exitFees, 98507.15);
  cents(y5.gross, 18987.92);
  cents(y5.operating, 9609.92);
  cents(y5.margin, 23.82);
  cents(n.after24Gap, 1924.72);
});

test("README: portfolio uses the shared mid-sized fee", () => {
  const p = portfolio(a);
  close(p.rows[1].fee, 2313);
  close(p.revenue, 15 * 800 + 20 * 2313 + 10 * 5000);
  close(p.gross, p.revenue * 0.3);
  close(p.penetration, (45 / 7072) * 100);
});

test("lean operator", () => {
  const s = scale(a);
  close(s.revenue, 23130);
  close(s.centralPerMso, 412.5);
  close(s.afterCentral, 23130 * 0.3 - 4125);
  assert.equal(s.breakEven, Math.ceil(4125 / (2313 * 0.3)));
  assert.equal(scale(a, 0).centralPerMso, null);
  assert.equal(scale({ ...a, portfolioMargin: 0 }).breakEven, null);
});

test("every preset is valid and runs the network", () => {
  for (const p of Object.keys(presets) as Preset[]) {
    const inputs = applyPreset(p);
    assert.doesNotThrow(() => validate(inputs), p);
    assert.equal(network(inputs).rows.length, 60);
  }
  assert.ok(network(applyPreset("conservative")).annual[4].live < network(a).annual[4].live);
});

test("validation rejects negatives, rates over 100 and impossible firms", () => {
  assert.throws(() => validate({ ...a, hourly: -1 }), /hourly/);
  assert.throws(() => validate({ ...a, discount: 101 }), /discount/);
  assert.throws(() => validate({ ...a, partnerProfit: 7000 }), /exceeds firm revenue/);
  assert.throws(() => validate({ ...a, partners: 0 }));
  assert.throws(() => validate({ ...a, collectionLag: Number.NaN }));
});

test("CSV export quotes every cell and escapes quotes", async () => {
  const { toCsv, axisMoney } = await import("./format");
  assert.equal(toCsv(["Year", "Fee"], [[1, 2313], ['a "b"', 0.5]]), '"Year","Fee"\r\n"1","2313"\r\n"a ""b""","0.5"');
  assert.equal(axisMoney(0), "$0");
  assert.equal(axisMoney(500), "$500K");
  assert.equal(axisMoney(2500), "$2.5M");
  assert.equal(axisMoney(-5000), "-$5M");
  assert.equal(axisMoney(20000), "$20M");
});
