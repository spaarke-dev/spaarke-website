import { test } from "node:test";
import assert from "node:assert/strict";
import { capexSchedule } from "./capex";
import { expensesSchedule } from "./expenses";
import { cumulative, sumAccount } from "./lines";
import { aggregateProvider } from "./network";
import { preTaxIncome, taxSchedule } from "./tax";
import { planFixture } from "./test-fixture";
import { workforceSchedule } from "./workforce";
import { workingCapitalSchedule } from "./working-capital";
import type { OpeningBalances, PlanInputs, ScheduleId, ScheduleResult } from "./types";

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);
const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
/** The operating, workforce and expense schedules: what working capital and tax read. */
function before(p: PlanInputs) {
  const op = aggregateProvider.calculate(p);
  const results: Partial<Record<ScheduleId, ScheduleResult>> = { operating: op.schedule, workforce: workforceSchedule(p) };
  results.expenses = expensesSchedule(p, { drivers: p.operating.drivers, operating: op.months });
  return { operating: op.months, results };
}
const bal = (r: ScheduleResult, account: string) => r.balances.filter((b) => b.account === account).reduce((s, b) => s.map((v, i) => v + b.values[i]), Array(60).fill(0) as number[]);
const COST_ACCOUNTS = ["pl.delivery.personnel", "pl.delivery.technology", "pl.delivery.other", "pl.launch", "pl.central.payroll", "pl.central.burden", "pl.central.nonpayroll", "pl.central.growth", "pl.central.adjustment", "pl.central.aggregate"] as const;
const costs = (results: Partial<Record<ScheduleId, ScheduleResult>>) => {
  const all = Object.values(results);
  return Array.from({ length: 60 }, (_, i) => COST_ACCOUNTS.reduce((s, a) => s + sumAccount(all, a)[i], 0));
};
const zeroOpening: OpeningBalances = { cash: 0, ar: 0, otherWC: 0, fixedGross: 0, accumDep: 0, otherAssets: 0, ap: 0, taxPayable: 0, interestPayable: 0, debt: 0, otherLiabilities: 0, paidIn: 0, retained: 0 };

test("with no lags every cost is paid in month and nothing is payable", () => {
  const p = plan((q) => {
    q.workingCapital.payableLag = { delivery: 0, nonpayroll: 0, launch: 0 };
    for (const e of q.centralBudget.expenses) e.paymentLag = 0;
  });
  const ctx = before(p);
  const wc = workingCapitalSchedule(p, ctx);
  const paid = ["cf.payroll", "cf.suppliers"].map((a) => sumAccount([wc], a as "cf.payroll"));
  const launchPaid = wc.lines.find((l) => l.id === "launch-paid")!.values;
  const c = costs(ctx.results);
  c.forEach((v, i) => close(paid[0][i] + paid[1][i] + launchPaid[i], v));
  assert.ok(bal(wc, "bs.ap").every((v) => Math.abs(v) < 1e-9));
});

test("payables roll forward: costs less payments, with each line's own lag", () => {
  const p = plan((q) => (q.workingCapital.payableLag = { delivery: 2, nonpayroll: 1, launch: 1 }));
  const ctx = before(p);
  const wc = workingCapitalSchedule(p, ctx);
  const paid = cumulative(["cf.payroll", "cf.suppliers"].reduce((s, a) => s.map((v, i) => v + sumAccount([wc], a as "cf.payroll")[i]), Array(60).fill(0) as number[]).map((v, i) => v + wc.lines.find((l) => l.id === "launch-paid")!.values[i]));
  const incurred = cumulative(costs(ctx.results));
  bal(wc, "bs.ap").forEach((v, i) => close(v, incurred[i] - paid[i], 1e-9));
  assert.ok(bal(wc, "bs.ap")[30] > 0);
  // Payroll is paid in month whatever the lags.
  const payroll = sumAccount(Object.values(ctx.results), "pl.central.payroll").map((v, i) => v + sumAccount(Object.values(ctx.results), "pl.central.burden")[i]);
  sumAccount([wc], "cf.payroll").forEach((v, i) => close(v, payroll[i]));
});

test("other working capital is funded at launch and released only on a schedule", () => {
  const p = plan();
  const ctx = before(p);
  const wc = workingCapitalSchedule(p, ctx);
  const added = cumulative(ctx.operating.map((o) => o.otherWCAdded));
  bal(wc, "bs.otherWC").forEach((v, i) => close(v, added[i]));
  const release = Array(60).fill(0) as number[];
  release[59] = added[58];
  const q = plan((x) => (x.workingCapital.otherWCRelease = { mode: "schedule", months: release }));
  const wq = workingCapitalSchedule(q, before(q));
  close(bal(wq, "bs.otherWC")[59], added[59] - added[58]);
});

test("opening receivables are collected and payables paid in month 1", () => {
  const p = plan((q) => (q.openingBalances = { ...zeroOpening, ar: 40, ap: 15, otherAssets: 5, otherLiabilities: 3, cash: 0, paidIn: 27 }));
  const wc = workingCapitalSchedule(p, before(p));
  assert.equal(wc.lines.find((l) => l.id === "opening-ar")!.values[0], 40);
  assert.equal(wc.lines.find((l) => l.id === "opening-ap")!.values[0], 15);
  assert.equal(bal(wc, "bs.otherAssets")[59], 5);
  assert.equal(bal(wc, "bs.otherLiabilities")[59], 3);
});

test("capex waits for an approved policy, then pays at purchase and depreciates from service", () => {
  const events = [{ id: "kit", label: "Equipment", month: 3, amount: 36, inServiceMonth: 5, lifeMonths: 12 }];
  const off = capexSchedule(plan((q) => (q.capex.events = events)));
  assert.equal(off.lines.length, 0);
  assert.ok(off.warnings.some((w) => w.code === "capex.no-policy"));
  const on = capexSchedule(plan((q) => (q.capex = { policyApproved: true, events })));
  const cash = on.lines.find((l) => l.account === "cf.capex")!.values;
  const dep = on.lines.find((l) => l.account === "pl.da")!.values;
  assert.equal(cash[2], 36);
  assert.equal(dep[3], 0);
  close(dep[4], 3);
  close(dep.reduce((a, b) => a + b, 0), 36);
  assert.equal(dep[16], 0);
  close(bal(on, "bs.fixedGross")[59], 36);
  close(bal(on, "bs.accumDep")[59], 36);
});

test("tax is off by default and says what is excluded", () => {
  const r = taxSchedule(plan(), before(plan()));
  assert.ok(r.lines.every((l) => l.values.every((v) => v === 0)));
  assert.ok(r.warnings.some((w) => w.code === "tax.off"));
  assert.ok(r.warnings.some((w) => w.code === "tax.unreviewed"));
});

test("tax accrues on year-to-date income after carried-forward losses, and is paid in the payment months", () => {
  const p = plan((q) => (q.tax = { enabled: true, reviewed: true, ratePct: 25, lossCarryforward: true, paymentMonths: [4] }));
  const ctx = before(p);
  const income = preTaxIncome(ctx);
  const r = taxSchedule(p, ctx);
  const provision = r.lines.find((l) => l.account === "pl.tax")!.values;
  const paid = r.lines.find((l) => l.account === "cf.tax")!.values;
  const payable = bal(r, "bs.taxPayable");
  // Payable rolls forward.
  let b = 0;
  for (let i = 0; i < 60; i++) {
    b += provision[i] - paid[i];
    close(payable[i], b);
  }
  // Annual tax equals the rate on income after losses carried forward.
  let losses = 0;
  for (let y = 0; y < 5; y++) {
    const year = income.slice(y * 12, y * 12 + 12).reduce((s, v) => s + v, 0);
    const expected = (Math.max(0, year - losses) * 25) / 100;
    close(provision.slice(y * 12, y * 12 + 12).reduce((s, v) => s + v, 0), expected, 1e-9);
    losses = Math.max(0, losses - year);
  }
  // Payments only in month 4 of each plan year.
  paid.forEach((v, i) => assert.ok(v === 0 || (i % 12) + 1 === 4, `month ${i + 1}`));
  // Without carryforward, a profitable year pays on its own income.
  const noCarry = taxSchedule(plan((q) => (q.tax = { enabled: true, reviewed: true, ratePct: 25, lossCarryforward: false, paymentMonths: [4] })), ctx);
  const nc = noCarry.lines.find((l) => l.account === "pl.tax")!.values;
  for (let y = 0; y < 5; y++) {
    const year = income.slice(y * 12, y * 12 + 12).reduce((s, v) => s + v, 0);
    close(nc.slice(y * 12, y * 12 + 12).reduce((s, v) => s + v, 0), (Math.max(0, year) * 25) / 100, 1e-9);
  }
});
