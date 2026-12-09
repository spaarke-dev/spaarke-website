/**
 * investor-v4 engine tests on a synthetic fixture. The fixture's figures are
 * invented for testing and are not the approved assumptions, which never
 * enter git (contract C4). Expected values are derived by hand from the
 * fixture. Parity with the private reference package is in parity.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acquisition,
  annualFee,
  calculate,
  capacity,
  central,
  INVESTOR_KEYS,
  investorEngine,
  launchSchedule,
  member,
  migrate,
  network,
  previewInvestorPatch,
  sensitivities,
  validate,
  workflow,
  type InvestorInputs,
} from "./investor";
import { dilution } from "./investor-dilution";
import { snapshot } from "./types";

const fixture: InvestorInputs = {
  firmRevenue: 12000,
  partnerProfit: 4000,
  partners: 8,
  transferable: 3000,
  discount: 12,
  baselineGrowth: 1,
  feeDecline: 2,
  initialMargin: 18,
  costDecline: 6,
  directLaborShare: 50,
  techShare: 12,
  workflowVolume: 10000,
  beforeMinutes: 10,
  afterMinutes: 5,
  hourly: 50,
  techPerUnit: 0.5,
  realization: 80,
  small: 10,
  mid: 12,
  large: 6,
  smallFee: 700,
  largeFee: 4000,
  portfolioMargin: 25,
  targetFirms: 5000,
  scaleMembers: 12,
  scaleBudget: 3600,
  incrementalOverhead: 120,
  initialCapital: 250,
  direct1: 1500,
  direct2: 2200,
  indirectShare: 35,
  centralGrowth: 15,
  launches1: 1,
  launches2: 3,
  launches3: 6,
  launches4: 9,
  launches5: 12,
  qualified: 25,
  designRate: 50,
  signRate: 40,
  acquisitionSpend: 800,
  baseCapacity: 5,
  capacityIncrement: 6,
  capacityCost: 700,
  capacityMode: 0,
  activationRamp: 1,
  launchDelay: 0,
  deliveryFloor: 0,
  launchExpense: 100,
  otherWorkingCapital: 0,
  collectionLag: 1,
  reserve: 10,
  openingCash: 0,
};

const close = (x: number, y: number, eps = 1e-6) => assert.ok(Math.abs(x - y) < eps, `${x} != ${y}`);

test("the fixture covers every key and validates", () => {
  assert.deepEqual(Object.keys(fixture).sort(), [...INVESTOR_KEYS].sort());
  validate(fixture);
  assert.equal(investorEngine.ENGINE_VERSION, "investor-v4");
});

test("fee, member savings and central budget follow the formulas", () => {
  close(annualFee(fixture), 2640);
  const m = member(fixture);
  close(m[0].saving, 3000 - 2640);
  close(m[1].baseline, 3030);
  close(m[1].fee, 2640 * 0.98);
  close(m[0].partnerAfter, (12000 - (12000 - 4000 - 3000) - 2640) / 8);
  const c = central(fixture);
  close(c[0].total, 1500 / 0.65);
  close(c[2].total, (2200 / 0.65) * 1.15);
});

test("launches are spread across each year and moved by the delay", () => {
  assert.deepEqual(launchSchedule(fixture).slice(0, 4), [12, 16, 20, 24]);
  assert.deepEqual(launchSchedule({ ...fixture, launchDelay: 6 }).slice(0, 4), [18, 22, 26, 30]);
  assert.deepEqual(network(fixture).annual.map((y) => y.live), [1, 4, 10, 19, 31]);
});

test("the monthly network reconciles", () => {
  const n = network(fixture);
  let prev = 0;
  for (const r of n.rows) {
    close(r.operating, r.revenue - r.delivery - r.central - r.launchExpense);
    close(r.cumulative - prev, r.cashFlow);
    assert.ok(r.exitFees <= r.contractedFees + 1e-8);
    prev = r.cumulative;
  }
  close(n.last24.ar, n.rows.slice(0, 24).reduce((s, r) => s + r.revenue - r.receipts, 0));
  for (const [i, y] of n.annual.entries()) close(y.revenue, n.rows.slice(i * 12, i * 12 + 12).reduce((s, r) => s + r.revenue, 0));
  close(n.raise, n.peak * 1.1);
  close(n.raise60, n.peak60 * 1.1);
});

test("immediate activation bills full scope; a ramp and delivery floor raise the need", () => {
  const base = network(fixture);
  for (const r of base.rows) close(r.exitFees, r.contractedFees);
  const ramp = network({ ...fixture, activationRamp: 4, deliveryFloor: 75 });
  assert.ok(ramp.raise > base.raise);
  assert.ok(ramp.last24.exitFees < ramp.last24.contractedFees);
});

test("edge cases: no launches, no lag, opening cash", () => {
  const none = network({ ...fixture, launches1: 0, launches2: 0, launches3: 0, launches4: 0, launches5: 0 });
  close(none.peak, none.central24);
  assert.equal(none.annual[4].revenue, 0);
  assert.equal(none.annual[4].margin, null);
  const noLag = network({ ...fixture, collectionLag: 0 });
  close(noLag.last24.ar, 0);
  assert.ok(noLag.raise < network(fixture).raise);
  close(network({ ...fixture, openingCash: 100000 }).raise, 0);
});

test("stepped capacity applies only after month 24", () => {
  const stepped = network({ ...fixture, capacityMode: 1 });
  const base = network(fixture);
  for (let i = 0; i < 24; i++) close(stepped.rows[i].central, base.rows[i].central);
  const y2 = central(fixture)[1].total / 12;
  for (const r of stepped.rows.slice(24)) assert.ok(r.central >= y2 - 1e-9);
  const c = capacity(fixture, 20);
  assert.equal(c.steps, 3);
  close(c.cost, 3600 + 3 * 700);
  close(c.revenue, 20 * 2640);
});

test("acquisition funnel and workflow realization", () => {
  const x = acquisition(fixture);
  close(x.designed, 12.5);
  close(x.signed, 5);
  close(x.cac ?? NaN, 160);
  close(x.contractValue, 5 * 2640);
  assert.equal(acquisition({ ...fixture, qualified: 0 }).cac, null);
  // No realization: only the technology cost remains, in full.
  close(workflow({ ...fixture, realization: 0 }).realized, -5);
  // A labor increase counts in full, before the technology cost.
  close(workflow({ ...fixture, afterMinutes: 20 }).realized, (((10 - 20) / 60) * 50 * 10000) / 1000 - 5);
});

test("sensitivities move one assumption at a time", () => {
  const rows = sensitivities(fixture);
  assert.equal(rows.length, 7);
  const base = network(fixture).raise;
  for (const r of rows) close(r.delta, r.raise - base);
  assert.ok(rows.find((r) => r.label.startsWith("Launch expense"))!.delta > 0);
});

test("validation rejects broken assumptions", () => {
  assert.throws(() => validate({ ...fixture, activationRamp: 0 }), /activation/);
  assert.throws(() => validate({ ...fixture, launches1: 1.5 }), /whole number/);
  assert.throws(() => validate({ ...fixture, initialMargin: 50 }), /Direct labor/);
  assert.throws(() => validate({ ...fixture, indirectShare: 100 }), /denominators/);
  assert.throws(() => validate({ ...fixture, partnerProfit: 10000 }), /exceeds firm revenue/);
  assert.throws(() => validate({ ...fixture, reserve: Number.NaN }), /reserve/);
});

test("calculate returns every view's outputs", () => {
  const out = calculate(fixture);
  assert.deepEqual(Object.keys(out).sort(), [
    "acquisition",
    "capacity",
    "central",
    "maturity",
    "member",
    "network",
    "portfolio",
    "scale",
    "sensitivities",
    "workflow",
  ]);
});

test("migrate merges a stored scenario over the baseline", () => {
  const stored = { launches1: 2, reserve: 12, memberEquityPool: 15, unknown: 1, partners: "8" };
  const v3 = migrate("investor-v3", stored, fixture);
  assert.equal(v3.launches1, 2);
  assert.equal(v3.reserve, 12);
  assert.equal(v3.partners, 8);
  assert.equal((v3 as Record<string, unknown>).memberEquityPool, undefined);
  assert.equal((v3 as Record<string, unknown>).unknown, undefined);
  assert.deepEqual(migrate("investor-v4", null, fixture), fixture);
  assert.throws(() => migrate("investor-v9", stored, fixture), /Unknown investor engine version/);
  assert.throws(() => migrate("investor-v4", { indirectShare: 100 }, fixture), /denominators/);
});

test("patch previews reject unknown or invalid fields", () => {
  assert.equal(previewInvestorPatch(fixture, { launches1: 2 }).launches1, 2);
  assert.throws(() => previewInvestorPatch(fixture, { nope: 1 }), /Unknown or invalid/);
  assert.throws(() => previewInvestorPatch(fixture, { launches1: "2" }), /Unknown or invalid/);
  assert.throws(() => previewInvestorPatch(fixture, { launches1: 1.5 }), /whole number/);
});

test("snapshots carry the engine version and a copy of the inputs", () => {
  const s = snapshot("investor", investorEngine.ENGINE_VERSION, fixture);
  assert.equal(s.schemaVersion, 1);
  assert.equal(s.engineVersion, "investor-v4");
  assert.equal(s.engine, "investor");
  assert.equal("audience" in s, false);
  assert.notEqual(s.inputs, fixture);
  assert.deepEqual(s.inputs, fixture);
});

test("dilution: one issuance as a share after issuance", () => {
  assert.deepEqual(dilution({ investorOwnership: 30, memberEquityPool: 10 }), { before: 30, after: 27, pool: 10 });
  assert.throws(() => dilution({ investorOwnership: 30, memberEquityPool: 120 }), /exceeds 100%/);
});
