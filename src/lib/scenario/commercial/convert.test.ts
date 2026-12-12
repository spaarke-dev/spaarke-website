import { test } from "node:test";
import assert from "node:assert/strict";
import * as v4 from "../investor";
import { fixture } from "../test-fixture";
import { network, validate } from "../investor-v5";
import { convertedSnapId, convertV4Inputs } from "./convert";
import { INVESTOR_V5_KEYS } from "./types";

const near = (x: number, y: number) => Math.abs(x - y) <= 1e-6;

function rng(seed: number) {
  let x = seed >>> 0;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function scenario(r: () => number, decline: boolean): v4.InvestorInputs {
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const num = (lo: number, hi: number) => lo + r() * (hi - lo);
  const labor = num(0, 50);
  const tech = num(0, 20);
  return {
    ...fixture,
    launches1: int(0, 4),
    launches2: int(0, 8),
    launches3: int(0, 12),
    launches4: int(0, 16),
    launches5: int(0, 20),
    launchDelay: int(0, 12),
    activationRamp: int(1, 12),
    deliveryFloor: num(0, 100),
    collectionLag: int(0, 4),
    capacityMode: int(0, 1),
    discount: num(0, 40),
    feeDecline: decline ? num(0.5, 15) : 0,
    costDecline: num(0, 20),
    directLaborShare: labor,
    techShare: tech,
    initialMargin: num(0, 100 - labor - tech),
    portfolioMargin: num(0, 60),
    reserve: num(0, 50),
    openingCash: num(0, 5000),
  };
}

test("every v5 input is set, and the result passes the v5 engine", () => {
  const { inputs, droppedFeeDecline } = convertV4Inputs(fixture);
  for (const k of INVESTOR_V5_KEYS) assert.equal(typeof inputs[k], "number", k);
  assert.equal(Object.keys(inputs).length, INVESTOR_V5_KEYS.length);
  validate(inputs);
  assert.equal(droppedFeeDecline, fixture.feeDecline);
  assert.equal(inputs.fundingMode, 1, "auto-sized, as the v4 scenario showed");
  assert.equal(inputs.feeEscalation, 0);
});

test("the mapping follows contract C4", () => {
  const a = { ...fixture, transferable: 2000, discount: 10, initialMargin: 30, directLaborShare: 40, techShare: 15, smallFee: 700, largeFee: 4000, portfolioMargin: 25 };
  const { inputs } = convertV4Inputs(a);
  const F = 1800;
  assert.equal(inputs.comparableBaseline, 2000);
  assert.equal(inputs.priceAdjustment, -10);
  assert.equal(inputs.pricingBasis, 0);
  assert.ok(near(inputs.baseFee, F));
  assert.ok(near(inputs.costPersonnel, F * 0.4));
  assert.ok(near(inputs.costTechnology, F * 0.15));
  assert.ok(near(inputs.costPersonnel + inputs.costTechnology + inputs.costOther, F * 0.7));
  assert.ok(near(inputs.smallCost, 525));
  assert.ok(near(inputs.largeCost, 3000));
});

test("without a fee decline a converted scenario reproduces its v4 network and funding within 1e-6 K (500 scenarios)", () => {
  const r = rng(81);
  for (let i = 0; i < 500; i++) {
    const a = scenario(r, false);
    v4.validate(a);
    const old = v4.network(a);
    const n = network(convertV4Inputs(a).inputs);
    n.rows.forEach((m, j) => {
      const o = old.rows[j];
      assert.ok(near(m.revenue, o.revenue), `scenario ${i}, month ${m.month}: revenue`);
      assert.ok(near(m.delivery, o.delivery), `scenario ${i}, month ${m.month}: delivery`);
      assert.ok(near(m.operatingCashFlow, o.cashFlow), `scenario ${i}, month ${m.month}: cash flow`);
    });
    assert.ok(near(n.funding.autoRaise24, old.raise), `scenario ${i}: raise`);
    assert.ok(near(n.funding.autoRaise60, old.raise60), `scenario ${i}: 60-month raise`);
  }
});

test("a fee decline is dropped and reported, never carried as an escalation", () => {
  const r = rng(7);
  for (let i = 0; i < 50; i++) {
    const a = scenario(r, true);
    const c = convertV4Inputs(a);
    assert.equal(c.droppedFeeDecline, a.feeDecline);
    assert.equal(c.inputs.feeEscalation, 0);
    validate(c.inputs);
  }
});

test("the converted shared-scenario id is fixed, distinct and keeps the order", () => {
  const id = "9998234567890a1b2c3d4";
  const v5 = convertedSnapId(id);
  assert.match(v5, /^[0-9]{13}[0-9a-f]{8}$/);
  assert.notEqual(v5, id);
  assert.equal(v5.slice(0, 13), id.slice(0, 13));
  assert.equal(convertedSnapId(id), v5, "a rerun finds the same row");
  assert.throws(() => convertedSnapId("bad"), /Invalid/);
});
