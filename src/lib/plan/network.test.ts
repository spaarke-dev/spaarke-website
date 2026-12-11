import { test } from "node:test";
import assert from "node:assert/strict";
import { launchSchedule, network } from "@/lib/scenario/investor";
import { aggregateProvider } from "./network";
import { planFixture } from "./test-fixture";
import { emptySeries, type PlanInputs } from "./types";

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);
const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
const sumLines = (r: ReturnType<typeof aggregateProvider.calculate>, account: string) =>
  emptySeries().map((_, i) => r.schedule.lines.filter((l) => l.account === account).reduce((s, l) => s + l.values[i], 0));

test("with no overrides, revenue, delivery and launch expense equal network()", () => {
  const r = aggregateProvider.calculate(plan());
  const n = network(planFixture.operating.drivers);
  r.months.forEach((m, i) => {
    assert.equal(m.revenue, n.rows[i].revenue);
    close(m.delivery.personnel + m.delivery.technology + m.delivery.other, n.rows[i].delivery);
    close(m.launchExpense.setup + m.launchExpense.transition + m.launchExpense.migration, n.rows[i].launchExpense);
    close(m.collected, n.rows[i].receipts);
    assert.equal(m.active, n.rows[i].live);
    assert.equal(m.launched, n.rows[i].launches);
    assert.equal(m.activatedFees, n.rows[i].exitFees);
    assert.equal(m.contractedFees, n.rows[i].contractedFees);
  });
  const ar = r.schedule.balances.find((b) => b.account === "bs.ar")!;
  ar.values.forEach((v, i) => close(v, n.rows[i].ar));
});

test("lines post to the right accounts and split as the plan says", () => {
  const r = aggregateProvider.calculate(plan());
  const rev = sumLines(r, "pl.revenue.external");
  const personnel = sumLines(r, "pl.delivery.personnel");
  const delivery = r.months.map((m) => m.delivery.personnel + m.delivery.technology + m.delivery.other);
  r.months.forEach((m, i) => {
    assert.equal(rev[i], m.revenue);
    close(personnel[i], (delivery[i] * planFixture.operating.deliverySplit.personnel) / 100);
  });
  assert.ok(r.schedule.lines.every((l) => l.values.length === 60 && l.dims?.group === "delivery"));
});

test("recognized and collected revenue differ by the collection lag", () => {
  const r = aggregateProvider.calculate(plan((p) => (p.operating.drivers.collectionLag = 2)));
  for (let i = 2; i < 60; i++) close(r.months[i].collected, r.months[i - 2].revenue);
  assert.equal(r.months[0].collected, 0);
  const ar = r.schedule.balances[0].values;
  close(ar[59], r.months[58].revenue + r.months[59].revenue);
});

test("moving a launch moves its revenue and collections", () => {
  const at = (month: number) => aggregateProvider.calculate(plan((p) => (p.operating.launches = { mode: "monthly", months: [month] })));
  const base = at(5);
  const moved = at(11);
  for (let i = 0; i + 6 < 60; i++) {
    assert.equal(moved.months[i + 6].revenue, base.months[i].revenue);
    assert.equal(moved.months[i + 6].collected, base.months[i].collected);
  }
  for (let i = 0; i < 10; i++) assert.equal(moved.months[i].revenue, 0);
});

test("a cohort override changes that cohort only, and a stop month ends it", () => {
  const p = plan((q) => {
    q.operating.launches = { mode: "monthly", months: [1, 30] };
    q.operating.cohortOverrides = [{ cohort: 1, stopMonth: 24 }];
  });
  const r = aggregateProvider.calculate(p);
  assert.ok(r.months[23].revenue > 0);
  assert.equal(r.months[24].revenue, 0);
  assert.equal(r.months[24].active, 0);
  assert.equal(r.months[29].active, 1);
  assert.ok(!r.schedule.warnings.some((w) => w.code === "network.no-churn"));
  const none = aggregateProvider.calculate(plan());
  assert.ok(none.schedule.warnings.some((w) => w.code === "network.no-churn"));
});

test("full scope counts only activated cohorts; signed value only when given", () => {
  const r = aggregateProvider.calculate(plan((q) => {
    q.operating.drivers.activationRamp = 3;
    q.operating.launches = { mode: "monthly", months: [1] };
  }));
  assert.deepStrictEqual(r.months.slice(0, 4).map((m) => m.fullScope), [0, 0, 1, 1]);
  assert.equal(r.months[0].signedValue, undefined);
  const s = aggregateProvider.calculate(plan((q) => (q.operating.signedValue = emptySeries().map((_, i) => i))));
  assert.equal(s.months[5].signedValue, 5);
});

test("a scenario patch runs on the same kernel", () => {
  const base = aggregateProvider.calculate(plan());
  const delayed = aggregateProvider.calculate(plan(), { id: "d", label: "Delay", kind: "downside", drivers: { launchDelay: 6 } });
  const first = launchSchedule(planFixture.operating.drivers)[0];
  assert.ok(base.months[first - 1].revenue > 0);
  assert.equal(delayed.months[first - 1].revenue, 0);
});

test("launches past month 60 are flagged, bad overrides refused", () => {
  const r = aggregateProvider.calculate(plan((q) => (q.operating.launches = { mode: "monthly", months: [10, 70] })));
  assert.ok(r.schedule.warnings.some((w) => w.code === "network.launch-beyond-horizon"));
  assert.throws(() => aggregateProvider.calculate(plan((q) => (q.operating.cohortOverrides = [{ cohort: 999 }]))), /Network schedule: No cohort/);
});
