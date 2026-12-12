/**
 * The productivity ledger (BP-02 FR-80, task 091): released hours,
 * allocation once, cash only from removed spend, avoided hiring kept out of
 * current spend. Synthetic values only; failures name the case.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, available, cashSavings, humanEquivalent, ledgerHours, LedgerError, modeledCost, workflowLedger, claimableSavings } from "./productivity";
import { workflow } from "../investor";
import { fixture } from "../test-fixture";

const near = (a: number | null, b: number, what: string) => assert.ok(a !== null && Math.abs(a - b) < 1e-9, what);

test("released hours are baseline less actual, with review, rework and exceptions in actual", () => {
  const h = ledgerHours([{ id: "intake", volume: 600, baselineMinutes: 10, actualMinutes: 4 }]);
  near(h.baseline, 100, "baseline hours");
  near(h.actual, 40, "actual hours");
  near(h.released, 60, "released hours");
  const support = ledgerHours([{ id: "intake", volume: 600, baselineMinutes: 10, actualMinutes: 4, reworkMinutes: 1, exceptionMinutes: 1 }]);
  near(support.released, 40, "rework and exception support reduce what is released");
  near(ledgerHours([{ id: "x", volume: 60, baselineMinutes: 2, actualMinutes: 5 }]).released, 0, "never negative");
  near(ledgerHours([{ id: "a", volume: 60, baselineMinutes: 2, actualMinutes: 1 }, { id: "b", volume: 120, baselineMinutes: 3, actualMinutes: 1 }]).released, 5, "lines add up");
});

test("released hours are allocated once, and over-allocation is refused", () => {
  const a = allocate(50, { redeployed: 20, monetized: 30 });
  assert.equal(available(a), 0, "nothing left for retirement");
  assert.throws(() => allocate(50, { redeployed: 20, monetized: 30, retired: 5 }), (e: unknown) => e instanceof LedgerError && /retired hours exceed/.test(e.message));
  assert.throws(() => allocate(50, { avoidedHiring: 51 }), /avoidedHiring hours exceed/);
  assert.throws(() => allocate(50, { redeployed: -1 }), /Invalid redeployed hours/);
  const b = allocate(50, { redeployed: 10, avoidedHiring: 15, retired: 5 });
  assert.equal(b.unallocated, 20);
  assert.equal(b.redeployed + b.monetized + b.avoidedHiring + b.retired + b.unallocated, b.released, "every hour once");
});

test("cash comes only from removed spend, net of incremental cost; avoided hiring stays out of it", () => {
  const none = cashSavings({ removedSpend: 0, incrementalRecurring: 0, oneTime: 0, avoidedHiring: 0, basis: "projected" });
  assert.equal(none.net, 0, "no spend removed, no cash, whatever the hours");
  const s = cashSavings({ removedSpend: 30, incrementalRecurring: 8, oneTime: 5, avoidedHiring: 12, basis: "realized" });
  assert.equal(s.recurring, 22, "removed spend less incremental recurring cost");
  assert.equal(s.oneTime, 5, "one-time cost reported separately");
  assert.equal(s.net, 17);
  assert.equal(s.avoidedForecastIncrement, 12, "avoided hiring lowers the forecast increment");
  const without = cashSavings({ removedSpend: 30, incrementalRecurring: 8, oneTime: 5, avoidedHiring: 0, basis: "realized" });
  assert.equal(s.net, without.net, "avoided hiring never reduces current spend");
  assert.throws(() => cashSavings({ removedSpend: 1, incrementalRecurring: 0, oneTime: 0, avoidedHiring: 0, basis: "hoped" as never }), /projected or realized/);
});

test("the human equivalent and the modeled cost reduction are analysis, apart from cash", () => {
  near(humanEquivalent(850, 1700), 0.5, "released hours over a year's productive hours");
  near(humanEquivalent(425, 1700, 6), 0.5, "periods match: six months against half a year");
  assert.throws(() => humanEquivalent(10, 0), /productive hours/);
  const m = modeledCost(200, 70, 30);
  assert.equal(m.allocated, 100);
  near(m.reductionPercent, 50, "modeled reduction");
  assert.equal(m.cash, false, "modeled, never cash");
  assert.equal(modeledCost(0, 1, 1).reductionPercent, null, "undefined without a baseline");
});

test("the workflow ledger: hours allocated once, cash only from removed spend (task 092)", () => {
  const l = workflowLedger(fixture);
  const w = workflow(fixture);
  near(l.hours.released, w.hours, "released hours match the workflow view");
  near(l.allocation.retired + l.allocation.unallocated, l.hours.released, "every released hour once");
  near(l.allocation.retired, (l.hours.released * fixture.realization) / 100, "retired hours are the removed share");
  near(l.modeled.reductionPercent, w.reduction ?? Number.NaN, "modeled reduction matches");
  near(l.cash.net, w.realized, "cash matches the realized savings when labor saving is positive");
  assert.equal(l.cash.basis, "projected");
  assert.equal(workflowLedger({ ...fixture, realization: 0 }).cash.net, -(fixture.workflowVolume * fixture.techPerUnit) / 1000, "no spend removed: only the technology cost");
});

test("a breach withholds a savings claim, and only a claim (task 093)", () => {
  const c = cashSavings({ removedSpend: 30, incrementalRecurring: 8, oneTime: 5, avoidedHiring: 0, basis: "projected" });
  const w = claimableSavings(c, true);
  assert.deepEqual([w.net, w.recurring, w.withheld], [0, 0, true]);
  assert.deepEqual([claimableSavings(c, false).net, claimableSavings(c, false).withheld], [17, false]);
  const loss = cashSavings({ removedSpend: 0, incrementalRecurring: 8, oneTime: 0, avoidedHiring: 0, basis: "projected" });
  assert.equal(claimableSavings(loss, true).withheld, false, "a net cost is not a claim to withhold");
});
