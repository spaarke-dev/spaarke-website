/**
 * BP-01 commercial mode (BP-02 FR-78, task 083). Synthetic v5 inputs only;
 * failures name the case and measure, never a value from a set.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { network as networkV5 } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { CommercialPatchError, effectiveCommercial, patchSection, splitV5Inputs } from "./commercial";
import { assertSameMode, ComparabilityError, varianceBridge, MEASURES } from "./compare";
import { calculatePlan } from "./engine";
import { aggregateProvider, commercialProvider, providerFor } from "./network";
import { seedFromV5Set } from "./seed";
import { planSensitivities } from "./sensitivities";
import { planFixture } from "./test-fixture";
import { PLAN_COMMERCIAL_ENGINE, PLAN_OPERATING_ENGINE, SECTION_KEYS, type PlanInputsV2, type PlanScenario } from "./types";
import { PlanInputError, validatePlanInputs, validateScenarios } from "./validate";

const TOL = 1e-6;
const set = (inputs: InvestorV5Inputs, presets: { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[] = []) => ({ inputs, presets, reference: undefined, defaultPreset: undefined });
const seeded = (inputs: InvestorV5Inputs = syntheticV5) => seedFromV5Set(set(inputs)).inputs as PlanInputsV2;
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= TOL * Math.max(1, Math.abs(b)), what);

test("a v5 set seeds a schema-2 plan that validates and keeps each term in one place", () => {
  const s = seedFromV5Set(
    set(syntheticV5, [
      { id: "premium-stress", label: "Premium stress", inputs: { costDecline: 1, launchDelay: 2, collectionLag: 1, costPersonnel: 1600 } },
      { id: "neutral", label: "Neutral", inputs: { priceAdjustment: 0, baseFee: 2000 } },
    ]),
  );
  const p = s.inputs as PlanInputsV2;
  assert.equal(p.schemaVersion, 2);
  assert.deepStrictEqual(validatePlanInputs(p), p, "the seeded plan validates and comes back equal");
  for (const k of SECTION_KEYS) assert.ok(!(k in p.operating.drivers), `drivers hold no section key (${k})`);
  assert.equal(p.commercial.pricing.basis, "relative");
  assert.deepStrictEqual(p.commercial.costLines.map((l) => l.id), ["personnel", "technology", "other"]);
  assert.equal(p.financing.events[0].id, "seed", "fixed-seed funding seeds a proposed seed event");
  assert.equal(p.financing.events[0].status, "proposed");
  assert.deepStrictEqual(s.scenarios.map((x) => x.id), ["base", "premium-stress", "neutral"]);
  assert.equal(validateScenarios(s.scenarios, p).length, 3, "the presets validate as scenarios");
});

test("the commercial provider reproduces the investor-v5 network, relative and catalogue", () => {
  for (const [name, a] of [
    ["relative", syntheticV5],
    ["catalogue", syntheticV5Catalogue],
    ["relative with lag and escalation", { ...syntheticV5, collectionLag: 2, feeEscalation: 3, costDecline: 4 }],
  ] as const) {
    const p = seeded(a);
    const rows = networkV5(a).rows;
    const months = commercialProvider.calculate(p).months;
    const r = calculatePlan(p, undefined, "test");
    assert.equal(r.operatingEngineVersion, PLAN_COMMERCIAL_ENGINE, `${name}: runs on the v5 engine`);
    for (let i = 0; i < 60; i++) {
      const m = months[i];
      const delivery = m.delivery.personnel + m.delivery.technology + m.delivery.other;
      close(m.revenue, rows[i].revenue, `${name}: revenue, month ${i + 1}`);
      close(delivery, rows[i].delivery, `${name}: delivery, month ${i + 1}`);
      close(m.collected, rows[i].collected, `${name}: collections, month ${i + 1}`);
      assert.equal(m.active, rows[i].live, `${name}: live firms, month ${i + 1}`);
      // The seed has no reference tables, so the plan runs the legacy aggregate central budget: EBITDA is the lab's.
      close(r.statements.months[i].values["pl.ebitda"], rows[i].ebitda, `${name}: EBITDA, month ${i + 1}`);
    }
  }
});

test("every statement check passes for commercial-mode plans across variations", () => {
  let seedN = 7;
  const rnd = () => ((seedN = (seedN * 48271) % 2147483647) / 2147483647);
  for (let n = 0; n < 200; n++) {
    const a: InvestorV5Inputs = {
      ...(n % 2 ? syntheticV5Catalogue : syntheticV5),
      priceAdjustment: Math.round(rnd() * 30 - 10),
      feeEscalation: Math.round(rnd() * 6),
      costPersonnel: 800 + rnd() * 1200,
      costDecline: Math.round(rnd() * 8),
      collectionLag: Math.floor(rnd() * 4),
      activationRamp: 1 + Math.floor(rnd() * 12),
      launchDelay: Math.floor(rnd() * 6),
      resourceFloor: rnd() < 0.3 ? 2500 : 0,
      assuranceCost: rnd() < 0.3 ? 50 : 0,
    };
    const r = calculatePlan(seeded(a), undefined, "fuzz");
    for (const c of r.checks) assert.notEqual(c.status, "fail", `variation ${n}: ${c.id}`);
  }
});

test("legacy plans keep their engine and provider", () => {
  assert.equal(providerFor(planFixture), aggregateProvider);
  assert.equal(calculatePlan(planFixture, undefined, "x").operatingEngineVersion, PLAN_OPERATING_ENGINE);
  assert.throws(() => aggregateProvider.calculate(seeded()), /commercial-mode plan/);
  assert.throws(() => commercialProvider.calculate(planFixture), /legacy-mode plan/);
});

test("comparisons, bridges and sensitivities refuse mixed engines", () => {
  const v2 = seeded();
  assert.throws(() => assertSameMode(v2, planFixture, "The reference"), ComparabilityError);
  assert.throws(() => varianceBridge(planFixture, v2, MEASURES[0]), ComparabilityError);
  const legacy = calculatePlan(planFixture, undefined, "x");
  assert.throws(() => planSensitivities(v2, undefined, legacy), ComparabilityError);
  const own = calculatePlan(v2, undefined, "x");
  const rows = planSensitivities(v2, undefined, own);
  assert.equal(rows.length, 7);
  assert.ok(rows.every((r) => r.result !== null), "every v5 case runs");
  // A bridge between two commercial-mode plans closes exactly.
  const other = structuredClone(v2);
  other.commercial.pricing.priceAdjustment += 5;
  const b = varianceBridge(v2, other, MEASURES[0]);
  close(b.steps.reduce((s, x) => s + x.delta, 0), b.total, "bridge steps add up");
});

test("scenario patches reach the section: same result as seeding the patched inputs", () => {
  const patch = { priceAdjustment: 3, costPersonnel: 1700, costDecline: 2, launchDelay: 1, seedAmount: 8000 };
  const scenario: PlanScenario = { id: "x", label: "X", kind: "custom", drivers: patch };
  const viaScenario = calculatePlan(seeded(), scenario, "s");
  const viaSeed = calculatePlan(seeded({ ...syntheticV5, ...patch }), undefined, "s");
  for (let i = 0; i < 60; i++) close(viaScenario.statements.months[i].values["pl.ebitda"], viaSeed.statements.months[i].values["pl.ebitda"], `EBITDA, month ${i + 1}`);
  const run = effectiveCommercial(seeded(), scenario);
  assert.equal(run.commercial.funding.seedAmount, 8000);
  assert.ok(run.commercial.costLines.every((l) => l.annualChange === -2), "the cost decline is every planned line's negative change");
});

test("patches that would restructure the section are refused, naming the key", () => {
  const p = seeded();
  // Catalog amounts are ignored in the relative basis, as the investor lab ignores them.
  assert.deepStrictEqual(patchSection(p.commercial, { baseFee: 1 }), p.commercial);
  for (const key of ["pricingBasis", "baseBilling", "dedicatedLoadedCost"] as const) {
    assert.throws(() => patchSection(p.commercial, { [key]: 1 }), (e: unknown) => e instanceof CommercialPatchError && e.key === key, key);
  }
  const cat = seeded(syntheticV5Catalogue);
  assert.equal(patchSection(cat.commercial, { optionFees: 200 }).components.find((c) => c.kind === "option")?.annual, 200);
  assert.throws(() => validateScenarios([{ id: "base", label: "B", kind: "base", drivers: {} }, { id: "y", label: "Y", kind: "custom", drivers: { discount: 5 } }], p), /not an assumption/);
  assert.throws(() => validateScenarios([{ id: "base", label: "B", kind: "base", drivers: {} }, { id: "y", label: "Y", kind: "custom", drivers: { pricingBasis: 1 } }], p), /drivers\.pricingBasis/);
});

test("validation refuses what a commercial-mode plan cannot hold", () => {
  const refused = (mutate: (p: PlanInputsV2 & Record<string, unknown>) => void, path: RegExp) => {
    const p = structuredClone(seeded()) as PlanInputsV2 & Record<string, unknown>;
    mutate(p);
    assert.throws(() => validatePlanInputs(p), (e: unknown) => e instanceof PlanInputError && path.test(e.path), String(path));
  };
  refused((p) => p.commercial.components.push({ ...p.commercial.components[0] }), /^commercial$/);
  refused((p) => p.commercial.costLines.push({ ...p.commercial.costLines[0] }), /^commercial$/);
  refused((p) => ((p.commercial.costLines[0] as unknown as Record<string, unknown>).inFee = true), /costLines\[0\]\.inFee$/);
  refused((p) => (p.operating.cohortOverrides = [{ cohort: 1, fee: 10 } as never]), /cohortOverrides\[0\]\.fee$/);
  refused((p) => ((p.operating as unknown as Record<string, unknown>).deliverySplit = { personnel: 100, technology: 0, other: 0 }), /deliverySplit$/);
  refused((p) => (p.operating.cohortOverrides = [{ cohort: 999 }]), /^operating\.cohortOverrides$/);
  refused((p) => (p.commercial.funding.seedMonth = 61), /seedMonth$/);
  refused((p) => ((p.operating.drivers as unknown as Record<string, number>).discount = 5, delete (p.operating.drivers as Partial<Record<string, number>>).smallCost), /smallCost$/);
  // A legacy plan may not carry a commercial section.
  const legacy = structuredClone(planFixture) as unknown as Record<string, unknown>;
  legacy.commercial = splitV5Inputs(syntheticV5).commercial;
  assert.throws(() => validatePlanInputs(legacy), (e: unknown) => e instanceof PlanInputError && e.path === "commercial");
});

test("a commercial-mode cohort may change its timing only", () => {
  const p = seeded();
  p.operating.cohortOverrides = [{ cohort: 1, stopMonth: 30, activationRamp: 2 }];
  const v = validatePlanInputs(p) as PlanInputsV2;
  const r = calculatePlan(v, undefined, "x");
  assert.ok(r.operating[40].active < calculatePlan(seeded(), undefined, "x").operating[40].active, "the stopped cohort leaves");
  for (const c of r.checks) assert.notEqual(c.status, "fail", c.id);
});
