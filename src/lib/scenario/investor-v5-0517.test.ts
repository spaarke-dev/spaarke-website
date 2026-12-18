/**
 * Engine 05.17 (Builder Step 2, member value): growth in operating demand.
 * Member side only. Synthetic figures only: none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs, InvestorV5Numbers } from "./commercial/types";
import { V5_0517_DEFAULTS, V5_0517_KEYS } from "./commercial/types";
import { GROWTH_CURVE, calculate, growthPoint, levers, network, upgradeTo0517, validate } from "./investor-v5";
import { builderFields } from "./builder";
import { ENGINE_RELEASES } from "./versions";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

/** Synthetic levers (not Spaarke's figures): 15% savings, 5% premium, so F = 0.9 B in Year 1. */
const LEVERS: Partial<InvestorV5Numbers> = {
  leverMode: 1,
  operatingSavings: 15,
  capabilityPremium: 5,
  capabilityCostShare: 40,
  transformationReduction: 30,
  transformationMonths: 10,
  feeEscalation: 0,
  assuranceCost: 0,
  variableShareBaseline: 60,
  variableShareMlo: 25,
  // Release 05.24: the fee line grows by the pass-through, which the upgrade sets to variableShareMlo for a record of this era.
  growthPassThrough: 25,
};
const A: InvestorV5Inputs = { ...syntheticV5, ...LEVERS, demandGrowth: 40 };
const B = syntheticV5.comparableBaseline;
const F = B * (1 - 0.15 + 0.05);

test("05.17 upgrade: a record without demandGrowth gets 0", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.24");
  const old = Object.fromEntries(Object.entries(A).filter(([k]) => !(V5_0517_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0517(old) as InvestorV5Inputs;
  for (const k of V5_0517_KEYS) assert.equal(up[k], V5_0517_DEFAULTS[k], k);
});

test("05.17: conventional = B x (1 + v x g), MLO = F x (1 + m x g), from the Year 1 B and F", () => {
  const g = levers(A)!.growth;
  close(g.baseline, B);
  close(g.fee, F);
  close(g.fee, levers(A)!.inception.fee);
  close(g.atGrowth.conventional, B * (1 + 0.6 * 0.4));
  close(g.atGrowth.mlo, F * (1 + 0.25 * 0.4));
  close(g.atGrowth.gap, B * (1 + 0.6 * 0.4) - F * (1 + 0.25 * 0.4));
  assert.deepEqual(g.curve.map((p) => p.growth), [...GROWTH_CURVE]);
  for (const p of g.curve) assert.deepEqual(p, growthPoint(B, F, 60, 25, p.growth));
  close(g.curve[0].gap, B - F);
});

test("05.17: a negative gap is shown as it is", () => {
  const p = growthPoint(100, 110, 0, 50, 100);
  close(p.gap, 100 - 165);
  assert.ok(p.gap < 0);
});

test("05.17: member side only, demand growth never moves Spaarke's revenue, cost, network or capital", () => {
  const zero = { ...A, demandGrowth: 0 };
  const r0 = calculate(zero), r1 = calculate(A);
  assert.equal(digest(network(A).rows), digest(network(zero).rows));
  assert.equal(digest(network(A).funding), digest(network(zero).funding));
  assert.equal(digest(r1.metrics), digest(r0.metrics));
  const strip = (l: ReturnType<typeof levers>) => ({ ...l, growth: undefined });
  assert.deepEqual(strip(r1.levers), strip(r0.levers));
});

test("05.17: each firm size and the mix carry the growth view", () => {
  const a: InvestorV5Inputs = { ...A, mixSmall: 40, mixMedium: 60, mixLarge: 0, firmSizes: { small: { comparableBaseline: B / 2 } } };
  const r = calculate(a);
  const s = r.sizes.bySize.small!.levers!.growth, m = r.sizes.bySize.medium!.levers!.growth, w = r.levers!.growth;
  close(s.baseline, B / 2);
  close(w.atGrowth.conventional, 0.4 * s.atGrowth.conventional + 0.6 * m.atGrowth.conventional);
  close(w.atGrowth.mlo, 0.4 * s.atGrowth.mlo + 0.6 * m.atGrowth.mlo);
  close(w.atGrowth.gap, w.atGrowth.conventional - w.atGrowth.mlo);
  w.curve.forEach((p, i) => close(p.growth, GROWTH_CURVE[i]));
});

test("05.17 validation and Builder placement", () => {
  assert.throws(() => validate({ ...A, demandGrowth: 1001 }), /operating demand/);
  assert.throws(() => validate({ ...A, demandGrowth: -1 }));
  assert.doesNotThrow(() => validate(A));
  const ids = (inputs: InvestorV5Inputs) => builderFields(2, inputs, "investor").decision.map((e): string => e.id);
  assert.ok(ids(A).includes("demandGrowth"));
  assert.ok(!ids(syntheticV5).includes("demandGrowth"));
});
