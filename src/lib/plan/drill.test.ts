/**
 * Statement drill-down (task 053): every statement line is either the sum
 * of the schedule lines the drill-down lists, or computed from other lines.
 * Synthetic fixture only, with every feature switched on.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { displayValue, drillDown, unconfirmedLines } from "./drill";
import { buildStatements, runSchedules } from "./statements";
import { planFixture } from "./test-fixture";
import { ACCOUNTS, type AccountId, type PlanInputs } from "./types";
import { validatePlanInputs } from "./validate";

function rich(): PlanInputs {
  const p = structuredClone(planFixture);
  p.openingBalances = { cash: 400, ar: 30, otherWC: 0, fixedGross: 120, accumDep: 20, otherAssets: 10, ap: 25, taxPayable: 5, interestPayable: 2, debt: 50, otherLiabilities: 8, paidIn: 600, retained: -150 };
  p.capex = { policyApproved: true, events: [{ id: "cx", label: "Platform build", month: 6, amount: 240, inServiceMonth: 9, lifeMonths: 36 }] };
  p.tax = { enabled: true, reviewed: true, ratePct: 21, lossCarryforward: true, paymentMonths: [4, 10] };
  p.financing.events.push({ id: "loan", label: "Term loan", month: 12, instrument: "debt", proceeds: 300, issuanceCosts: 6, status: "committed", included: true, ratePct: 9, interestLag: 1, repayments: [{ month: 40, amount: 100 }] });
  p.financing.distributions = [{ month: 55, amount: 20 }];
  p.policies.issuanceCosts = "expense";
  p.centralBudget.mode = "detailed";
  return validatePlanInputs(p);
}

test("every posted line is the sum of the schedule lines behind it, and every other line names its parts", () => {
  const p = rich();
  const run = runSchedules(p);
  const st = buildStatements(p, run.results);
  let posted = 0;
  for (const a of ACCOUNTS) {
    const id = a.id as AccountId;
    const d = drillDown(run, id);
    if (d.kind === "computed") {
      assert.ok(d.parts.length > 0, id);
      for (const part of d.parts) assert.ok(ACCOUNTS.some((x) => x.id === part), `${id} -> ${part}`);
      continue;
    }
    const shown = st.accounts[id].map((v) => displayValue(id, v));
    const sum = shown.map((_, i) => d.lines.reduce((s, l) => s + l.values[i], 0));
    sum.forEach((v, i) => assert.ok(Math.abs(v - shown[i]) < 1e-6, `${id} month ${i + 1}: ${v} vs ${shown[i]}`));
    if (shown.some((v) => v !== 0)) {
      posted++;
      assert.ok(d.lines.length > 0, `${id} has values but no lines`);
    }
  }
  assert.ok(posted >= 25, `only ${posted} posted lines had values`);
});

test("cash and retained earnings are never posted by a schedule", () => {
  const run = runSchedules(rich());
  assert.equal(drillDown(run, "bs.cash").kind, "computed");
  assert.equal(drillDown(run, "bs.retained").kind, "computed");
});

test("P&L costs show as deductions; cash flow and balances keep their stored sign", () => {
  assert.equal(displayValue("pl.da", 5), -5);
  assert.equal(displayValue("pl.revenue.external", 5), 5);
  assert.equal(displayValue("cf.capex", -5), -5);
  assert.equal(displayValue("bs.accumDep", -5), -5);
});

test("unconfirmed D&A, interest and tax are marked, and net income with them", () => {
  const marked = unconfirmedLines(planFixture).map((u) => u.account);
  assert.ok(marked.includes("pl.da") && marked.includes("pl.tax") && marked.includes("pl.netIncome"));
  assert.deepEqual(unconfirmedLines(rich()).map((u) => u.account), ["pl.interest", "pl.netIncome"], "opening debt has no terms");
  const confirmed = rich();
  confirmed.openingBalances = { ...confirmed.openingBalances!, debt: 0, paidIn: confirmed.openingBalances!.paidIn + 50 };
  assert.deepEqual(unconfirmedLines(confirmed), []);
  const proposed = structuredClone(confirmed);
  proposed.financing.events[1].status = "proposed";
  assert.deepEqual(unconfirmedLines(proposed).map((u) => u.account), ["pl.interest", "pl.netIncome"]);
});
