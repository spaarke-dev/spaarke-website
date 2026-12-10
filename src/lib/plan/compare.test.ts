/**
 * Compare (task 055): differences are recomputed figures, the bridge adds
 * up to the total difference, and saved versions from another engine are
 * refused. Synthetic fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePlan } from "./engine";
import { assertCurrentEngine, ComparabilityError, effectiveInputs, headlines, MEASURES, varianceBridge } from "./compare";
import { planFixture } from "./test-fixture";
import { PLAN_ENGINE_VERSION, PLAN_OPERATING_ENGINE, type PlanInputs } from "./types";

function changed(): PlanInputs {
  const p = structuredClone(planFixture);
  p.operating.drivers.launchDelay += 3;
  p.operating.drivers.discount += 4;
  p.centralBudget.unallocatedGrowth += 5;
  p.operating.drivers.direct1 *= 1.2;
  p.workingCapital.payableLag.nonpayroll = 2;
  p.tax = { ...p.tax, enabled: true, reviewed: true, paymentMonths: [4] };
  p.reserve = { kind: "percent-of-peak", pct: 25 };
  return p;
}

test("headline differences are this plan less the compared one, from recomputed results", () => {
  const a = calculatePlan(changed(), undefined, "a");
  const b = calculatePlan(planFixture, undefined, "b");
  for (const h of headlines(a, b)) {
    const m = MEASURES.find((x) => x.id === h.id)!;
    assert.equal(h.plan, m.value(a));
    assert.equal(h.compared, m.value(b));
    assert.equal(h.difference, m.value(a) - m.value(b));
  }
});

test("the bridge adds up to the total difference for every measure", () => {
  for (const m of MEASURES) {
    const br = varianceBridge(planFixture, changed(), m);
    const total = br.steps.reduce((s, x) => s + x.delta, 0);
    assert.ok(Math.abs(total - br.total) < 1e-6, `${m.id}: ${total} vs ${br.total}`);
    assert.ok(Math.abs(br.end - m.value(calculatePlan(changed(), undefined, "x"))) < 1e-9, m.id);
  }
});

test("each change lands in its own group", () => {
  const p = structuredClone(planFixture);
  p.operating.drivers.launchDelay += 3;
  const br = varianceBridge(planFixture, p, MEASURES.find((m) => m.id === "ebitdaTotal")!);
  assert.notEqual(br.steps.find((s) => s.label === "Launch timing")!.delta, 0);
  for (const s of br.steps) if (s.label !== "Launch timing") assert.ok(Math.abs(s.delta) < 1e-9, s.label);
});

test("a scenario compares as its effective inputs", () => {
  const scenario = { id: "down", label: "Downside", kind: "downside" as const, drivers: { launchDelay: planFixture.operating.drivers.launchDelay + 6 } };
  const viaScenario = calculatePlan(planFixture, scenario, "s");
  const viaInputs = calculatePlan(effectiveInputs(planFixture, scenario), undefined, "s");
  assert.deepEqual(viaInputs.funding, viaScenario.funding);
});

test("a version saved on another engine is refused with a plain reason", () => {
  assert.doesNotThrow(() => assertCurrentEngine({ engineVersion: PLAN_ENGINE_VERSION, operatingEngineVersion: PLAN_OPERATING_ENGINE }, "Version 1"));
  assert.throws(() => assertCurrentEngine({ engineVersion: "plan-v0", operatingEngineVersion: PLAN_OPERATING_ENGINE }, "Version 1"), (e: Error) => e instanceof ComparabilityError && /another engine version/.test(e.message));
});
