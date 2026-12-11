import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { debtSchedule, financingSchedule } from "./financing";
import { sumAccount } from "./lines";
import { planFixture } from "./test-fixture";
import { ACCOUNTS, type FundingEvent, type PlanInputs, type ScheduleResult } from "./types";

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);
const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
const bal = (r: ScheduleResult, account: string) => r.balances.find((b) => b.account === account)!.values;
const loan = (x: Partial<FundingEvent> = {}): FundingEvent => ({ id: "loan", label: "Loan", month: 3, instrument: "debt", proceeds: 120, issuanceCosts: 0, status: "committed", included: true, ratePct: 12, repayments: [], interestLag: 0, ...x });

test("only included events enter cash and equity", () => {
  const off = financingSchedule(plan((p) => (p.financing.events[0].included = false)));
  for (const l of off.lines) assert.ok(l.values.every((v) => v === 0), l.id);
  assert.ok(bal(off, "bs.paidIn").every((v) => v === 0));
  assert.ok(off.warnings.some((w) => w.code === "financing.excluded"));
  const on = financingSchedule(plan());
  assert.equal(sumAccount([on], "cf.equity")[0], 1000);
  assert.ok(on.warnings.some((w) => w.code === "financing.proposed"));
});

test("issuance costs reduce paid-in capital by default, or are expensed by policy", () => {
  const reduce = financingSchedule(plan());
  assert.equal(bal(reduce, "bs.paidIn")[0], 990);
  assert.equal(sumAccount([reduce], "cf.issuanceCosts")[0], 10);
  assert.equal(sumAccount([reduce], "pl.issuance")[0], 0);
  const expense = financingSchedule(plan((p) => (p.policies.issuanceCosts = "expense")));
  assert.equal(bal(expense, "bs.paidIn")[0], 1000);
  assert.equal(sumAccount([expense], "pl.issuance")[0], 10);
  assert.equal(sumAccount([expense], "cf.issuanceCosts")[0], 10);
});

test("debt: interest on last month's balance, paid after its lag; repayments capped at the balance", () => {
  const d = debtSchedule(loan({ repayments: [{ month: 6, amount: 60 }, { month: 9, amount: 100 }], interestLag: 2 }));
  assert.equal(d.draw[2], 120);
  assert.equal(d.accrued[2], 0);
  close(d.accrued[3], 1.2);
  assert.equal(d.repaid[5], 60);
  close(d.accrued[6], 0.6);
  assert.equal(d.repaid[8], 60);
  assert.ok(d.capped);
  assert.equal(d.balance[59], 0);
  assert.ok(d.balance.every((v) => v >= 0));
  close(d.paid[5], d.accrued[3]);
  const total = (s: number[]) => s.reduce((a, b) => a + b, 0);
  close(total(d.repaid), 120);
});

test("the financing schedule posts debt, interest, fees and balances", () => {
  const r = financingSchedule(plan((p) => {
    p.financing.events = [loan({ issuanceCosts: 2, repayments: [{ month: 15, amount: 120 }], interestLag: 1 })];
  }));
  assert.equal(sumAccount([r], "cf.debtDraw")[2], 120);
  assert.equal(sumAccount([r], "cf.debtRepay")[14], 120);
  assert.equal(bal(r, "bs.debt")[13], 120);
  assert.equal(bal(r, "bs.debt")[14], 0);
  // Fees are expensed as debt fees and paid in financing.
  assert.equal(sumAccount([r], "pl.interest")[2], 2);
  assert.equal(sumAccount([r], "cf.issuanceCosts")[2], 2);
  // Accrued interest is expense less payments to date.
  const pl = sumAccount([r], "pl.interest");
  const paid = sumAccount([r], "cf.interest");
  let acc = 0;
  bal(r, "bs.interestPayable").forEach((v, i) => {
    acc += (i === 2 ? pl[i] - 2 : pl[i]) - paid[i];
    close(v, acc);
  });
  assert.ok(bal(r, "bs.interestPayable")[3] > 0);
  assert.ok(bal(r, "bs.paidIn").every((v) => v === 0));
});

test("distributions, openings and the horizon", () => {
  const r = financingSchedule(plan((p) => {
    p.financing.distributions = [{ month: 30, amount: 5 }];
    p.openingBalances = { cash: 0, ar: 0, otherWC: 0, fixedGross: 0, accumDep: 0, otherAssets: 0, ap: 0, taxPayable: 0, interestPayable: 4, debt: 50, otherLiabilities: 0, paidIn: 100, retained: -154 };
    p.financing.events.push({ ...p.financing.events[0], id: "late", month: 70 });
  }));
  assert.equal(sumAccount([r], "cf.distributions")[29], 5);
  assert.equal(sumAccount([r], "cf.interest")[0], 4);
  assert.equal(bal(r, "bs.debt")[59], 50);
  assert.equal(bal(r, "bs.paidIn")[0], 1090);
  for (const code of ["financing.opening-debt", "financing.beyond-horizon"]) assert.ok(r.warnings.some((w) => w.code === code), code);
});

test("no overdraft or plug account exists", () => {
  assert.ok(ACCOUNTS.every((a) => !/overdraft|plug|revolver|balancing/i.test(`${a.id} ${a.label}`)));
});

test("the dilution calculator is unchanged by this phase", () => {
  const file = "src/lib/scenario/investor-dilution.ts";
  readFileSync(file);
  let diff = "";
  try {
    diff = execFileSync("git", ["diff", "--stat", "origin/main", "--", file], { encoding: "utf8" });
  } catch {
    return; // no git available: nothing to compare
  }
  assert.equal(diff.trim(), "");
});
