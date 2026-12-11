import { test } from "node:test";
import assert from "node:assert/strict";
import { network, sensitivities } from "@/lib/scenario/investor";
import { fixture } from "@/lib/scenario/test-fixture";
import { calculatePlan } from "./engine";
import { seedFromSet } from "./seed";
import { assertComparable, ComparabilityError, planSensitivities } from "./sensitivities";
import { planFixture } from "./test-fixture";
import { PLAN_ENGINE_VERSION, type PlanInputs, type PlanResult } from "./types";

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);
const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
const seeded = (mutate?: (p: PlanInputs) => void) => {
  const p = seedFromSet({ inputs: fixture }).inputs;
  mutate?.(p);
  return p;
};
const run = (p: PlanInputs) => calculatePlan(p, undefined, "h");

test("on the legacy inputs, the measures are the legacy funding figures", () => {
  const f = run(seeded()).funding;
  const n = network(fixture);
  f.preFinancingCumulative.forEach((v, i) => close(v, n.rows[i].cumulative, 1e-9));
  close(f.requirement24, n.raise);
  close(f.requirement60, n.raise60);
  close(f.peakDeficit, n.peak60);
  close(f.reserveTarget, (n.peak60 * fixture.reserve) / 100);
  assert.equal(f.troughMonth, n.troughMonth);
  close(f.troughCash, n.raise + Math.min(...n.rows.map((r) => r.cumulative)));
  f.cashAfterFunding.forEach((v, i) => close(v, n.raise + n.rows[i].cumulative, 1e-9));
});

test("restore amounts are what the funding schedule lacks, and first breach is the first negative month", () => {
  const unfunded = run(seeded((p) => (p.financing.events = []))).funding;
  const low = Math.min(...unfunded.cashAfterFunding);
  close(unfunded.troughCash, low);
  close(unfunded.restoreZero, -low);
  close(unfunded.restoreReserve, unfunded.reserveTarget - low);
  assert.equal(unfunded.firstBreachMonth, unfunded.cashAfterFunding.findIndex((v) => v < 0) + 1);
  const rich = run(seeded((p) => (p.financing.events[0].proceeds *= 10))).funding;
  assert.equal(rich.firstBreachMonth, null);
  assert.equal(rich.restoreZero, 0);
  assert.equal(rich.restoreReserve, 0);
});

test("a fixed reserve and opening cash enter the requirements once", () => {
  const pct = run(seeded()).funding;
  const fixed = run(seeded((p) => (p.reserve = { kind: "fixed", amount: 250 }))).funding;
  assert.equal(fixed.reserveTarget, 250);
  close(fixed.requirement24, Math.max(0, -Math.min(...pct.preFinancingCumulative.slice(0, 24))) + 250);
  const open = { cash: 400, ar: 0, otherWC: 0, fixedGross: 0, accumDep: 0, otherAssets: 0, ap: 0, taxPayable: 0, interestPayable: 0, debt: 0, otherLiabilities: 0, paidIn: 400, retained: 0 };
  const withCash = run(seeded((p) => (p.openingBalances = open))).funding;
  close(withCash.requirement24, pct.requirement24 - 400);
  close(withCash.requirement60, pct.requirement60 - 400);
  withCash.preFinancingCumulative.forEach((v, i) => close(v, pct.preFinancingCumulative[i], 1e-9));
});

test("debt interest stays out of the pre-financing cash", () => {
  const base = run(plan());
  const debt = run(plan((p) => p.financing.events.push({ id: "loan", label: "Loan", month: 2, instrument: "debt", proceeds: 500, issuanceCosts: 0, status: "committed", included: true, ratePct: 10, repayments: [], interestLag: 0 })));
  debt.funding.preFinancingCumulative.forEach((v, i) => close(v, base.funding.preFinancingCumulative[i], 1e-9));
  assert.ok(debt.funding.cashAfterFunding[30] > base.funding.cashAfterFunding[30]);
});

test("moving a funding event later moves the first breach earlier; moving launches later moves the trough later", () => {
  const early = run(seeded((p) => (p.financing.events[0].proceeds = 300))).funding;
  const late = run(seeded((p) => ((p.financing.events[0].proceeds = 300), (p.financing.events[0].month = 20)))).funding;
  assert.ok(early.firstBreachMonth !== null && late.firstBreachMonth !== null);
  assert.ok(late.firstBreachMonth! < early.firstBreachMonth!);
  close(late.requirement24, early.requirement24);
  const delayed = calculatePlan(seeded(), { id: "d", label: "Delay", kind: "downside", drivers: { launchDelay: 6 } }, "h").funding;
  const base = run(seeded()).funding;
  assert.ok(delayed.troughMonth > base.troughMonth);
  assert.ok(delayed.requirement60 > base.requirement60);
});

test("first sustained positive operating cash flow, or none", () => {
  const r = run(plan());
  const cfo = r.statements.months.map((m) => m.values["cf.operating"]);
  const m = r.funding.sustainedPositiveCfoMonth!;
  assert.ok(m > 1);
  assert.ok(cfo.slice(m - 1).every((v) => v > 0));
  assert.ok(cfo[m - 2] <= 0);
  const none = run(plan((p) => (p.operating.launches = { mode: "monthly", months: [] })));
  assert.equal(none.funding.sustainedPositiveCfoMonth, null);
  assert.ok(none.warnings.some((w) => w.code === "funding.no-positive-cfo"));
});

test("the historical estimate is a comparison only", () => {
  const r = run(seeded((p) => (p.legacyEstimate = 123)));
  assert.equal(r.funding.legacyEstimate, 123);
  assert.ok(r.warnings.some((w) => w.code === "funding.legacy-estimate"));
  assert.notEqual(r.funding.requirement24, 123);
  assert.equal(run(plan()).funding.legacyEstimate, null);
});

test("the result is one immutable object on the current engine", () => {
  const r = calculatePlan(plan(), { id: "base", label: "Base", kind: "base", drivers: {} }, "abc");
  assert.equal(r.engineVersion, PLAN_ENGINE_VERSION);
  assert.equal(r.inputHash, "abc");
  assert.equal(r.scenarioId, "base");
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.funding.cashAfterFunding) && Object.isFrozen(r.statements.months[0].values));
  assert.equal(r.checks.filter((c) => c.status === "fail").length, 0);
});

test("sensitivities are full recomputes, as deltas from the selected plan; legacy mode matches the investor lab", () => {
  const p = seeded((q) => (q.centralBudget.mode = "legacy-aggregate"));
  const base = run(p);
  const s = planSensitivities(p, undefined, base);
  const legacy = sensitivities(fixture);
  assert.equal(s.length, legacy.length);
  s.forEach((x, i) => {
    assert.equal(x.label, legacy[i].label);
    close(x.result!.delta24, legacy[i].delta, 1e-9);
    close(x.result!.requirement60, legacy[i].raise60, 1e-9);
    close(x.result!.delta60, x.result!.requirement60 - base.funding.requirement60);
  });
});

test("in the detailed budget the central case raises positions, and says so", () => {
  const p = plan();
  const s = planSensitivities(p, undefined, run(p));
  const c = s.find((x) => x.label.startsWith("Central direct"))!;
  assert.ok(c.note && c.result!.delta24 >= 0);
  assert.ok(c.result!.delta60 > 0);
});

test("sensitivities and comparisons refuse other engine versions", () => {
  const base = run(plan());
  const old = { ...base, operatingEngineVersion: "investor-v3" } as PlanResult;
  assert.throws(() => planSensitivities(plan(), undefined, old), ComparabilityError);
  assert.throws(() => assertComparable([base, { engineVersion: "plan-v0" as typeof PLAN_ENGINE_VERSION, operatingEngineVersion: base.operatingEngineVersion }]), ComparabilityError);
  assertComparable([base, base]);
});
